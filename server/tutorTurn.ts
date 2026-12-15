import { TRPCError } from '@trpc/server';
import type { TutorHistoryMessage } from '../shared/tutorHistory';
import {
  AI_TUTOR_CONCISE_RETRY_INSTRUCTION, AI_TUTOR_MAX_OUTPUT_TOKENS,
  enforceAiTutorDailyQuota, isTruncatedTutorCompletion, recordAiTutorUsage,
  releaseAiTutorReservation, type AiTutorUsageDetails,
} from './_core/aiTutorPolicy';
import type { invokeTutorLLM } from './tutorLLM';

export type TutorInvocation = {
  systemPrompt: string;
  conversation: readonly TutorHistoryMessage[];
  maxTokens: number;
  signal?: AbortSignal;
};
export type TutorCompletion = { status: 'completed'; text: string } | { status: 'truncated' };
export type TutorInvoker = (request: TutorInvocation) => Promise<TutorCompletion>;

/** Keep the existing legacy provider selection, request and finish reasons. */
export function legacyTutorInvoker(invoke: typeof invokeTutorLLM): TutorInvoker {
  return async ({ systemPrompt, conversation, maxTokens, signal }) => {
    const response = await invoke({
      messages: [{ role: 'system', content: systemPrompt }, ...conversation],
      maxTokens,
      ...(signal ? { signal } : {}),
    });
    const choice = response?.choices?.[0];
    if (isTruncatedTutorCompletion(choice?.finish_reason)) return { status: 'truncated' };
    const text = choice?.message?.content;
    if (typeof text !== 'string') throw new Error('Tutor returned no text');
    return { status: 'completed', text };
  };
}

type Turn = {
  identity: Parameters<typeof enforceAiTutorDailyQuota>[0];
  quotaOptions: NonNullable<Parameters<typeof enforceAiTutorDailyQuota>[1]> & { usage: AiTutorUsageDetails };
  systemPrompt: string;
  conversation: readonly TutorHistoryMessage[];
  invoke: TutorInvoker;
  signal?: AbortSignal;
  /** One provider budget shared by both attempts, not a fresh per-retry timer. */
  timeoutMs?: number;
};
function unavailable() {
  return new TRPCError({
    code: 'SERVICE_UNAVAILABLE',
    message: 'The AI Tutor could not finish the explanation. Please retry. Your question is still here.',
  });
}

/** Authorization and context construction precede the reservation. Quota
 * denials retain their own error; terminal generation failures refund the slot. */
export async function executeTutorTurn({ identity, quotaOptions, systemPrompt, conversation, invoke, signal: callerSignal, timeoutMs }: Turn) {
  if (callerSignal?.aborted || (timeoutMs !== undefined && (!Number.isFinite(timeoutMs) || timeoutMs <= 0))) throw unavailable();
  const reservation = await enforceAiTutorDailyQuota(identity, quotaOptions);
  const controller = timeoutMs === undefined ? undefined : new AbortController();
  const cancel = () => controller?.abort();
  callerSignal?.addEventListener('abort', cancel, { once: true });
  if (callerSignal?.aborted) cancel();
  const timer = controller ? setTimeout(cancel, timeoutMs) : undefined;
  const signal = controller?.signal ?? callerSignal;
  const ask = async (instructions: string) => {
    if (signal?.aborted) throw unavailable();
    const result = await invoke({ systemPrompt: instructions, conversation, maxTokens: AI_TUTOR_MAX_OUTPUT_TOKENS, signal });
    if (signal?.aborted) throw unavailable();
    return result;
  };
  try {
    let response = await ask(systemPrompt);
    if (response?.status === 'truncated') {
      console.error('[AI Tutor] Explanation hit the output limit, retrying concisely');
      response = await ask(systemPrompt + AI_TUTOR_CONCISE_RETRY_INSTRUCTION);
      if (response?.status === 'truncated') {
        console.error('[AI Tutor] Explanation still truncated after concise retry');
        throw new Error('Incomplete tutor explanation');
      }
    }
    if (response?.status !== 'completed' || typeof response.text !== 'string' || !response.text.trim()) throw new Error('Unusable tutor explanation');
    await recordAiTutorUsage(reservation, quotaOptions.usage);
    return { reply: response.text };
  } catch {
    console.error('[AI Tutor] Response unavailable');
    await releaseAiTutorReservation(reservation);
    throw unavailable();
  } finally {
    if (timer !== undefined) clearTimeout(timer);
    callerSignal?.removeEventListener('abort', cancel);
  }
}

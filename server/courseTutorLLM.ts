import { z } from 'zod';
import {
  AI_TUTOR_MAX_ASSISTANT_MESSAGE_CHARS, AI_TUTOR_MAX_CONVERSATION_CHARS,
  AI_TUTOR_MAX_HISTORY_MESSAGES, AI_TUTOR_MAX_OUTPUT_TOKENS, AI_TUTOR_MAX_USER_MESSAGE_CHARS,
} from './_core/aiTutorPolicy';
import { boundedOutputTokens, requireServiceSuccess, serviceFetch, serviceJson } from './_core/outboundHttp';
import type { TutorCompletion, TutorInvocation } from './tutorTurn';

const ENDPOINT = 'https://api.openai.com/v1/responses';
const MODEL = 'gpt-6.2-astra';
const EFFORT = 'max';
// Responses counts reasoning tokens against max_output_tokens too. This is a
// finite per-attempt allowance, not a larger visible reply/history budget.
const REASONING_HEADROOM = 24_576;
const MAX_INSTRUCTION_CHARS = 64_000;

const responseSchema = z.object({
  model: z.literal(MODEL),
  reasoning: z.object({ effort: z.literal(EFFORT) }),
  status: z.enum(['completed', 'incomplete']),
  error: z.null().optional(),
  incomplete_details: z.object({ reason: z.literal('max_output_tokens') }).nullish(),
  output: z.array(z.discriminatedUnion('type', [
    // Strip the entire reasoning item, including any summary.
    z.object({ type: z.literal('reasoning') }),
    z.object({
      type: z.literal('message'), role: z.literal('assistant'),
      status: z.enum(['completed', 'incomplete']),
      // A refusal, even alongside visible text, invalidates the whole reply.
      content: z.array(z.object({ type: z.literal('output_text'), text: z.string() })),
    }),
  ])),
});
type CourseCompletion = TutorCompletion & {
  metadata: { model: typeof MODEL; reasoningEffort: typeof EFFORT; status: 'completed' | 'incomplete' };
};
function unavailable() { return new Error('Tutor response unavailable.'); }

function requestBody({ systemPrompt, conversation, maxTokens }: TutorInvocation) {
  if (!systemPrompt.trim() || systemPrompt.length > MAX_INSTRUCTION_CHARS ||
      !conversation.length || conversation.length > AI_TUTOR_MAX_HISTORY_MESSAGES || conversation.at(-1)?.role !== 'user') throw unavailable();
  let chars = 0;
  const input = conversation.map(({ role, content }) => {
    if ((role !== 'assistant' && role !== 'user') || typeof content !== 'string' || !content.trim() ||
        content.length > (role === 'user' ? AI_TUTOR_MAX_USER_MESSAGE_CHARS : AI_TUTOR_MAX_ASSISTANT_MESSAGE_CHARS)) throw unavailable();
    chars += content.length;
    if (chars > AI_TUTOR_MAX_CONVERSATION_CHARS) throw unavailable();
    return { role, content };
  });
  return JSON.stringify({
    model: MODEL, reasoning: { effort: EFFORT }, store: false,
    instructions: systemPrompt, input,
    max_output_tokens: REASONING_HEADROOM + boundedOutputTokens(maxTokens, AI_TUTOR_MAX_OUTPUT_TOKENS, AI_TUTOR_MAX_OUTPUT_TOKENS),
  });
}

/** Direct, stateless, text-only suite transport. No redirects, provider-side
 * history, automatic HTTP retries, or second provider. The turn executor owns
 * the one permitted concise retry. Nothing here logs a request or response. */
export async function invokeCourseTutorLLM(request: TutorInvocation): Promise<CourseCompletion> {
  try {
    const key = process.env.OPENAI_API_KEY?.trim();
    if (!key || request.signal?.aborted) throw unavailable();
    const response = await serviceFetch(ENDPOINT, {
      method: 'POST', redirect: 'error', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      signal: request.signal, body: requestBody(request),
    }, { service: 'openai', timeoutMs: 110_000, maxResponseBytes: 512 * 1024 });
    requireServiceSuccess(response, 'openai');
    const parsed = responseSchema.safeParse(await serviceJson(response, 'openai'));
    if (!parsed.success || request.signal?.aborted) throw unavailable();
    const result = parsed.data;
    const metadata = { model: result.model, reasoningEffort: result.reasoning.effort, status: result.status };
    if (result.status === 'incomplete') {
      if (result.incomplete_details?.reason !== 'max_output_tokens') throw unavailable();
      // The token budget can run out during reasoning, before any visible text.
      return { status: 'truncated', metadata };
    }
    if (result.incomplete_details != null) throw unavailable();
    const messages: string[] = [];
    for (const item of result.output) {
      if (item.type !== 'message') continue;
      if (item.status !== 'completed') throw unavailable();
      messages.push(item.content.map(part => part.text).join(''));
    }
    const text = messages.join('\n\n').trim();
    if (!text || text.length > AI_TUTOR_MAX_ASSISTANT_MESSAGE_CHARS) throw unavailable();
    return { status: 'completed', text, metadata };
  } catch {
    // Do not attach a provider error, Zod issue, response body or request as a cause.
    throw unavailable();
  }
}

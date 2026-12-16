import { TRPCError } from '@trpc/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AI_TUTOR_CONCISE_RETRY_INSTRUCTION, AI_TUTOR_MAX_OUTPUT_TOKENS,
  enforceAiTutorDailyQuota, recordAiTutorUsage, releaseAiTutorReservation,
} from './_core/aiTutorPolicy';
import { executeTutorTurn, type TutorCompletion, type TutorInvocation } from './tutorTurn';

vi.mock('./_core/aiTutorPolicy', async () => ({
  ...await vi.importActual<typeof import('./_core/aiTutorPolicy')>('./_core/aiTutorPolicy'),
  enforceAiTutorDailyQuota: vi.fn(), recordAiTutorUsage: vi.fn(), releaseAiTutorReservation: vi.fn(),
}));
const reserve = vi.mocked(enforceAiTutorDailyQuota);
const reservation = { eventId: 73, freePreview: true };
const turn = {
  identity: { userId: null, email: null, anonymousId: 'fixture' },
  quotaOptions: { usage: { examType: 'fixture', productKey: null }, window: 'lifetime' as const, scopeExamType: 'fixture', limit: 10 },
  systemPrompt: 'Authorized item', conversation: [{ role: 'user' as const, content: 'Why this method?' }],
};
const provider = () => vi.fn(async (_request: TutorInvocation): Promise<TutorCompletion> => ({ status: 'completed', text: 'Explanation' }));
beforeEach(() => {
  vi.resetAllMocks();
  reserve.mockResolvedValue(reservation);
  vi.mocked(recordAiTutorUsage).mockResolvedValue(undefined);
  vi.mocked(releaseAiTutorReservation).mockResolvedValue(undefined);
});

describe('bounded tutor turn', () => {
  it('shares one total deadline across the concise retry and refunds when it expires', async () => {
    vi.useFakeTimers();
    try {
      const invoke = provider().mockImplementation(async ({ signal }) => {
        if (!signal) throw new Error('Missing total deadline');
        await new Promise<void>((resolve, reject) => {
          const timer = setTimeout(resolve, 70);
          signal.addEventListener('abort', () => { clearTimeout(timer); reject(new Error('deadline')); }, { once: true });
        });
        return { status: 'truncated' };
      });
      const result = expect(executeTutorTurn({ ...turn, invoke, timeoutMs: 100 })).rejects.toMatchObject({ code: 'SERVICE_UNAVAILABLE' });
      await vi.advanceTimersByTimeAsync(101);
      await result;
      expect(invoke).toHaveBeenCalledTimes(2);
      expect(reserve).toHaveBeenCalledTimes(1);
      expect(releaseAiTutorReservation).toHaveBeenCalledWith(reservation);
      expect(recordAiTutorUsage).not.toHaveBeenCalled();
    } finally { vi.useRealTimers(); }
  });

  it('reserves once before invocation, then finalizes exactly that slot', async () => {
    const invoke = provider();
    invoke.mockImplementationOnce(async () => {
      expect(reserve).toHaveBeenCalledWith(turn.identity, turn.quotaOptions);
      expect(recordAiTutorUsage).not.toHaveBeenCalled();
      return { status: 'completed', text: 'Useful working' };
    });
    await expect(executeTutorTurn({ ...turn, invoke })).resolves.toEqual({ reply: 'Useful working' });
    expect(reserve).toHaveBeenCalledTimes(1);
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(recordAiTutorUsage).toHaveBeenCalledTimes(1);
    expect(recordAiTutorUsage).toHaveBeenCalledWith(reservation, turn.quotaOptions.usage);
    expect(releaseAiTutorReservation).not.toHaveBeenCalled();
  });

  it('makes only the concise retry, with the same history, budget and reservation', async () => {
    const invoke = provider().mockResolvedValueOnce({ status: 'truncated' });
    await expect(executeTutorTurn({ ...turn, invoke })).resolves.toEqual({ reply: 'Explanation' });
    const [first, second] = invoke.mock.calls.map(([request]) => request);
    expect(first).toMatchObject({ systemPrompt: turn.systemPrompt, conversation: turn.conversation, maxTokens: AI_TUTOR_MAX_OUTPUT_TOKENS });
    expect(second).toEqual({ ...first, systemPrompt: turn.systemPrompt + AI_TUTOR_CONCISE_RETRY_INSTRUCTION });
    expect(invoke).toHaveBeenCalledTimes(2);
    expect(reserve).toHaveBeenCalledTimes(1);
    expect(recordAiTutorUsage).toHaveBeenCalledTimes(1);
    expect(releaseAiTutorReservation).not.toHaveBeenCalled();
  });

  it.each(['second truncation', 'blank', 'malformed', 'exception', 'retry failure'])('refunds a %s without recording', async kind => {
    const invoke = provider();
    if (kind === 'second truncation') invoke.mockResolvedValue({ status: 'truncated' });
    if (kind === 'blank') invoke.mockResolvedValue({ status: 'completed', text: ' \n ' });
    if (kind === 'malformed') invoke.mockResolvedValue({ status: 'completed', text: [] } as unknown as TutorCompletion);
    if (kind === 'exception') invoke.mockRejectedValue(new Error('private upstream diagnostic'));
    if (kind === 'retry failure') invoke.mockResolvedValueOnce({ status: 'truncated' }).mockRejectedValueOnce(new Error('private diagnostic'));
    await expect(executeTutorTurn({ ...turn, invoke })).rejects.toMatchObject({
      code: 'SERVICE_UNAVAILABLE', message: 'The AI Tutor could not finish the explanation. Please retry. Your question is still here.',
    });
    expect(invoke).toHaveBeenCalledTimes(kind === 'second truncation' || kind === 'retry failure' ? 2 : 1);
    expect(reserve).toHaveBeenCalledTimes(1);
    expect(releaseAiTutorReservation).toHaveBeenCalledTimes(1);
    expect(releaseAiTutorReservation).toHaveBeenCalledWith(reservation);
    expect(recordAiTutorUsage).not.toHaveBeenCalled();
  });

  it('does not translate a quota denial or invoke, finalize or release after it', async () => {
    const denied = new TRPCError({ code: 'TOO_MANY_REQUESTS', message: 'Course allowance used' });
    reserve.mockRejectedValue(denied);
    const invoke = provider();
    await expect(executeTutorTurn({ ...turn, invoke })).rejects.toBe(denied);
    expect(invoke).not.toHaveBeenCalled();
    expect(recordAiTutorUsage).not.toHaveBeenCalled();
    expect(releaseAiTutorReservation).not.toHaveBeenCalled();
  });
});

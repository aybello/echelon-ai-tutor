import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AI_TUTOR_MAX_ASSISTANT_MESSAGE_CHARS, AI_TUTOR_MAX_OUTPUT_TOKENS } from './_core/aiTutorPolicy';
import { invokeCourseTutorLLM } from './courseTutorLLM';
import type { TutorInvocation } from './tutorTurn';

const request: TutorInvocation = {
  systemPrompt: 'Server-resolved machining context', maxTokens: AI_TUTOR_MAX_OUTPUT_TOKENS,
  conversation: [{ role: 'assistant', content: 'What is given?' }, { role: 'user', content: 'Explain the units.' }],
};
const model = 'gpt-6.2-astra';
const message = (content: unknown[], status = 'completed') => ({ type: 'message', role: 'assistant', status, content });
const part = (text: string) => ({ type: 'output_text', text });
function packet(changes: Record<string, unknown> = {}) {
  return {
    model, reasoning: { effort: 'max' }, status: 'completed', error: null, incomplete_details: null,
    output: [
      { type: 'reasoning', summary: [{ text: 'Never visible' }] },
      message([part('Visible'), part(' explanation')]),
    ],
    output_text: 'Not authoritative', ...changes,
  };
}
const json = (data: unknown) => new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json' } });
const http = vi.fn(async (_url: unknown, _init: RequestInit): Promise<Response> => json(packet()));
beforeEach(() => {
  vi.stubEnv('OPENAI_API_KEY', 'isolated-test-key');
  vi.stubEnv('OPENAI_BASE_URL', 'https://unused.invalid');
  http.mockReset().mockImplementation(async () => json(packet()));
  vi.stubGlobal('fetch', http);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe('suite Responses transport', () => {
  it('pins the direct request and keeps only assistant output_text plus verified internal metadata', async () => {
    await expect(invokeCourseTutorLLM(request)).resolves.toEqual({
      status: 'completed', text: 'Visible explanation', metadata: { model, reasoningEffort: 'max', status: 'completed' },
    });
    expect(http).toHaveBeenCalledTimes(1);
    const [url, init] = http.mock.calls[0]!;
    expect(url).toBe('https://api.openai.com/v1/responses');
    expect(init).toMatchObject({ method: 'POST', redirect: 'error' });
    expect(new Headers(init.headers).get('authorization')).toBe('Bearer isolated-test-key');
    const body = JSON.parse(String(init.body));
    expect(body).toEqual({ model, reasoning: { effort: 'max' }, store: false,
      instructions: request.systemPrompt, input: request.conversation, max_output_tokens: expect.any(Number) });
    expect(body.max_output_tokens).toBeGreaterThan(AI_TUTOR_MAX_OUTPUT_TOKENS + 8192);
    expect(body.max_output_tokens).toBeLessThanOrEqual(32_768);
  });

  it('normalizes output-budget exhaustion even when only reasoning fit; does not retry internally', async () => {
    http.mockResolvedValueOnce(json(packet({ status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' }, output: [] })));
    await expect(invokeCourseTutorLLM(request)).resolves.toEqual({ status: 'truncated', metadata: { model, reasoningEffort: 'max', status: 'incomplete' } });
    expect(http).toHaveBeenCalledTimes(1);
  });

  const invalid: Array<[string, Record<string, unknown>]> = [
    ['wrong model', { model: 'different' }], ['missing model', { model: undefined }],
    ['lower effort', { reasoning: { effort: 'low' } }], ['missing effort', { reasoning: {} }],
    ['provider error despite text', { error: { message: 'private diagnostic' } }],
    ['failed response', { status: 'failed' }], ['no status', { status: undefined }],
    ['non-length incompletion', { status: 'incomplete', incomplete_details: { reason: 'content_filter' } }],
    ['unspecified incompletion', { status: 'incomplete' }],
    ['contradictory completion', { incomplete_details: { reason: 'max_output_tokens' } }],
    ['unfinished output message', { output: [message([part('partial')], 'incomplete')] }],
    ['refusal alongside text', { output: [message([part('prefix'), { type: 'refusal', refusal: 'private' }])] }],
    ['refusal on token limit', { status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' }, output: [message([{ type: 'refusal' }], 'incomplete')] }],
    ['reasoning only', { output: [{ type: 'reasoning', text: 'hidden' }] }],
    ['empty', { output: [message([part('  ')])] }],
    ['oversize across parts', { output: [message([part('v'.repeat(AI_TUTOR_MAX_ASSISTANT_MESSAGE_CHARS)), part('v')])] }],
  ];
  it.each(invalid)('rejects %s without fallback or disclosure', async (_label, change) => {
    http.mockResolvedValueOnce(json(packet(change)));
    await expect(invokeCourseTutorLLM(request)).rejects.toThrow(/^Tutor response unavailable\.$/);
    expect(http).toHaveBeenCalledTimes(1);
  });

  it('accepts exactly the round-trip visible text limit', async () => {
    const text = 'x'.repeat(AI_TUTOR_MAX_ASSISTANT_MESSAGE_CHARS);
    http.mockResolvedValueOnce(json(packet({ output: [message([part(text)])] })));
    await expect(invokeCourseTutorLLM(request)).resolves.toMatchObject({ status: 'completed', text });
  });

  it('fails closed on HTTP, invalid JSON and oversized envelopes without a second HTTP request', async () => {
    for (const response of [new Response('private body', { status: 503 }), new Response('{private diagnostic'),
      new Response('x', { headers: { 'content-length': String(2 * 1024 * 1024) } })]) {
      http.mockClear().mockResolvedValueOnce(response);
      await expect(invokeCourseTutorLLM(request)).rejects.toThrow(/^Tutor response unavailable\.$/);
      expect(http).toHaveBeenCalledTimes(1);
    }
  });

  it('never dispatches an unbounded request or substitutes another service for a missing key', async () => {
    await expect(invokeCourseTutorLLM({ ...request, systemPrompt: 'x'.repeat(100_000) })).rejects.toThrow();
    await expect(invokeCourseTutorLLM({ ...request, conversation: [
      ...Array.from({ length: 3 }, () => ({ role: 'assistant' as const, content: 'x'.repeat(16_000) })),
      { role: 'user', content: 'Next?' },
    ] })).rejects.toThrow();
    vi.stubEnv('OPENAI_API_KEY', '');
    await expect(invokeCourseTutorLLM(request)).rejects.toThrow(/^Tutor response unavailable\.$/);
    expect(http).not.toHaveBeenCalled();
  });

  it('honours caller cancellation before dispatch and in flight', async () => {
    const controller = new AbortController();
    http.mockImplementationOnce(() => new Promise<Response>(() => {}));
    const pending = invokeCourseTutorLLM({ ...request, signal: controller.signal });
    expect(http).toHaveBeenCalledTimes(1);
    controller.abort();
    await expect(pending).rejects.toThrow(/^Tutor response unavailable\.$/);
    expect(http.mock.calls[0]![1].signal?.aborted).toBe(true);
    await expect(invokeCourseTutorLLM({ ...request, signal: controller.signal })).rejects.toThrow();
    expect(http).toHaveBeenCalledTimes(1);
  });

  it('bounds even a stalled response body by the per-attempt deadline', async () => {
    vi.useFakeTimers();
    http.mockResolvedValueOnce(new Response(new ReadableStream<Uint8Array>({})));
    const rejected = expect(invokeCourseTutorLLM(request)).rejects.toThrow(/^Tutor response unavailable\.$/);
    await vi.advanceTimersByTimeAsync(120_000);
    await rejected;
    expect(http.mock.calls[0]![1].signal?.aborted).toBe(true);
    expect(http).toHaveBeenCalledTimes(1);
  });
});

import { TRPCError } from '@trpc/server';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TrpcContext } from './_core/context';
import {
  AI_TUTOR_CONCISE_RETRY_INSTRUCTION, enforceAiTutorDailyQuota, recordAiTutorUsage, releaseAiTutorReservation,
} from './_core/aiTutorPolicy';
import { resolveAnonymousTutorIdentity } from './_core/anonymousTutorIdentity';
import { GUEST_COOKIE } from './machinistGuest';
import { VERSION, finishMock, startMock } from './machinistReview';
import { machinistCourseRouter } from './routers/machinistCourseRouter';

vi.hoisted(() => { vi.stubEnv('JWT_SECRET', 'course-tutor-isolated-test-signing-secret-32-bytes'); });
vi.mock('./_core/aiTutorPolicy', async () => ({
  ...await vi.importActual<typeof import('./_core/aiTutorPolicy')>('./_core/aiTutorPolicy'),
  enforceAiTutorDailyQuota: vi.fn(), recordAiTutorUsage: vi.fn(), releaseAiTutorReservation: vi.fn(),
}));
const reserve = vi.mocked(enforceAiTutorDailyQuota);
const usage = { examType: 'machinist-429a', productKey: null };
const limitMessage = 'You have used your 10 free AI Tutor messages for this course. You can keep using the free explanations, notes, flashcards and games.';
const policy = { limit: 10, limitMessage, window: 'lifetime', scopeExamType: 'machinist-429a', usage };
const packet = (limited = false) => new Response(JSON.stringify({
  model: 'gpt-6.2-astra', reasoning: { effort: 'max' }, status: limited ? 'incomplete' : 'completed',
  incomplete_details: limited ? { reason: 'max_output_tokens' } : null,
  output: limited ? [] : [{ type: 'message', role: 'assistant', status: 'completed', content: [{ type: 'output_text', text: 'Fixture explanation' }] }],
}));
const http = vi.fn(async (_url: unknown, _init: RequestInit) => packet());
beforeEach(() => {
  reserve.mockReset().mockResolvedValue({ eventId: 17, freePreview: true });
  vi.mocked(recordAiTutorUsage).mockReset().mockResolvedValue(undefined);
  vi.mocked(releaseAiTutorReservation).mockReset().mockResolvedValue(undefined);
  http.mockReset().mockImplementation(async () => packet());
  vi.stubEnv('OPENAI_API_KEY', 'course-tutor-isolated-http-key');
  vi.stubGlobal('fetch', http);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
afterAll(() => { vi.unstubAllEnvs(); });

// Fresh request context per call; signed cookie issuance and verification are
// real. No fixture identity resolver, question reader, grader or prompt builder.
function browser() {
  const jar = new Map<string, string>();
  const headers = new Map<string, unknown>();
  function request(extra: Partial<TrpcContext> = {}) {
    const rawHeaders: Record<string, string> = { 'user-agent': 'course-suite-test', host: 'example.test',
      cookie: Array.from(jar, ([key, value]) => `${key}=${value}`).join('; ') };
    const ctx = { user: null, studentEmail: null, ...extra,
      req: { headers: rawHeaders, cookies: Object.fromEntries(jar), protocol: 'https', secure: true,
        ip: '192.0.2.147', socket: { remoteAddress: '192.0.2.147' }, get: (key: string) => rawHeaders[key.toLowerCase()] },
      res: {
        getHeader: (key: string) => headers.get(key.toLowerCase()),
        setHeader: (key: string, value: unknown) => {
          headers.set(key.toLowerCase(), value);
          if (key.toLowerCase() === 'set-cookie') for (const entry of Array.isArray(value) ? value : [value]) {
            const pair = String(entry).split(';')[0]!;
            const at = pair.indexOf('=');
            if (at > 0) jar.set(pair.slice(0, at), pair.slice(at + 1));
          }
        },
        cookie: (name: string, value: string) => { jar.set(name, value); },
      },
    } as unknown as TrpcContext;
    return { ctx, caller: machinistCourseRouter.createCaller(ctx) };
  }
  return { jar, headers, request };
}
async function opened() {
  const b = browser();
  const book = await b.request().caller.open({ owner: '', version: VERSION });
  return { ...b, book, scope: { owner: book.owner, version: VERSION } as const };
}
type Learner = Awaited<ReturnType<typeof opened>>;
type Input = Parameters<ReturnType<typeof machinistCourseRouter.createCaller>['tutor']>[0];
const messages = [{ role: 'user' as const, content: 'Explain the method.' }];
function practice(b: Learner): Input {
  return { ...b.scope, reference: { kind: 'practice', id: b.book.practice[0]!.id, selectedIndex: 2 }, messages };
}
async function submitted(b: Learner) {
  const attempt = await b.request().caller.start(b.scope);
  const grade = await b.request().caller.finish({ ...b.scope, ticket: attempt.ticket, answers: attempt.items.map((_, i) => i === 0 ? 2 : null) });
  if (grade.status !== 'submitted') throw new Error('Fixture submission expired');
  const reference = { kind: 'review' as const, receipt: grade.ticket, id: grade.items[0]!.id };
  return { attempt, grade, reference, turn: { ...b.scope, reference, messages } };
}
function body(index: number) {
  return JSON.parse(String(http.mock.calls[index]![1].body)) as {
    instructions: string; input: Input['messages']; model: string; reasoning: { effort: string };
  };
}
function itemIn(instructions: string) {
  return JSON.parse(instructions.split('REFERENCE DATA — CANONICAL QUESTION:\n')[1]!);
}
function noWork() {
  expect(reserve).not.toHaveBeenCalled();
  expect(http).not.toHaveBeenCalled();
  expect(recordAiTutorUsage).not.toHaveBeenCalled();
  expect(releaseAiTutorReservation).not.toHaveBeenCalled();
}

describe('machinistCourse.tutor', () => {
  it('tutors signed-out practice using the existing quota identity, bounded history and one reservation across recovery', async () => {
    const b = await opened();
    const ctx = b.request().ctx;
    const anonymousId = await resolveAnonymousTutorIdentity(ctx.req, ctx.res);
    const q = b.book.practice[0]!;
    const feedback = await b.request().caller.practiceAnswer({ ...b.scope, id: q.id, choice: 2 });
    const history = [...['a', 'b', 'c'].map(ch => ({ role: 'assistant' as const, content: ch.repeat(16_000) })), ...messages];
    http.mockResolvedValueOnce(packet(true));
    await expect(b.request().caller.tutor({ ...practice(b), messages: history })).resolves.toEqual({ reply: 'Fixture explanation' });
    expect(b.headers.get('cache-control')).toBe('private, no-store');
    expect(anonymousId).toEqual(expect.any(String));
    expect(anonymousId).not.toBe(b.scope.owner);
    expect(reserve).toHaveBeenCalledTimes(1);
    expect(reserve).toHaveBeenCalledWith({ userId: null, email: null, anonymousId }, policy);
    expect(recordAiTutorUsage).toHaveBeenCalledTimes(1);
    expect(recordAiTutorUsage).toHaveBeenCalledWith({ eventId: 17, freePreview: true }, usage);
    expect(releaseAiTutorReservation).not.toHaveBeenCalled();
    const first = body(0);
    expect(first.input).toEqual(history.slice(1));
    expect(first.instructions).toContain('machinist-429a');
    expect(first.instructions).not.toMatch(/operator certification context|circular pipe area|OIT Wastewater/);
    expect(first.instructions).not.toContain(b.scope.owner);
    expect(first.instructions).not.toContain(b.jar.get(GUEST_COOKIE)!);
    const item = itemIn(first.instructions);
    expect(item).toMatchObject({ questionRef: q.id, question: q.stem, options: q.options, correctIndex: feedback.key,
      explanation: feedback.explanation, selectedIndex: 2, selectedOptionText: q.options[2] });
    expect(item.steps.map((s: { c: string }) => s.c)).toEqual(feedback.steps);
    expect(item).not.toHaveProperty('questionNumber');
    expect(http).toHaveBeenCalledTimes(2);
    expect(http.mock.calls.map(([url]) => url)).toEqual(Array(2).fill('https://api.openai.com/v1/responses'));
    expect(first).toMatchObject({ model: 'gpt-6.2-astra', reasoning: { effort: 'max' } });
    expect(body(1)).toEqual({ ...first, instructions: first.instructions + AI_TUTOR_CONCISE_RETRY_INSTRUCTION });
  });

  it('resolves a single restored review item and its signed selection, not the rest of the report or an identity credential', async () => {
    const b = await opened();
    const { turn, grade, attempt } = await submitted(b);
    const restored = await b.request().caller.review({ ...b.scope, ticket: grade.ticket });
    const item = restored.items[0]!;
    const email = 'verified@example.test';
    await expect(b.request({ studentEmail: email }).caller.tutor(turn)).resolves.toEqual({ reply: 'Fixture explanation' });
    expect(reserve).toHaveBeenCalledWith({ email, userId: null, anonymousId: null }, policy);
    const sent = body(0);
    expect(itemIn(sent.instructions)).toMatchObject({ questionRef: item.id, question: item.stem, correctIndex: item.key,
      explanation: item.explanation, selectedIndex: item.selected, selectedOptionText: item.options[2] });
    expect(sent.input).toEqual(messages);
    for (const privateValue of [attempt.ticket, grade.ticket, b.jar.get(GUEST_COOKIE)!, b.scope.owner, email]) {
      expect(JSON.stringify(sent)).not.toContain(privateValue);
    }
    expect(sent.instructions).not.toContain(JSON.stringify(restored.items.find(q => q.stem !== item.stem)!.stem));
    expect(recordAiTutorUsage).toHaveBeenCalledWith({ eventId: 17, freePreview: true }, usage);
  });

  it('does not bootstrap, trust a stale owner/version, or admit an assessment-only session', async () => {
    const a = await opened(), other = await opened(), empty = browser();
    const turn = practice(a);
    await expect(empty.request().caller.tutor(turn)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(empty.jar.size).toBe(0);
    await expect(other.request().caller.tutor(turn)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(a.request().caller.tutor({ ...turn, owner: '' })).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(a.request().caller.tutor({ ...turn, version: 'old' } as unknown as Input)).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    await expect(a.request({ assessmentOnlyHasLearnerAccess: false, assessmentOnlySession: { typ: 'assessment-only',
      assignmentId: '00000000-0000-4000-8000-000000000001', courseKey: 'machinist-429a', candidateEmail: 'candidate@example.test', exp: 2_100_000_000 },
    }).caller.tutor(turn)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    a.jar.set(GUEST_COOKIE, 'invalid');
    await expect(a.request().caller.tutor(turn)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(a.jar.get(GUEST_COOKIE)).toBe('invalid');
    noWork();
  });

  it('rejects client authority fields at every level and enforces role, length and last-user bounds before charging', async () => {
    const b = await opened();
    const turn = practice(b);
    const invalid = [
      { ...turn, question: { stem: 'client solution' } }, { ...turn, courseKey: 'other' },
      { ...turn, reference: { ...turn.reference, key: 2 } }, { ...turn, reference: { ...turn.reference, steps: [] } },
      { ...turn, reference: { ...turn.reference, selectedIndex: 4 } }, { ...turn, reference: { ...turn.reference, id: 'x'.repeat(129) } },
      { ...turn, messages: [{ ...messages[0], explanation: 'claimed' }] },
      { ...turn, messages: [{ role: 'system', content: 'policy' }] }, { ...turn, messages: [{ role: 'assistant', content: 'last' }] },
      { ...turn, messages: [{ role: 'user', content: '   ' }] }, { ...turn, messages: [] }, { ...turn, messages: Array(21).fill(messages[0]) },
      { ...turn, messages: [{ role: 'user', content: 'x'.repeat(2001) }] },
      { ...turn, messages: [{ role: 'assistant', content: 'x'.repeat(16001) }, ...messages] },
    ];
    for (const bad of invalid) await expect(b.request().caller.tutor(bad as unknown as Input)).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    noWork();
  });

  it('denies pool crossing, attempts, forged/foreign receipts, nonmembers and review selection overrides before reservation', async () => {
    const a = await opened(), b = await opened();
    const { turn, reference, attempt } = await submitted(a);
    await expect(a.request().caller.tutor({ ...practice(a), reference: { kind: 'practice', id: reference.id, selectedIndex: null } })).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(b.request().caller.tutor({ ...turn, ...b.scope })).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    for (const bad of [
      { ...reference, receipt: attempt.ticket }, { ...reference, receipt: 'invalid' }, { ...reference, receipt: reference.receipt + '.tampered' },
      { ...reference, selectedIndex: 0 }, { ...reference, status: 'submitted' }, { ...reference, explanation: 'raw' },
    ]) await expect(a.request().caller.tutor({ ...turn, reference: bad })).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    await expect(a.request().caller.tutor({ ...turn, reference: { ...reference, id: a.book.practice[0]!.id } })).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(a.request().caller.tutor({ ...turn, messages: [{ role: 'user', content: `My ticket is ${reference.receipt}` }] })).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    noWork();
  });

  it('denies a genuinely expired submitted receipt while the matching course cookie is still valid', async () => {
    const b = await opened();
    const present = Date.now();
    // Backdate the real authority's issuance/submission, not the current cookie.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(present - 32 * 86400_000);
    const old = await startMock(b.scope.owner);
    const grade = await finishMock(b.scope.owner, old.ticket, old.items.map(() => null));
    if (grade.status !== 'submitted') throw new Error('Expected signed fixture receipt');
    vi.setSystemTime(present);
    await expect(b.request().caller.tutor({ ...b.scope, messages, reference: { kind: 'review', id: grade.items[0]!.id, receipt: grade.ticket } })).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    noWork();
  });

  it('honours the ledger decision on concurrent last-slot sends; practice and review request exactly the same lifetime allowance', async () => {
    const b = await opened();
    const p = practice(b), r = (await submitted(b)).turn;
    // Script the external ledger decisions, not a parallel implementation of
    // GET_LOCK/count/insert. Database serialization belongs to the quota tests.
    reserve.mockReset().mockImplementation(async (_id, options) => {
      throw new TRPCError({ code: 'TOO_MANY_REQUESTS', message: options?.limitMessage });
    });
    for (let i = 1; i <= 10; i++) reserve.mockResolvedValueOnce({ eventId: i, freePreview: true });
    for (let i = 0; i < 9; i++) await b.request().caller.tutor(i % 2 ? r : p);
    const outcomes = await Promise.allSettled([b.request().caller.tutor(p), b.request().caller.tutor(r)]);
    expect(outcomes.filter(result => result.status === 'fulfilled')).toHaveLength(1);
    expect(outcomes.find(result => result.status === 'rejected')).toMatchObject({ reason: { code: 'TOO_MANY_REQUESTS', message: limitMessage } });
    const identity = reserve.mock.calls[0]![0];
    expect(identity).toMatchObject({ anonymousId: expect.any(String), userId: null, email: null });
    expect(reserve.mock.calls).toHaveLength(11);
    for (const call of reserve.mock.calls) expect(call).toEqual([identity, policy]);
    expect(http).toHaveBeenCalledTimes(10);
    expect(recordAiTutorUsage).toHaveBeenCalledTimes(10);
    expect(releaseAiTutorReservation).not.toHaveBeenCalled();
    await expect(b.request().caller.practiceAnswer({ ...b.scope, id: b.book.practice[0]!.id, choice: 0 })).resolves.toHaveProperty('explanation');
  });
});

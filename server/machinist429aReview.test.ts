import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { decodeJwt } from 'jose';
import type { TrpcContext } from './_core/context';
import { VERSION } from './machinistReview';
import { machinistReviewRouter } from './routers/machinistReviewRouter';

// Only the editorial inputs are mocked. Exercise the real router, middleware,
// projections, attempt verifier, submission lock and scorer without a database.
vi.mock('./private/machinist429aBank.json', () => {
  // Use the edition's practice ID format with synthetic content, including
  // steps on every row to catch accidental classification by step count.
  const practice = [11, 9, 7, 8, 24, 24, 9, 23].flatMap((count, i) =>
    Array.from({ length: count }, (_, j) => `429A-${'ABCDEFGH'[i]}-P${String(j + 1).padStart(2, '0')}`));
  return { default: Array.from({ length: 250 }, (_, i) => {
    const id = practice[i];
    const n = id ? i : i - practice.length;
    return { id: id ?? `m-${n}`, area: id ? id[5] : 'ABCDEFGH'[n % 8], pool: id ? 'practice' : 'mock', task: n + 1,
      topic: 'Fixture topic', stem: `Fixture item ${n}`, options: ['First', 'Second', 'Third', 'Fourth'],
      key: n % 4, explanation: 'Fixture explanation', steps: ['Fixture step'] };
  }) };
});
vi.mock('./private/machinist429aLessons.json', () => ({ default: [...'ABCDEFGH'].map(area => ({ area, title: `Section ${area}`,
  objectives: ['Fixture objective'], lesson: ['Fixture lesson'], workedExample: 'Fixture example', takeaway: 'Fixture takeaway' })) }));

function account(id = 1, role: 'admin' | 'user' | null = 'admin') {
  const setHeader = vi.fn();
  const ctx = { user: role ? { id, role } : null, res: { setHeader } } as unknown as TrpcContext;
  return { rpc: machinistReviewRouter.createCaller(ctx), scope: { owner: String(id), version: VERSION } as const, setHeader };
}
const gaps = () => Array<number | null>(135).fill(null);
const projected = (q: object) => Object.keys(q).sort().join(',') === 'area,id,options,stem,task,topic';
const fixtureKey = (id: string) => Number(id.split('-')[1]) % 4;

beforeEach(() => {
  vi.stubEnv('JWT_SECRET', 'fixture-only-key-never-use-for-deployment-429a');
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-01T12:00:00Z'));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });

describe('private course boundary', () => {
  it.each([null, 'user'] as const)('denies every procedure via upstream adminProcedure (role %s)', async role => {
    const { rpc, scope } = account(1, role);
    const t = { ...scope, ticket: 'opaque' };
    for (const call of [() => rpc.open(scope), () => rpc.practiceAnswer({ ...scope, id: '429A-A-P01', choice: 0 }),
      () => rpc.start(scope), () => rpc.resume(t), () => rpc.finish({ ...t, answers: gaps() }), () => rpc.review(t)]) {
      await expect(call()).rejects.toMatchObject({ code: 'FORBIDDEN' });
    }
  });
  it('requires a fresh matching identity and separates practice lookup from the reserved pool', async () => {
    const { rpc, scope, setHeader } = account();
    await expect(rpc.open({ ...scope, owner: '2' })).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(rpc.open({ ...scope, version: 'older' as typeof VERSION })).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    const book = await rpc.open(scope);
    expect(book.owner).toBe(scope.owner);
    expect(book.version).toBe(VERSION);
    expect(book.lessons.map(l => l.area).join('')).toBe('ABCDEFGH');
    expect(book.practice).toHaveLength(115);
    expect(book.practice.every(q => Object.keys(q).sort().join() ===
      'area,difficulty,id,isCalculation,options,stem,task,topic' && q.id.startsWith(`429A-${q.area}-P`))).toBe(true);
    expect(book.practice.filter(q => q.isCalculation)).toHaveLength(6);
    expect(setHeader).toHaveBeenCalledWith('Cache-Control', 'private, no-store');
    await expect(rpc.practiceAnswer({ ...scope, id: 'm-1', choice: 1 })).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(rpc.practiceAnswer({ ...scope, id: '429A-A-P02', choice: 4 })).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    expect(await rpc.practiceAnswer({ ...scope, id: '429A-A-P02', choice: 0 })).toEqual({ id: '429A-A-P02', correct: false, key: 1, explanation: 'Fixture explanation', steps: ['Fixture step'] });
  });
});

describe('private timed mock', () => {
  it('issues fresh question-only presentations; resume preserves order and original deadline', async () => {
    const { rpc, scope, setHeader } = account();
    const a = await rpc.start(scope);
    expect(a.ticket).not.toBe((await rpc.start(scope)).ticket);
    expect(a.items).toHaveLength(135);
    expect(new Set(a.items.map(q => q.id)).size).toBe(135);
    expect(a.items.every(q => q.id.startsWith('m-') && projected(q))).toBe(true);
    expect(Object.keys(decodeJwt(a.ticket)).sort()).toEqual(['aud', 'deadline', 'exp', 'iat', 'iss', 'jti', 'order', 'sub', 'v']);
    expect(a.deadline - a.issuedAt).toBe(4 * 3600 * 1000);
    vi.setSystemTime(a.deadline - 1);
    const resumed = await rpc.resume({ ...scope, ticket: a.ticket });
    if (resumed.status !== 'active') throw new Error('Expected active attempt');
    expect(resumed.items.every(projected)).toBe(true);
    expect(resumed.items.map(q => q.id)).toEqual(a.items.map(q => q.id));
    expect(resumed.deadline).toBe(a.deadline);
    expect(resumed.serverNow).toBe(a.deadline - 1);
    expect(setHeader).toHaveBeenCalledTimes(3);
    expect(setHeader.mock.calls.every(([k, v]) => k === 'Cache-Control' && v === 'private, no-store')).toBe(true);
  });
  it('rejects a foreign identity, future issuance, changed signature and wrong-purpose ticket', async () => {
    const a = account(), b = account(2);
    const start = await a.rpc.start(a.scope);
    const t = { ...a.scope, ticket: start.ticket };
    await expect(b.rpc.finish({ ...b.scope, ticket: t.ticket, answers: gaps() })).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    await expect(a.rpc.review(t)).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    const parts = t.ticket.split('.');
    parts[2] = (parts[2]!.startsWith('A') ? 'B' : 'A') + parts[2]!.slice(1);
    await expect(a.rpc.resume({ ...t, ticket: parts.join('.') })).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    vi.setSystemTime(start.issuedAt - 1000);
    await expect(a.rpc.finish({ ...t, answers: gaps() })).rejects.toMatchObject({ code: 'BAD_REQUEST' });
  });
  it('fails closed without the configured signing key, even to verify an existing ticket', async () => {
    const { rpc, scope } = account();
    const { ticket } = await rpc.start(scope);
    vi.stubEnv('JWT_SECRET', '');
    await expect(rpc.start(scope)).rejects.toMatchObject({ code: 'INTERNAL_SERVER_ERROR' });
    await expect(rpc.resume({ ...scope, ticket })).rejects.toMatchObject({ code: 'INTERNAL_SERVER_ERROR' });
  });
  it('returns only expiry at the deadline, including for a full set of changed selections', async () => {
    const { rpc, scope } = account();
    const a = await rpc.start(scope);
    const t = { ...scope, ticket: a.ticket };
    vi.setSystemTime(a.deadline);
    expect(await rpc.resume(t)).toEqual({ status: 'expired' });
    expect(await rpc.finish({ ...t, answers: gaps() })).toEqual({ status: 'expired' });
    expect(await rpc.finish({ ...t, answers: a.items.map(q => fixtureKey(q.id)) })).toEqual({ status: 'expired' });
  });
  it.each([[94, false], [95, true]] as const)('grades %i/135 without rounding the threshold; supports immutable review and exact retry', async (n, pass) => {
    const { rpc, scope } = account();
    const a = await rpc.start(scope);
    const t = { ...scope, ticket: a.ticket };
    await expect(rpc.finish({ ...t, answers: [4, ...gaps().slice(1)] })).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    await expect(rpc.finish({ ...t, answers: [] })).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    const answers = a.items.map((q, i) => i < n ? fixtureKey(q.id) : i === n ? (fixtureKey(q.id) + 1) % 4 : null);
    vi.setSystemTime(a.deadline - 1);
    const r = await rpc.finish({ ...t, answers });
    if (r.status !== 'submitted') throw new Error('Expected submitted review');
    expect([r.correct, r.total, r.passed, r.unanswered]).toEqual([n, 135, pass, 135 - n - 1]);
    expect(r.items).toHaveLength(135);
    expect(r.items.every((q, i) => q.selected === answers[i] && q.key === fixtureKey(q.id) && q.explanation && q.steps.length)).toBe(true);
    expect(r.breakdown.map(x => x.area).join('')).toBe('ABCDEFGH');
    for (const part of r.breakdown) {
      const section = r.items.filter(q => q.area === part.area);
      expect([part.correct, part.total]).toEqual([section.filter(q => q.selected === q.key).length, section.length]);
    }
    expect((await rpc.finish({ ...t, answers })).status).toBe('submitted');
    expect(await rpc.resume(t)).toEqual({ status: 'sealed' });
    await expect(rpc.finish({ ...t, answers: gaps() })).rejects.toMatchObject({ code: 'CONFLICT' });
    await expect(rpc.finish({ ...scope, ticket: r.ticket, answers })).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    vi.setSystemTime(a.deadline + 1000);
    expect(await rpc.finish({ ...t, answers })).toEqual({ status: 'expired' });
    expect((await rpc.review({ ...scope, ticket: r.ticket })).correct).toBe(n);
    const other = account(2);
    await expect(other.rpc.review({ ...other.scope, ticket: r.ticket })).rejects.toMatchObject({ code: 'BAD_REQUEST' });
  });
});

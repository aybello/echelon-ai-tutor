import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TrpcContext } from './_core/context';
import { GUEST_COOKIE } from './machinistGuest';
import { VERSION } from './machinistReview';
import { courseSigningKey } from './machinistSigningKey';
import { machinistCourseRouter } from './routers/machinistCourseRouter';

// Synthetic 22-byte root only; no production credentials or auth mocks.
const root = 's'.repeat(22);
beforeEach(() => { vi.stubEnv('JWT_SECRET', root); });
afterEach(() => vi.unstubAllEnvs());

function browser() {
  const req = { protocol: 'https', headers: { cookie: '' }, ip: '192.0.2.222', get: () => 'fixture-agent' };
  const cookie = vi.fn((name: string, value: string) => { req.headers.cookie = `${name}=${value}`; });
  const ctx = { user: null, req, res: { setHeader: vi.fn(), cookie } } as unknown as TrpcContext;
  return { rpc: machinistCourseRouter.createCaller(ctx), req, cookie };
}
async function opened() {
  const b = browser();
  const book = await b.rpc.open({ owner: '', version: VERSION });
  return { ...b, book, scope: { owner: book.owner, version: VERSION } as const };
}
const unavailable = () => new Error('unavailable');

describe('course signing compatibility', () => {
  it('derives separate 32-byte keys and preserves raw roots of at least 32 bytes', () => {
    expect(new TextEncoder().encode(root)).toHaveLength(22);
    const guest = courseSigningKey('guest', unavailable);
    const mock = courseSigningKey('mock', unavailable);
    expect(guest).toHaveLength(32);
    expect(mock).toHaveLength(32);
    expect([...guest]).not.toEqual([...mock]);
    expect([...courseSigningKey('guest', unavailable)]).toEqual([...guest]);
    for (const length of [32, 48]) {
      const legacy = 'k'.repeat(length);
      vi.stubEnv('JWT_SECRET', legacy);
      for (const purpose of ['guest', 'mock'] as const) {
        expect(courseSigningKey(purpose, unavailable)).toEqual(new TextEncoder().encode(legacy));
      }
    }
  });

  it('supports anonymous open/practice/start/finish/review with a 22-byte root and denies cross-guest access', async () => {
    const a = await opened(), b = await opened();
    expect(a.req.headers.cookie).toMatch(new RegExp(`^${GUEST_COOKIE}=`));
    expect(a.book.owner).not.toBe(b.book.owner);
    expect((await a.rpc.open(a.scope)).owner).toBe(a.scope.owner);
    const q = a.book.practice[0]!;
    expect(await a.rpc.practiceAnswer({ ...a.scope, id: q.id, choice: 0 })).toMatchObject({ id: q.id });
    await expect(b.rpc.start(a.scope)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    const attempt = await a.rpc.start(a.scope);
    expect(attempt.items).toHaveLength(135);
    const answers = Array<number | null>(135).fill(null);
    await expect(b.rpc.resume({ ...b.scope, ticket: attempt.ticket })).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    await expect(b.rpc.finish({ ...b.scope, ticket: attempt.ticket, answers })).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    const grade = await a.rpc.finish({ ...a.scope, ticket: attempt.ticket, answers });
    if (grade.status !== 'submitted') throw new Error('Expected submitted review');
    expect(await a.rpc.review({ ...a.scope, ticket: grade.ticket })).toEqual(grade);
    await expect(b.rpc.review({ ...b.scope, ticket: grade.ticket })).rejects.toMatchObject({ code: 'BAD_REQUEST' });
  });

  it.each([undefined, '', ' \t\n'])('fails closed for an unavailable root (%s)', async secret => {
    const a = await opened();
    const attempt = await a.rpc.start(a.scope);
    const answers = Array<number | null>(135).fill(null);
    const grade = await a.rpc.finish({ ...a.scope, ticket: attempt.ticket, answers });
    if (grade.status !== 'submitted') throw new Error('Expected submitted review');
    if (secret === undefined) delete process.env.JWT_SECRET;
    else vi.stubEnv('JWT_SECRET', secret);
    const fresh = browser();
    for (const call of [
      () => fresh.rpc.open({ owner: '', version: VERSION }),
      () => a.rpc.open(a.scope),
      () => a.rpc.practiceAnswer({ ...a.scope, id: a.book.practice[0]!.id, choice: 0 }),
      () => a.rpc.start(a.scope),
      () => a.rpc.resume({ ...a.scope, ticket: attempt.ticket }),
      () => a.rpc.finish({ ...a.scope, ticket: attempt.ticket, answers }),
      () => a.rpc.review({ ...a.scope, ticket: grade.ticket }),
    ]) {
      await expect(call()).rejects.toMatchObject({ code: 'INTERNAL_SERVER_ERROR' });
    }
    expect(fresh.cookie).not.toHaveBeenCalled();
    for (const purpose of ['guest', 'mock'] as const) {
      expect(() => courseSigningKey(purpose, unavailable)).toThrow('unavailable');
    }
  });
});

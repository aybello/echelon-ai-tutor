import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { SignJWT } from 'jose';
import { machinistCourseRouter } from './routers/machinistCourseRouter';
import { machinistReviewRouter } from './routers/machinistReviewRouter';
import { GUEST_COOKIE } from './machinistGuest';
import { VERSION, startMock } from './machinistReview';
import bank from './private/machinist429aBank.json';
import type { TrpcContext } from './_core/context';
const secret = 'synthetic-machinist-guest-key-32-bytes-minimum';
beforeAll(() => { vi.stubEnv('JWT_SECRET', secret); });
afterAll(() => vi.unstubAllEnvs());
function browser(cookie = '', ip = '192.0.2.1') {
  const headers = new Map<string, unknown>();
  const cookies: { name: string; value: string; options: Record<string, unknown> }[] = [];
  const ctx = { user: null, req: { protocol: 'https', headers: { cookie }, ip, get: () => 'same-fixture-agent' }, res: { setHeader: (k: string, v: unknown) => headers.set(k, v), cookie: (name: string, value: string, options: Record<string, unknown>) => cookies.push({ name, value, options }) } } as unknown as TrpcContext;
  return { caller: machinistCourseRouter.createCaller(ctx), ctx, cookies, headers };
}
async function opened(ip?: string) {
  const first = browser(); const book = await first.caller.open({ owner: '', version: VERSION });
  const cookie = `${GUEST_COOKIE}=${first.cookies[0]!.value}`;
  return { ...browser(cookie, ip), book, issued: first.cookies[0]!, cookie, scope: { owner: book.owner, version: VERSION } as const };
}
describe('free machinist public course', () => {
  it('opens anonymously with exact 115 prompts, eight lessons, no keys or mock prompts', async () => {
    const b = await opened(); expect(b.book.practice).toHaveLength(115); expect(b.book.lessons).toHaveLength(8);
    expect(b.book.owner).toMatch(/^guest:/); expect(b.issued.options).toMatchObject({ httpOnly: true, secure: true, sameSite: 'lax', path: '/api/trpc', maxAge: 2592000000 });
    expect(b.book.practice.every(q => Object.keys(q).sort().join() ===
      'area,difficulty,id,isCalculation,options,stem,task,topic')).toBe(true);
    expect(b.book.practice.map(q => q.id)).toEqual(bank.filter(x => x.pool === 'practice').map(x => x.id));
    expect((await b.caller.open(b.scope)).owner).toBe(b.book.owner); expect(b.cookies).toHaveLength(0);
    expect(b.headers.get('Cache-Control')).toBe('private, no-store');
  });
  it('gives identical network clients distinct random owners, and refuses owner-only impersonation', async () => {
    const a = await opened(), b = await opened(); expect(a.book.owner).not.toBe(b.book.owner);
    await expect(b.caller.start(a.scope)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(browser().caller.start(a.scope)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(a.caller.start({ ...a.scope, owner: '' })).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
  it('refuses forged and expired cookies and only bootstrap can replace them', async () => {
    const a = await opened();
    for (const cookie of [`${GUEST_COOKIE}=forged`, `${a.cookie}; ${a.cookie}`]) {
      const bad = browser(cookie); await expect(bad.caller.start(a.scope)).rejects.toMatchObject({ code: 'FORBIDDEN' }); expect(bad.cookies).toHaveLength(0);
      expect((await bad.caller.open({ owner: '', version: VERSION })).owner).not.toBe(a.book.owner);
    }
    const now = Math.floor(Date.now() / 1000);
    const expired = await new SignJWT({ purpose: 'machinist-429a-guest' }).setProtectedHeader({ alg: 'HS256', typ: 'echelon-429a-guest+jwt' }).setIssuer('echelon:machinist-429a:guest').setAudience('echelon:machinist-429a:course').setSubject(a.book.owner).setIssuedAt(now - 2592001).setExpirationTime(now - 1).sign(new TextEncoder().encode(secret));
    await expect(browser(`${GUEST_COOKIE}=${expired}`).caller.start(a.scope)).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
  it('delivers practice feedback only for practice IDs', async () => {
    const b = await opened(), q = bank.find(x => x.pool === 'practice')!;
    expect(await b.caller.practiceAnswer({ ...b.scope, id: q.id, choice: q.key })).toMatchObject({ correct: true, key: q.key });
    await expect(b.caller.practiceAnswer({ ...b.scope, id: bank.find(x => x.pool === 'mock')!.id, choice: 0 })).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
  it('starts separate 135-item four-hour mock without keys and restores immutable scoring only for its guest', async () => {
    const a = await opened(), b = await opened(); const packet = await a.caller.start(a.scope);
    expect(packet.items).toHaveLength(135); expect(packet.deadline - packet.issuedAt).toBe(14400000);
    expect(packet.items.every(q => Object.keys(q).sort().join() === 'area,id,options,stem,task,topic')).toBe(true);
    const answers = packet.items.map(q => { expect(q).not.toHaveProperty('key'); expect(q).not.toHaveProperty('explanation'); const item = bank.find(x => x.id === q.id)!; expect(item.pool).toBe('mock'); return item.key; });
    await expect(b.caller.resume({ ...b.scope, ticket: packet.ticket })).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    const grade = await a.caller.finish({ ...a.scope, ticket: packet.ticket, answers });
    expect(grade).toMatchObject({ status: 'submitted', total: 135, correct: 135, passed: true, unanswered: 0 });
    if (grade.status !== 'submitted') throw Error('missing grade');
    expect(await a.caller.review({ ...a.scope, ticket: grade.ticket })).toMatchObject({ correct: 135 });
    await expect(b.caller.review({ ...b.scope, ticket: grade.ticket })).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    await expect(a.caller.finish({ ...a.scope, ticket: packet.ticket, answers: answers.map(() => null) })).rejects.toMatchObject({ code: 'CONFLICT' });
  });
  it('bounds starts per guest while another guest retains access', async () => {
    for (let i = 0; i < 8; i++) await startMock('guest:bounded-fixture');
    await expect(startMock('guest:bounded-fixture')).rejects.toMatchObject({ code: 'TOO_MANY_REQUESTS' });
    await expect(startMock('guest:other-bounded-fixture')).resolves.toMatchObject({ status: 'active' });
  });
  it('bounds successful starts per network even if guest cookies rotate', async () => {
    for (let i = 0; i < 64; i++) await startMock('guest:rotated-'+i, 'fixture-network');
    await expect(startMock('guest:rotated-65', 'fixture-network')).rejects.toMatchObject({ code: 'TOO_MANY_REQUESTS' });
    await expect(startMock('guest:separate-network', 'other-fixture-network')).resolves.toMatchObject({ status: 'active' });
  });
  it('enforces network admission through the public router across fresh cookies', async () => {
    async function source(ip: string) {
      return opened(ip);
    }
    for (let i = 0; i < 64; i++) {
      const b = await source('192.0.2.64'); await b.caller.start(b.scope);
    }
    const blocked = await source('192.0.2.64');
    await expect(blocked.caller.start(blocked.scope)).rejects.toMatchObject({ code: 'TOO_MANY_REQUESTS' });
    const separate = await source('192.0.2.65');
    await expect(separate.caller.start(separate.scope)).resolves.toMatchObject({ status: 'active' });
  });
  it('shares admission across one IPv6 network but not a distinct prefix', async () => {
    for (let i = 0; i < 64; i++) {
      const b = await opened('2001:db8:1234:5600::'+(i+1).toString(16));
      await b.caller.start(b.scope);
    }
    const blocked = await opened('2001:db8:1234:5600::ffff');
    await expect(blocked.caller.start(blocked.scope)).rejects.toMatchObject({ code: 'TOO_MANY_REQUESTS' });
    const separate = await opened('2001:db8:1234:5700::1');
    await expect(separate.caller.start(separate.scope)).resolves.toMatchObject({ status: 'active' });
  });
  it('keeps private administrator capacity available after the guest pool fills', async () => {
    for (let i = 0; i < 2048; i++) { try { await startMock('guest:capacity-fixture'); } catch (e) { expect(e).toMatchObject({ code: 'TOO_MANY_REQUESTS' }); break; } }
    await expect(startMock('991337')).resolves.toMatchObject({ status: 'active' });
  }, 15000);
  it('keeps administrator course closed to guests', async () => {
    const a = await opened(); await expect(machinistReviewRouter.createCaller(a.ctx).open(a.scope)).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
});

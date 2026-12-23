import { createHash, createHmac, randomInt, randomUUID } from 'node:crypto';
import { TRPCError } from '@trpc/server';
import { errors, jwtVerify, SignJWT, type JWTPayload } from 'jose';
import { z } from 'zod';
import { courseSigningKey } from './machinistSigningKey';
import type { SignedHandoff } from './signedMockHandoff';
import type { SuitePrompt } from '../shared/courseSuite';

const RECEIPT_LIFE = 30 * 86400;
export function invalidChoice() { return new TRPCError({ code: 'BAD_REQUEST', message: 'Invalid answer selection.' }); }

type GradedPrompt = SuitePrompt & { key: number; explanation: string; steps: readonly string[] };
// One isolated issuer, order and set of first-submission locks per course.
// The caller supplies an allowlisted prompt serializer, never the grading row.
export function createSignedMock<R extends GradedPrompt, P extends SuitePrompt>({
  version: VERSION, areas: AREAS, questions: MOCK, poolSize, seconds: DURATION, passPercent: PASS_PERCENT,
  issuer: ISSUER, type: TYPE, data, prompt, guaranteed = 0, portablePractice, handoff, selectFromShuffled, unscored = 0,
}: {
  version: string; areas: readonly string[]; questions: number; poolSize: number; seconds: number;
  passPercent: number; issuer: string; type: string; guaranteed?: number;
  data: () => { mock: readonly R[] }; prompt: (row: R) => P;
  /** Included in questions. Only an outline sampler can add unscored items. */
  unscored?: number;
  /** Select the scored items. The signed order always indexes the original pool. */
  selectFromShuffled?: (order: readonly number[]) => number[];
  /** Only for unlimited-retake practice with no official result. A signed attempt can
   * survive a process change, with a cross-instance lock when handoff is available. */
  handoff?: SignedHandoff;
  portablePractice?: (verifiedOwner: string) => boolean;
}) {
  const scored = MOCK - unscored;
  if (!Number.isInteger(unscored) || unscored < 0 || scored <= 0 || guaranteed > scored || MOCK > poolSize ||
      (unscored && !selectFromShuffled)) throw new Error('Inconsistent mock settings');
  const answerList = z.array(z.number().int().nonnegative().nullable()).length(MOCK);
  type Picks = z.infer<typeof answerList>;

  type Kind = 'attempt' | 'receipt';
  const audience = (kind: Kind) => `${ISSUER}:${VERSION}:${kind}`;
  // Workers predating the durable lock must reject these attempts.
  const transferableAudience = audience('attempt') + ':transfer-v1';
  const now = () => Math.floor(Date.now() / 1000);
  function signingKey() {
    return courseSigningKey('mock', noKey);
  }
  function noKey() { return new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Private mock signing is unavailable.' }); }
  function invalidTicket() { return new TRPCError({ code: 'BAD_REQUEST', message: 'Invalid or unavailable private ticket.' }); }
  const orderSchema = z.array(z.number().int().min(0).max(poolSize - 1)).length(MOCK).refine(a => new Set(a).size === MOCK);
  const claimsSchema = z.object({
    v: z.literal(VERSION), sub: z.string(), jti: z.string().min(1), iat: z.number().int(), exp: z.number().int(),
    transfer: z.literal(true).optional(), deadline: z.number().int(), order: orderSchema, answers: answerList.optional(), accepted: z.number().int().optional(),
  });
  type Claims = z.infer<typeof claimsSchema>;
  type Fields = Pick<Claims, 'sub' | 'jti' | 'iat' | 'order' | 'deadline' | 'transfer'>;
  function sign(kind: Kind, c: Fields, extra?: { answers: Picks; accepted: number }) {
    const transfer = kind === 'attempt' && c.transfer;
    return new SignJWT({ ...(transfer ? { transfer } : {}), v: VERSION, order: c.order, deadline: c.deadline, ...extra })
      .setProtectedHeader({ alg: 'HS256', typ: TYPE }).setIssuer(ISSUER).setAudience(transfer ? transferableAudience : audience(kind))
      .setSubject(c.sub).setJti(c.jti).setIssuedAt(c.iat)
      .setExpirationTime(c.deadline + (kind === 'receipt' ? RECEIPT_LIFE : 0)).sign(signingKey());
  }
  async function verify(kind: Kind, owner: string, ticket: string) {
    const key = signingKey();
    const canTransfer = kind === 'attempt' && handoff && portablePractice?.(owner);
    let payload: JWTPayload;
    try {
      ({ payload } = await jwtVerify(ticket, key, {
        algorithms: ['HS256'], typ: TYPE, issuer: ISSUER, audience: canTransfer ? [audience(kind), transferableAudience] : audience(kind), subject: owner,
        requiredClaims: ['iat', 'exp', 'jti', 'v', 'deadline', 'order'], clockTolerance: 0,
      }));
    } catch (err) {
      // jose verified the signature before reporting claim expiry. Never decode an
      // unverified token to decide that it is a legitimate expired attempt.
      if (kind !== 'attempt' || !(err instanceof errors.JWTExpired)) throw invalidTicket();
      payload = err.payload;
    }
    const parsed = claimsSchema.safeParse(payload);
    if (!parsed.success) throw invalidTicket();
    const c = parsed.data;
    if (payload.iss !== ISSUER || (c.transfer && !canTransfer) || payload.aud !== (c.transfer ? transferableAudience : audience(kind)) || c.sub !== owner || c.iat > now() ||
        c.deadline !== c.iat + DURATION || c.exp !== c.deadline + (kind === 'receipt' ? RECEIPT_LIFE : 0)) throw invalidTicket();
    return c;
  }

  // Bounded, volatile first-submission latch. No answers or tokens in this map.
  // The digest only compares retries; all authentication/signing is done by jose.
  type Lease = { source?: string; owner: string; end: number; lock?: { digest: string; accepted: number } };
  const privateLeases = new Map<string, Lease>();
  const guestLeases = new Map<string, Lease>();
  const practiceLeases = new Map<string, Lease>();
  function leasesFor(owner: string) {
    return owner.startsWith('guest:') ? guestLeases : portablePractice?.(owner) ? practiceLeases : privateLeases;
  }
  function register(c: Fields, source?: string) {
    const t = now();
    const leases = leasesFor(c.sub);
    for (const [id, entry] of leases) if (entry.end <= t) leases.delete(id);
    if (leases === guestLeases && source && [...leases.values()].filter(entry => entry.source === source).length >= 64) throw new TRPCError({ code: 'TOO_MANY_REQUESTS', message: 'This network has reached its four-hour mock-start limit. Resume a saved mock or try later.' });
    if (leases === guestLeases && [...leases.values()].filter(entry => entry.owner === c.sub).length >= 8) throw new TRPCError({ code: 'TOO_MANY_REQUESTS', message: 'This browser has reached its limit of eight mock starts in four hours. Resume a saved mock or try later.' });
    if (leases.size >= 2048) throw new TRPCError({ code: 'TOO_MANY_REQUESTS', message: 'Too many open practice attempts.' });
    const entry: Lease = { owner: c.sub, source, end: c.deadline };
    leases.set(c.jti, entry);
    return entry;
  }
  function lease(c: Fields) {
    const leases = leasesFor(c.sub);
    const entry = leases.get(c.jti);
    // Only after verifying the ticket and its original deadline. A different
    // worker can restore paid practice, never a private review or guest draft.
    if (!entry && leases === practiceLeases) return undefined;
    if (!entry || entry.owner !== c.sub || entry.end !== c.deadline) throw new TRPCError({ code: 'CONFLICT', message: 'Draft is not open on this server. Discard it to restart.' });
    return entry;
  }
  const expired = () => ({ status: 'expired' as const });
  function active(c: Fields, ticket: string) {
    const { mock } = data();
    return { status: 'active' as const, ...(c.transfer ? { transferable: true as const } : {}), ticket, issuedAt: c.iat * 1000, deadline: c.deadline * 1000, serverNow: Date.now(), items: c.order.map(i => prompt(mock[i]!)) };
  }
  // Attempt JWTs are readable. Never put the mask or a scored-first ordering
  // in them. Recreate the same private ranking on every worker and on review.
  function pretestPositions(jti: string) {
    if (!unscored) return new Set<number>();
    const key = signingKey();
    const positions = Array.from({ length: MOCK }, (_, index) => ({
      index,
      rank: createHmac('sha256', key)
        .update(JSON.stringify(['echelon:mock:pretest:v1', ISSUER, VERSION, jti, index])).digest(),
    }));
    positions.sort((a, b) => a.rank.compare(b.rank));
    return new Set(positions.slice(0, unscored).map(p => p.index));
  }
  function shuffle(order: number[]) {
    for (let i = order.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    return order;
  }
  function sample(order: number[], jti: string) {
    // Select from a larger pool after shuffling, keeping any guaranteed
    // prefix (the local chapter) represented on each attempt.
    if (selectFromShuffled) {
      const selected = selectFromShuffled(order);
      if (!unscored) return orderSchema.parse(selected);
      const chosen = new Set(selected);
      if (selected.length !== scored || chosen.size !== scored) throw new Error('Incomplete scored outline');
      const remaining = shuffle(order.filter(i => !chosen.has(i)));
      const positions = pretestPositions(jti);
      let next = 0;
      return orderSchema.parse(Array.from({ length: MOCK }, (_, n) =>
        positions.has(n) ? remaining.pop() : selected[next++]));
    } else if (poolSize > MOCK) {
      let omit = poolSize - MOCK;
      for (let i = order.length - 1; i >= 0 && omit > 0; i--) {
        if (order[i]! >= guaranteed) { order.splice(i, 1); omit--; }
      }
    }
    return order;
  }
  async function startMock(owner: string, source?: string) {
    data();
    const iat = now(), jti = randomUUID();
    const order = sample(shuffle(Array.from({ length: poolSize }, (_, i) => i)), jti);
    const transfer = handoff && portablePractice?.(owner) && await handoff.available();
    const c: Fields = { ...(transfer ? { transfer: true } : {}), sub: owner, iat, deadline: iat + DURATION, jti, order };
    const ticket = await sign('attempt', c);
    if (c.transfer) await handoff!.register(c);
    // Legacy paid practice drafts require no worker affinity. Allocate a bounded
    // local lock only at submission so abandoned drafts cannot fill the map.
    if (leasesFor(owner) !== practiceLeases) register(c, source);
    return active(c, ticket);
  }
  async function resumeMock(owner: string, ticket: string, device?: string) {
    const c = await verify('attempt', owner, ticket);
    if (now() >= c.deadline) return expired();
    if (c.transfer ? await handoff!.check(c, device) === 'sealed' : lease(c)?.lock) return { status: 'sealed' as const };
    return active(c, ticket);
  }
  function checkPicks(order: number[], answers: Picks) {
    const { mock } = data();
    if (answers.length !== MOCK) throw invalidChoice();
    for (let i = 0; i < MOCK; i++) {
      const a = answers[i];
      if (a !== null && (typeof a !== 'number' || !Number.isInteger(a) || a < 0 || a >= mock[order[i]!]!.options.length)) throw invalidChoice();
    }
  }
  type Progress = { pos: number; answers: Picks };
  async function verifyTransfer(owner: string, ticket: string, { pos, answers }: Progress) {
    const c = await verify('attempt', owner, ticket);
    if (!c.transfer || !handoff || now() >= c.deadline) throw invalidTicket();
    if (!Number.isInteger(pos) || pos < 0 || pos >= MOCK) throw invalidChoice();
    checkPicks(c.order, answers);
    return c;
  }
  async function saveTransfer(owner: string, ticket: string, progress: Progress, device?: string) {
    const c = await verifyTransfer(owner, ticket, progress);
    return handoff!.save(c, ticket, progress, device);
  }
  async function claimTransfer(owner: string, device: string) {
    if (!handoff || !portablePractice?.(owner)) throw invalidTicket();
    return handoff.claim(owner, device, async (ticket, progress) => {
      const c = await verifyTransfer(owner, ticket, progress);
      return { c, active: active(c, ticket) };
    });
  }
  function report(ticket: string, { order, jti }: Fields, answers: Picks) {
    const { mock } = data();
    const pretest = pretestPositions(jti);
    const breakdown = AREAS.map(a => ({ area: a, correct: 0, total: 0 }));
    let correct = 0, unanswered = 0;
    const items = order.map((i, n) => {
      const q = mock[i]!;
      const selected = answers[n] ?? null;
      const trial = pretest.has(n);
      if (!trial) {
        const part = breakdown.find(p => p.area === q.area)!;
        part.total++;
        if (selected === q.key) { correct++; part.correct++; }
        if (selected === null) unanswered++;
      }
      return { ...prompt(q), selected, key: q.key, explanation: q.explanation, steps: [...q.steps],
        ...(trial ? { unscored: true as const } : {}) };
    });
    return { status: 'submitted' as const, ticket, items, correct, total: scored, unanswered, passed: correct / scored >= PASS_PERCENT / 100, breakdown };
  }
  async function finishMock(owner: string, ticket: string, answers: Picks, device?: string) {
    const c = await verify('attempt', owner, ticket);
    if (now() >= c.deadline) return expired();
    checkPicks(c.order, answers);
    const digest = createHash('sha256').update(JSON.stringify(answers)).digest('hex');
    const accepted = now();
    // No await between the deadline check and first-answer-set lock.
    if (accepted >= c.deadline) return expired();
    if (accepted < c.iat) throw invalidTicket();
    if (c.transfer) {
      const locked = await handoff!.seal(c, digest, device);
      const receipt = await sign('receipt', c, { answers, accepted: locked });
      return report(receipt, c, answers);
    }
    const entry = lease(c) ?? register(c);
    if (entry.lock && entry.lock.digest !== digest) throw new TRPCError({ code: 'CONFLICT', message: 'Submission already finalized with other selections.' });
    entry.lock ??= { digest, accepted };
    const receipt = await sign('receipt', c, { answers, accepted: entry.lock.accepted });
    return report(receipt, c, answers);
  }
  async function readReview(owner: string, ticket: string) {
    // Separate audience: only an immutable receipt created by an in-time finish
    // can restore a grade. No new selections are taken on this path.
    const c = await verify('receipt', owner, ticket);
    if (!c.answers || c.accepted === undefined || c.accepted < c.iat || c.accepted >= c.deadline || c.accepted > now() || now() >= c.exp) throw invalidTicket();
    checkPicks(c.order, c.answers);
    return report(ticket, c, c.answers);
  }
  return { answerList, startMock, resumeMock, finishMock, readReview, saveTransfer, claimTransfer };
}

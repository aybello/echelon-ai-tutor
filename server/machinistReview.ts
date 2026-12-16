import { createHash, randomInt, randomUUID } from 'node:crypto';
import { TRPCError } from '@trpc/server';
import { errors, jwtVerify, SignJWT, type JWTPayload } from 'jose';
import { z } from 'zod';
import bankJson from './private/machinist429aBank.json';
import lessonsJson from './private/machinist429aLessons.json';
import { courseSigningKey } from './machinistSigningKey';

export const VERSION = '429a-2026-12-v1';
const AREAS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const;
const PRACTICE = 115;
const MOCK = 135;
const FOUR_HOURS = 4 * 60 * 60;
const PASS_PERCENT = 70;
const RECEIPT_LIFE = 30 * 86400;

// This describes the sources and exam actually served by this authority. Do not
// initialize it from the suite declaration that the publication gate checks.
export const MACHINIST_SUITE_METADATA = {
  key: 'machinist-429a', version: VERSION, authority: 'machinistCourse',
  sources: { practice: '429a.practice', mock: '429a.reserved', lessons: '429a.lessons', cards: '429a.study-cards' },
  exam: { questions: MOCK, poolSize: MOCK, durationMinutes: FOUR_HOURS / 60, passPercent: PASS_PERCENT, pool: 'reserved' },
} as const;

const text = z.string().trim().min(1);
const area = z.preprocess(s => typeof s === 'string'
  ? /^(?:area\s+)?([A-H])(?:$|[\s:.)–—-])/i.exec(s.trim())?.[1]?.toUpperCase() : s, z.enum(AREAS));
const rowSchema = z.object({
  id: text, area, pool: z.enum(['practice', 'mock']), task: z.number(), topic: text, stem: text,
  options: z.array(text).length(4), key: z.number().int().nonnegative(), explanation: text, steps: z.array(text),
}).refine(q => q.key < q.options.length);
const lessonSchema = z.object({
  area, title: text, objectives: z.array(text).min(1), lesson: z.array(text).min(1), workedExample: text, takeaway: text,
  summary: text.optional(),
  keyFacts: z.array(z.object({ label: text, value: text })).min(1).optional(),
  formulas: z.array(z.object({ name: text, formula: text, note: text.optional() })).min(1).optional(),
  topics: z.array(z.object({ heading: text, points: z.array(text).min(1) })).min(1).optional(),
  table: z.object({ title: text, columns: z.array(z.string()).min(1), rows: z.array(z.array(text)).min(1) }).optional(),
  mistakes: z.array(text).min(1).optional(),
});
type Row = z.infer<typeof rowSchema>;

function badContent() {
  return new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Private course content is unavailable.' });
}
function buildIndex(bankSource: unknown = bankJson, lessonSource: unknown = lessonsJson) {
  const bank = z.array(rowSchema).length(PRACTICE + MOCK).safeParse(bankSource);
  const notes = z.array(lessonSchema).length(AREAS.length).safeParse(lessonSource);
  if (!bank.success || !notes.success) throw badContent();
  const practice = bank.data.filter(q => q.pool === 'practice');
  const mock = bank.data.filter(q => q.pool === 'mock');
  const lessons = AREAS.map(a => {
    const item = notes.data.find(l => l.area === a);
    if (!item || !practice.some(q => q.area === a) || !mock.some(q => q.area === a)) throw badContent();
    return item;
  });
  if (new Set(bank.data.map(q => q.id)).size !== bank.data.length || practice.length !== PRACTICE || mock.length !== MOCK) throw badContent();
  return { practice, mock, lessons, practiceById: new Map(practice.map(q => [q.id, q] as const)) };
}

// Exercise the actual grader's content contract on the supplied publication
// rows, not a cached production index. Joining the pools alone would hide a
// row bound on the wrong side of the split.
export function validateMachinistGradedSources(source: { practice: readonly unknown[]; mock: readonly unknown[]; lessons: unknown }) {
  const labeled = (rows: readonly unknown[], pool: Row['pool']) => rows.every(q =>
    typeof q === 'object' && q !== null && 'pool' in q && q.pool === pool);
  if (!labeled(source.practice, 'practice') || !labeled(source.mock, 'mock')) throw badContent();
  buildIndex([...source.practice, ...source.mock], source.lessons);
}
let index: ReturnType<typeof buildIndex> | undefined;
function data() { return index ??= buildIndex(); }

// Allowlist, not a spread of a bank row. New editorial fields stay server-only.
function prompt(q: Row) {
  return { id: q.id, area: q.area, task: q.task, topic: q.topic, stem: q.stem, options: [...q.options] };
}
export function catalog(owner: string) {
  const { practice, lessons } = data();
  return { owner, version: VERSION, suite: MACHINIST_SUITE_METADATA, practice: practice.map(prompt), lessons };
}
function practiceRow(id: string) {
  const q = data().practiceById.get(id);
  if (!q) throw new TRPCError({ code: 'NOT_FOUND', message: 'Practice item not found.' });
  return q;
}
// Server-only detail for one practice item. Never search the reserved pool.
export function readPracticeTutorItem(id: string) {
  const q = practiceRow(id);
  return { ...prompt(q), key: q.key, explanation: q.explanation, steps: [...q.steps] };
}
export function answerPractice(id: string, choice: number) {
  const q = practiceRow(id);
  if (!Number.isInteger(choice) || choice < 0 || choice >= q.options.length) throw invalidChoice();
  return { id: q.id, correct: q.key === choice, key: q.key, explanation: q.explanation, steps: [...q.steps] };
}
function invalidChoice() { return new TRPCError({ code: 'BAD_REQUEST', message: 'Invalid answer selection.' }); }
export const answerList = z.array(z.number().int().nonnegative().nullable()).length(MOCK);
type Picks = z.infer<typeof answerList>;

const ISSUER = 'echelon:private:machinist-review';
const TYPE = 'echelon-429a+jwt';
type Kind = 'attempt' | 'receipt';
const audience = (kind: Kind) => `${ISSUER}:${VERSION}:${kind}`;
const now = () => Math.floor(Date.now() / 1000);
function signingKey() {
  return courseSigningKey('mock', noKey);
}
function noKey() { return new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Private mock signing is unavailable.' }); }
function invalidTicket() { return new TRPCError({ code: 'BAD_REQUEST', message: 'Invalid or unavailable private ticket.' }); }
const orderSchema = z.array(z.number().int().min(0).max(MOCK - 1)).length(MOCK).refine(a => new Set(a).size === MOCK);
const claimsSchema = z.object({
  v: z.literal(VERSION), sub: z.string(), jti: z.string().min(1), iat: z.number().int(), exp: z.number().int(),
  deadline: z.number().int(), order: orderSchema, answers: answerList.optional(), accepted: z.number().int().optional(),
});
type Claims = z.infer<typeof claimsSchema>;
type Fields = Pick<Claims, 'sub' | 'jti' | 'iat' | 'order' | 'deadline'>;
function sign(kind: Kind, c: Fields, extra?: { answers: Picks; accepted: number }) {
  return new SignJWT({ v: VERSION, order: c.order, deadline: c.deadline, ...extra })
    .setProtectedHeader({ alg: 'HS256', typ: TYPE }).setIssuer(ISSUER).setAudience(audience(kind))
    .setSubject(c.sub).setJti(c.jti).setIssuedAt(c.iat)
    .setExpirationTime(c.deadline + (kind === 'receipt' ? RECEIPT_LIFE : 0)).sign(signingKey());
}
async function verify(kind: Kind, owner: string, ticket: string) {
  const key = signingKey();
  let payload: JWTPayload;
  try {
    ({ payload } = await jwtVerify(ticket, key, {
      algorithms: ['HS256'], typ: TYPE, issuer: ISSUER, audience: audience(kind), subject: owner,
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
  if (payload.iss !== ISSUER || payload.aud !== audience(kind) || c.sub !== owner || c.iat > now() ||
      c.deadline !== c.iat + FOUR_HOURS || c.exp !== c.deadline + (kind === 'receipt' ? RECEIPT_LIFE : 0)) throw invalidTicket();
  return c;
}

// Bounded, volatile first-submission latch. No account, answers, or token in this
// map. Unknown nonce fails CLOSED (e.g. process restart), not open for replay.
// The digest only compares retries; all authentication/signing is done by jose.
type Lease = { source?: string; owner: string; end: number; lock?: { digest: string; accepted: number } };
const privateLeases = new Map<string, Lease>();
const guestLeases = new Map<string, Lease>();
function leasesFor(owner: string) { return owner.startsWith('guest:') ? guestLeases : privateLeases; }
function lease(c: Fields) {
  const entry = leasesFor(c.sub).get(c.jti);
  if (!entry || entry.end !== c.deadline) throw new TRPCError({ code: 'CONFLICT', message: 'Draft is not open on this server. Discard it to restart.' });
  return entry;
}
const expired = () => ({ status: 'expired' as const });
function active(c: Fields, ticket: string) {
  const { mock } = data();
  return { status: 'active' as const, ticket, issuedAt: c.iat * 1000, deadline: c.deadline * 1000, serverNow: Date.now(), items: c.order.map(i => prompt(mock[i]!)) };
}
export async function startMock(owner: string, source?: string) {
  data();
  const iat = now();
  const order = Array.from({ length: MOCK }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  const c = { sub: owner, iat, deadline: iat + FOUR_HOURS, jti: randomUUID(), order };
  const ticket = await sign('attempt', c);
  const t = now();
  const leases = leasesFor(owner);
  for (const [id, entry] of leases) if (entry.end <= t) leases.delete(id);
  if (owner.startsWith('guest:') && source && [...leases.values()].filter(entry => entry.source === source).length >= 64) throw new TRPCError({ code: 'TOO_MANY_REQUESTS', message: 'This network has reached its four-hour mock-start limit. Resume a saved mock or try later.' });
  if (owner.startsWith('guest:') && [...leases.values()].filter(entry => entry.owner === owner).length >= 8) throw new TRPCError({ code: 'TOO_MANY_REQUESTS', message: 'This browser has reached its limit of eight mock starts in four hours. Resume a saved mock or try later.' });
  if (leases.size >= 2048) throw new TRPCError({ code: 'TOO_MANY_REQUESTS', message: 'Too many open private attempts.' });
  leases.set(c.jti, { owner, source, end: c.deadline });
  return active(c, ticket);
}
export async function resumeMock(owner: string, ticket: string) {
  const c = await verify('attempt', owner, ticket);
  if (now() >= c.deadline) return expired();
  if (lease(c).lock) return { status: 'sealed' as const };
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
function report(ticket: string, order: number[], answers: Picks) {
  const { mock } = data();
  const breakdown = AREAS.map(a => ({ area: a, correct: 0, total: 0 }));
  let correct = 0, unanswered = 0;
  const items = order.map((i, n) => {
    const q = mock[i]!;
    const selected = answers[n] ?? null;
    const part = breakdown.find(p => p.area === q.area)!;
    part.total++;
    if (selected === q.key) { correct++; part.correct++; }
    if (selected === null) unanswered++;
    return { ...prompt(q), selected, key: q.key, explanation: q.explanation, steps: [...q.steps] };
  });
  return { status: 'submitted' as const, ticket, items, correct, total: MOCK, unanswered, passed: correct / MOCK >= PASS_PERCENT / 100, breakdown };
}
export async function finishMock(owner: string, ticket: string, answers: Picks) {
  const c = await verify('attempt', owner, ticket);
  if (now() >= c.deadline) return expired();
  const entry = lease(c);
  checkPicks(c.order, answers);
  const digest = createHash('sha256').update(JSON.stringify(answers)).digest('hex');
  const accepted = now();
  // No await between the deadline check and first-answer-set lock.
  if (accepted >= c.deadline) return expired();
  if (accepted < c.iat) throw invalidTicket();
  if (entry.lock && entry.lock.digest !== digest) throw new TRPCError({ code: 'CONFLICT', message: 'Submission already finalized with other selections.' });
  entry.lock ??= { digest, accepted };
  const receipt = await sign('receipt', c, { answers, accepted: entry.lock.accepted });
  return report(receipt, c.order, answers);
}
export async function readReview(owner: string, ticket: string) {
  // Separate audience: only an immutable receipt created by an in-time finish
  // can restore a grade. No new selections are taken on this path.
  const c = await verify('receipt', owner, ticket);
  if (!c.answers || c.accepted === undefined || c.accepted < c.iat || c.accepted >= c.deadline || c.accepted > now() || now() >= c.exp) throw invalidTicket();
  checkPicks(c.order, c.answers);
  return report(ticket, c.order, c.answers);
}

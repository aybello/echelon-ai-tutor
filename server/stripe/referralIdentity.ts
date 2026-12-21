import { createHash, createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, eq } from "drizzle-orm";
import { SignJWT, jwtVerify } from "jose";
import { referralVerifications } from "../../drizzle/referralsSchema";
import { normalizeEmail } from "../_core/access";
import { assertLearnerStateAllowed } from "../_core/assessmentOnlySession";
import type { TrpcContext } from "../_core/context";
import { ENV } from "../_core/env";
import { sendOtpEmail } from "../email";
import { checkoutIdentityMatches } from "./checkoutIdentity";
import type { Database } from "./eventLedger";

import { OFFER_PROOF_COOKIE as PROOF_COOKIE } from "../../shared/referral";
const PROOF_TTL = 30 * 60_000;
const CODE_TTL = 10 * 60_000;
const MAX_TRIES = 5;

/** Collapse common mailbox aliases for discount uniqueness, never for learner access. */
export function referralMailbox(address: string) {
  const [local, domain] = normalizeEmail(address).split("@");
  const base = local.split("+")[0];
  return domain === "gmail.com" || domain === "googlemail.com"
    ? base.replaceAll(".", "") + "@gmail.com" : base + "@" + domain;
}
export function buyerHash(email: string) {
  return createHash("sha256").update("exam-offer:" + referralMailbox(email)).digest("hex");
}

function secret() {
  if (!ENV.cookieSecret) throw new Error("Missing checkout proof key");
  return createHmac("sha256", ENV.cookieSecret).update("discount-proof-v1").digest();
}

function digest(email: string, code: string, otp: string) {
  return createHmac("sha256", secret()).update(JSON.stringify([email, code, otp])).digest("hex");
}

function invalid(): never {
  throw new TRPCError({ code: "UNAUTHORIZED", message: "Confirm your email for this offer." });
}
function limited(): never {
  throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Please wait before requesting another code." });
}

export function signedInBuyer(ctx: TrpcContext) {
  assertLearnerStateAllowed(ctx);
  if (!ctx.user && !ctx.studentEmail) return null;
  const email = normalizeEmail(ctx.user ? ctx.user.email : ctx.studentEmail);
  if (!email || !checkoutIdentityMatches(ctx, email)) return invalid();
  return email;
}

export async function referralBuyer(ctx: TrpcContext, code: string) {
  const signedIn = signedInBuyer(ctx);
  if (signedIn) return signedIn;
  const token = ctx.req.cookies?.[PROOF_COOKIE];
  if (typeof token !== "string") return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"], audience: "individual-offer" });
    if (payload.code === code && typeof payload.address === "string") return normalizeEmail(payload.address);
  } catch { /* A stale offer can never become an identity. */ }
  return null;
}

const requests = new WeakSet<object>();
export async function requestOfferCode(db: Database, ctx: TrpcContext, code: string, email: string, locale?: "en" | "fr") {
  // A batched request counts as one IP-limited HTTP call. Send at most one message per call.
  if (requests.has(ctx.req)) return limited();
  requests.add(ctx.req);
  const mailboxHash = buyerHash(email);
  const otp = randomInt(1_000_000).toString().padStart(6, "0");
  const verifier = digest(email, code, otp);
  await db.transaction(async tx => {
    await tx.insert(referralVerifications).values({ mailboxHash, verifier: "", sentAt: new Date(86_400_000) })
      .onDuplicateKeyUpdate({ set: { mailboxHash } });
    const [row] = await tx.select().from(referralVerifications)
      .where(eq(referralVerifications.mailboxHash, mailboxHash)).for("update");
    if (!row || row.sentAt.getTime() > Date.now() - 60_000) return limited();
    await tx.update(referralVerifications).set({ verifier, attempts: 0, sentAt: new Date() })
      .where(eq(referralVerifications.mailboxHash, mailboxHash));
  });
  try {
    await sendOtpEmail({ email, code: otp, expiresInMinutes: CODE_TTL / 60_000, locale, purpose: "individual-offer" });
  } catch {
    await db.update(referralVerifications).set({ verifier: "" })
      .where(and(eq(referralVerifications.mailboxHash, mailboxHash), eq(referralVerifications.verifier, verifier)));
    throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "Unable to send a verification code." });
  }
}

/** Verify a checkout address only. This token cannot sign in, read records or unlock content. */
export async function consumeOfferCode(db: Database, code: string, email: string, otp: string) {
  const mailboxHash = buyerHash(email);
  const result = await db.transaction(async tx => {
    const [row] = await tx.select().from(referralVerifications)
      .where(eq(referralVerifications.mailboxHash, mailboxHash)).for("update");
    if (!row?.verifier || row.sentAt.getTime() + CODE_TTL <= Date.now()) return "expired";
    if (row.attempts >= MAX_TRIES) return "limited";
    const match = timingSafeEqual(Buffer.from(row.verifier), Buffer.from(digest(email, code, otp)));
    await tx.update(referralVerifications).set(match ? { verifier: "" } : { attempts: row.attempts + 1 })
      .where(eq(referralVerifications.mailboxHash, mailboxHash));
    return match ? "verified" : "invalid";
  });
  // Throw only after the attempt has committed.
  if (result === "limited") return limited();
  if (result !== "verified") return invalid();
}

export async function issueOfferProof(ctx: TrpcContext, code: string, email: string) {
  const token = await new SignJWT({ code, address: email }).setProtectedHeader({ alg: "HS256" })
    .setIssuedAt().setAudience("individual-offer").setExpirationTime(Math.floor((Date.now() + PROOF_TTL) / 1000)).sign(secret());
  ctx.res.cookie(PROOF_COOKIE, token, {
    httpOnly: true, secure: ENV.isProduction, sameSite: "lax", path: "/api/trpc", maxAge: PROOF_TTL,
  });
}

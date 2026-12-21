import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { OFFER_PROOF_COOKIE, REFERRAL_CODE_PATTERN } from "../../shared/referral";
import { normalizeEmail } from "../_core/access";
import { publicProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { consumeOfferCode, issueOfferProof, referralBuyer, requestOfferCode, signedInBuyer } from "../stripe/referralIdentity";
import { activeReferrer, createReferral, mayClaim, myReferral, referralsEnabled, unavailable } from "../stripe/referrals";

const offer = z.object({ code: z.string().regex(REFERRAL_CODE_PATTERN) }).strict();
const verify = offer.extend({ email: z.string().trim().email().max(320).transform(normalizeEmail) });
const privateResponse = publicProcedure.use(async ({ ctx, next }) => {
  ctx.res.setHeader("Cache-Control", "private, no-store");
  return next();
});
async function ready() {
  if (!referralsEnabled()) return unavailable();
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "Offers are temporarily unavailable." });
  return db;
}

export const referralRouter = router({
  dismiss: privateResponse.mutation(({ ctx }) => {
    ctx.res.clearCookie(OFFER_PROOF_COOKIE, { path: "/api/trpc" });
    return { removed: true };
  }),
  mine: privateResponse.query(async ({ ctx }) => {
    const enabled = referralsEnabled();
    const email = signedInBuyer(ctx);
    if (!enabled || !email) return { enabled, eligible: false, course: null, code: null, referrals: 0, daysEarned: 0, expiresAt: null };
    return myReferral(await ready(), email);
  }),
  create: privateResponse.mutation(async ({ ctx }) => {
    const email = signedInBuyer(ctx);
    if (!email) throw new TRPCError({ code: "UNAUTHORIZED", message: "Sign in with your purchase email." });
    return createReferral(await ready(), email);
  }),
  // POST keeps codes out of query strings and access logs.
  check: privateResponse.input(offer).mutation(async ({ ctx, input }) => {
    if (!referralsEnabled()) return { status: "unavailable" } as const;
    const db = await ready();
    const email = await referralBuyer(ctx, input.code);
    if (!await activeReferrer(db, input.code)) return { status: "unavailable" } as const;
    if (!email) return { status: "sign_in" } as const;
    return await mayClaim(db, input.code, email, ctx.user?.id)
      ? { status: "available" } as const : { status: "ineligible" } as const;
  }),
  requestCode: privateResponse.input(verify.extend({ locale: z.enum(["en", "fr"]).optional() })).mutation(async ({ ctx, input }) => {
    const db = await ready();
    if (signedInBuyer(ctx) || !await activeReferrer(db, input.code)) return unavailable();
    // Eligibility is checked only after inbox proof to prevent probing purchase history.
    await requestOfferCode(db, ctx, input.code, input.email, input.locale);
    return { sent: true };
  }),
  verifyCode: privateResponse.input(verify.extend({ otp: z.string().regex(/^\d{6}$/) })).mutation(async ({ ctx, input }) => {
    const db = await ready();
    if (signedInBuyer(ctx)) return unavailable();
    await consumeOfferCode(db, input.code, input.email, input.otp);
    if (!await mayClaim(db, input.code, input.email)) return unavailable();
    await issueOfferProof(ctx, input.code, input.email);
    return { verified: true };
  }),
});

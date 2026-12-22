import { createHash, randomInt } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { emailOtpCodes } from "../../drizzle/schema";
import { checkoutOrigin, hostnameFromAuthority, siteForHostname } from "../../shared/sitePolicy";
import { US_TEAM_LIBRARY } from "../../shared/usTeamLibrary";
import type { TeamStreamTier } from "../../shared/teamPricing";
import { normalizeEmail } from "../_core/access";
import type { TrpcContext } from "../_core/context";
import { publicProcedure, router } from "../_core/trpc";
import { verifyAndConsumeOtp } from "../auth/atomicVerification";
import { currentUsTeamKeys, ORGANIZATION_COMMERCE_ENABLED, US_TEAM_COMMERCE_ENABLED, US_TEAM_TAX_POLICY } from "../commercialAvailability";
import { getDb } from "../db";
import { sendOtpEmail } from "../email";
import { checkoutIdentityMatches } from "../stripe/checkoutIdentity";
import { issueUsTeamProof } from "../teams/usTeamBuyer";

const email = z.string().trim().email().max(320).transform(normalizeEmail);
const digest = (value: string) => createHash("sha256").update("us-team-checkout:" + value).digest("hex");
const addressKey = (value: string) => "us-team:" + digest(value);

function enabled(ctx: TrpcContext) {
  if (!ORGANIZATION_COMMERCE_ENABLED || !US_TEAM_COMMERCE_ENABLED ||
      US_TEAM_TAX_POLICY !== "stripe-automatic" || ctx.assessmentOnlySession) return false;
  const { host, origin } = ctx.req.headers;
  const hostname = hostnameFromAuthority(host);
  return siteForHostname(hostname)?.region === "US" && !!checkoutOrigin(hostname, host, origin);
}

async function verificationDb(ctx: TrpcContext) {
  if (!enabled(ctx) || ctx.user || ctx.studentEmail || !ctx.req.headers.origin) throw new TRPCError({ code: "FORBIDDEN" });
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "SERVICE_UNAVAILABLE" });
  return db;
}

export const usTeamRouter = router({
  offer: publicProcedure.query(async ({ ctx }) => {
    ctx.res.setHeader("Cache-Control", "private, no-store");
    if (!enabled(ctx)) return null;
    const db = await getDb();
    if (!db) return null;
    const keys = new Set(await currentUsTeamKeys("all-access", db));
    const tiers = (Object.keys(US_TEAM_LIBRARY) as TeamStreamTier[]).filter(tier =>
      US_TEAM_LIBRARY[tier].length > 0 && US_TEAM_LIBRARY[tier].every(key => keys.has(key)));
    const manager = normalizeEmail(ctx.user?.email ?? ctx.studentEmail);
    if (!tiers.length || ((ctx.user || ctx.studentEmail) && !checkoutIdentityMatches(ctx, manager))) return null;
    return { tiers, manager: manager || null };
  }),
  requestCode: publicProcedure.input(z.object({ email })).mutation(async ({ ctx, input }) => {
    const db = await verificationDb(ctx);
    const code = String(randomInt(1_000_000)).padStart(6, "0");
    // Separate mailbox key prevents this flow from consuming a learner login.
    const [insert] = await db.insert(emailOtpCodes).values({
      email: addressKey(input.email), codeHash: digest(code), expiresAt: new Date(Date.now() + 600_000),
    });
    try {
      await sendOtpEmail({ email: input.email, code, expiresInMinutes: 10, locale: "en" });
    } catch {
      await db.update(emailOtpCodes).set({ usedAt: new Date() }).where(eq(emailOtpCodes.id, insert.insertId));
      throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "The verification email could not be sent." });
    }
    return { sent: true };
  }),
  verifyCode: publicProcedure.input(z.object({ email, code: z.string().regex(/^\d{6}$/) }))
    .mutation(async ({ ctx, input }) => {
      const db = await verificationDb(ctx);
      const claim = await verifyAndConsumeOtp(db, emailOtpCodes, addressKey(input.email), digest(input.code));
      if (!claim.valid) throw new TRPCError({ code: "UNAUTHORIZED", message: "Check your code or request a new one." });
      return { proof: await issueUsTeamProof(input.email) };
    }),
});

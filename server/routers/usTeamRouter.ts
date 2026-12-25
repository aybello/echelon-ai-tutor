import { createHash, randomInt } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { emailOtpCodes, organizations, stripeEventLog } from "../../drizzle/schema";
import { ENV } from "../_core/env";
import { checkoutOrigin, siteForHostname } from "../../shared/sitePolicy";
import { US_TEAM_LIBRARY } from "../../shared/usTeamLibrary";
import type { TeamStreamTier } from "../../shared/teamPricing";
import { normalizeEmail } from "../_core/access";
import type { TrpcContext } from "../_core/context";
import { publicProcedure, router } from "../_core/trpc";
import { verifyAndConsumeOtp } from "../auth/atomicVerification";
import { currentUsTeamKeys, ORGANIZATION_COMMERCE_ENABLED, US_TEAM_COMMERCE_ENABLED, US_TEAM_TAX_POLICY } from "../commercialAvailability";
import { getDb } from "../db";
import { sendOtpEmail } from "../email";
import { US_TEAM_ORDER } from "../stripe/usTeamCheckout";
import { paidUsTeam } from "../teams/usTeamAccess";
import { issueUsTeamProof, signedUsTeamBuyer } from "../teams/usTeamBuyer";

const email = z.string().trim().email().max(320).transform(normalizeEmail);
const digest = (value: string) => createHash("sha256").update("us-team-checkout:" + value).digest("hex");
const addressKey = (value: string) => "us-team:" + digest(value);

// Match the individual checkout's deployment policy. On an internal Host,
// only an explicitly public production deployment plus an exact browser Origin
// can authorize US traffic. Never take payment authority from forwarded headers.
export function usTeamSite(
  { host, origin }: { host?: string; origin?: string }, productionBase?: string,
) {
  const base = checkoutOrigin(host?.toLowerCase().replace(/:443$/, ""), host, origin, undefined, productionBase);
  return !!base && siteForHostname(new URL(base).hostname)?.region === "US";
}

function usSite(ctx: TrpcContext) {
  return usTeamSite(ctx.req.headers, ENV.isProduction ? ENV.appBaseUrl : undefined);
}

function enabled(ctx: TrpcContext) {
  return ORGANIZATION_COMMERCE_ENABLED && US_TEAM_COMMERCE_ENABLED &&
    US_TEAM_TAX_POLICY === "stripe-automatic" && !ctx.assessmentOnlySession && usSite(ctx);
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
    const manager = signedUsTeamBuyer(ctx);
    if (!tiers.length || ((ctx.user || ctx.studentEmail) && !manager)) return null;
    return { tiers, manager };
  }),
  // A return URL can only locate a paid order for the signed-in owner. Never
  // mint a session, provision a team or disclose another manager's order.
  // Keep this available even if new sales are subsequently paused.
  checkoutStatus: publicProcedure.input(z.object({ sessionId: z.string().regex(/^cs_[A-Za-z0-9_-]{1,125}$/) }))
    .query(async ({ ctx, input }) => {
      ctx.res.setHeader("Cache-Control", "private, no-store");
      if (!usSite(ctx)) throw new TRPCError({ code: "FORBIDDEN" });
      const manager = signedUsTeamBuyer(ctx);
      if (!manager) return { state: "sign-in" } as const;
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "SERVICE_UNAVAILABLE" });
      const rows = await db.select({ org: organizations, sessionId: stripeEventLog.stripeObjectId })
        .from(organizations).innerJoin(stripeEventLog, eq(organizations.id, stripeEventLog.orgId))
        .where(and(eq(organizations.managerEmail, manager), eq(stripeEventLog.eventType, US_TEAM_ORDER),
          eq(stripeEventLog.status, "us_paid"), eq(stripeEventLog.dbProcessed, true),
          eq(stripeEventLog.stripeObjectId, input.sessionId))).limit(2);
      const row = rows[0];
      if (rows.length !== 1 || row.sessionId !== input.sessionId || row.org.managerEmail !== manager ||
          !paidUsTeam(row.org, new Date())) return { state: "pending" } as const;
      return { state: "ready", orgId: row.org.id } as const;
    }),
  requestCode: publicProcedure.input(z.object({ email })).mutation(async ({ ctx, input }) => {
    const db = await verificationDb(ctx);
    const code = String(randomInt(1_000_000)).padStart(6, "0");
    // Separate mailbox key prevents this flow from consuming a learner login.
    const [insert] = await db.insert(emailOtpCodes).values({
      email: addressKey(input.email), codeHash: digest(code), expiresAt: new Date(Date.now() + 600_000),
    });
    try {
      await sendOtpEmail({ purpose: "us-team-checkout", email: input.email, code, expiresInMinutes: 10, locale: "en" });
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

import { renderEchelonEmail } from "../emailDesign";
import { recordLearnerSignIn } from "../learnerSignIn";
/**
 * dashboardAuthRouter — legacy route name for email verification / restore access.
 *
 * This creates a verified Echelon email session used by dashboard, account,
 * study history, and team access. It is NOT a separate dashboard login product.
 *
 * Flow:
 *   1. sendOtp: client sends email -> server resolves live entitlements
 *              -> if hasAnyAccess or isManager, generates 6-digit code -> stores SHA-256 hash -> sends email
 *   2. verifyOtp: client sends email + code -> server verifies hash + expiry + attempts
 *               -> re-resolves live entitlements -> issues a verified Echelon session cookie
 *   3. me: returns the email from the current session cookie (or null)
 *   4. logout: clears the session cookie
 *
 * KEY PRINCIPLE: email verification proves identity, not entitlement.
 * Entitlement is always re-resolved from live DB state before issuing an access token.
 */

import { clearIdentityCookies } from "../_core/logout";
import { createHash, randomInt } from "crypto";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { and, desc, eq, gt, inArray, isNull } from "drizzle-orm";
import nodemailer from "nodemailer";
import { publicProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { dashboardOtps, recruitmentAssignments } from "../../drizzle/schema";
import { normalizeEmail, resolveEntitlementsByEmail } from "../_core/access";
import { ENV } from "../_core/env";
import { issueSubscriptionToken } from "../_core/subscriptionToken";
import { hasTrainingRecord } from "./trainingRouter";
import {
  issueVerifiedEmailSessionCookie, verifiedSessionMaxAge,
  readVerifiedEmailFromRequest,
  ECHELON_SESSION_COOKIE,
} from "../_core/emailSession";
import { clearVerifiedEmailSessionCookie } from "../_core/emailSession";
import { clearAssessmentOnlySessionCookie } from "../_core/assessmentOnlySession";
import { issueApplicantCapabilityForOtp } from "../recruitment/service";
import { hasRecoverableTeamBilling } from "../teams/billingIdentity";
import { verifyAndConsumeOtp } from "../auth/atomicVerification";

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes

function hashCode(code: string, assignmentId?: string): string {
  return createHash("sha256").update(assignmentId ? `recruitment:${assignmentId}:${code}` : code).digest("hex");
}

function createTransporter() {
  return nodemailer.createTransport({
    host: ENV.smtpHost,
    port: Number(ENV.smtpPort ?? 587),
    secure: Number(ENV.smtpPort ?? 587) === 465,
    auth: { user: ENV.smtpUser, pass: ENV.smtpPass },
  });
}

function definitelyNotAccepted(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const { code, responseCode } = error as { code?: string; responseCode?: number };
  // Envelope/authentication failures precede acceptance. A timeout or lost
  // connection alone does not prove the server rejected the message.
  return code === "EENVELOPE" || code === "EAUTH" || code === "EDNS" ||
    (typeof responseCode === "number" && responseCode >= 400 && responseCode < 600);
}

async function sendOtpEmail(email: string, code: string, locale: "en" | "fr" = "en"): Promise<void> {
  const fr = locale === "fr";
  const L = (english: string, french: string) => fr ? french : english;
  const transporter = createTransporter();
  await transporter.sendMail({
    from: `"Echelon Institute" <${ENV.smtpUser}>`,
    to: email,
    subject: fr ? `Votre code de vérification Echelon : ${code}` : `Your Echelon verification code: ${code}`,
    html: renderEchelonEmail({
      headingHtml: L(`Your Echelon verification code`, `Votre code de vérification Echelon`),
      beforeHeadingHtml: `
<div style="margin-bottom:8px;background-color:#0F172A;color:#FFFFFF;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">🔐</div>
`,
      bodyHtml: `
<p style="margin:0 0 24px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
          ${L("Enter this code to continue to your Echelon study tools. It expires in 10 minutes.", "Entrez ce code pour accéder à vos outils d'étude Echelon. Il expire dans 10 minutes.")}
        </p>
<div style="padding:20px 24px;margin-bottom:24px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
<span style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-family:'Courier New',Courier,monospace;font-size:32px;line-height:40px;letter-spacing:1px;font-weight:700;white-space:nowrap;">${code}</span>
</div>
`,
      footerHtml: `<p style="margin:0;background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${L("If you didn't request this, you can safely ignore this email.", "Si vous n'avez pas fait cette demande, vous pouvez ignorer ce courriel.")}</p>
`,
      titleHtml: `Echelon Institute`,
      lang: fr ? "fr-CA" : "en-CA",
    }),
    text: fr ? `Votre code de vérification Echelon est : ${code}\n\nCe code expire dans 10 minutes.` : `Your Echelon verification code is: ${code}\n\nThis code expires in 10 minutes.`,
  });
}

export const dashboardAuthRouter = router({
  /**
   * sendOtp — generates and emails a 6-digit verification code to the given address.
   *
   * Uses the shared entitlement resolver to check access — this ensures:
   * - Refunded/disputed purchases do NOT trigger an OTP send.
   * - Expired/cancelled subscriptions do NOT trigger an OTP send.
   * - Existing billing owners can verify identity after a team lapses, without course access.
   *
   * Acknowledges requests without confirming eligibility or delivery. Only a
   * missing service configuration is reported, identically for every address.
   */
  sendOtp: publicProcedure
    .input(z.object({ email: z.string().email(), assignmentId: z.string().uuid().optional(), locale: z.enum(["en", "fr"]).optional() }))
    .mutation(async ({ input }) => {
      if (!ENV.smtpHost || !ENV.smtpUser || !ENV.smtpPass) {
        throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "Email sign-in is temporarily unavailable. Please try again later." });
      }
      const email = normalizeEmail(input.email);

      // Re-resolve live entitlements — do not trust stale purchase/subscription queries
      const entitlements = await resolveEntitlementsByEmail(email);

      // A signed training record remains available to its learner after paid
      // course access ends; identity verification alone restores that record.
      const canRestoreRecords = await hasTrainingRecord(email);
      const db = await getDb();
      const [applicantInvitation] = db
        ? await db.select({ id: recruitmentAssignments.id }).from(recruitmentAssignments).where(and(
          eq(recruitmentAssignments.candidateEmail, email),
          eq(recruitmentAssignments.accessKind, "applicant"),
          inArray(recruitmentAssignments.status, ["invited", "active"]),
          gt(recruitmentAssignments.expiresAtMs, Date.now()),
          input.assignmentId ? eq(recruitmentAssignments.id, input.assignmentId) : undefined,
        )).orderBy(desc(recruitmentAssignments.createdAtMs), desc(recruitmentAssignments.id)).limit(1)
        : [];
      if (!entitlements.hasAnyAccess && !entitlements.isManager && !canRestoreRecords && !applicantInvitation && !(await hasRecoverableTeamBilling(email))) {
        // Return success anyway to avoid email enumeration — just don't send
        return { sent: true };
      }

      if (!db) return { sent: true };

      // Generate 6-digit code
      const code = String(randomInt(100000, 999999));
      const codeHash = hashCode(code, input.assignmentId);
      const expiresAt = new Date(Date.now() + OTP_TTL_MS);

      // Invalidate any previous unused OTPs for this email
      await db
        .delete(dashboardOtps)
        .where(eq(dashboardOtps.email, email));

      const [issuance] = await db.insert(dashboardOtps).values({
        email,
        codeHash,
        expiresAt,
        attempts: 0,
      }).$returningId();

      try {
        await sendOtpEmail(email, code, input.locale);
      } catch (err) {
        if (definitelyNotAccepted(err)) {
          // Leave a consumed marker, not a deletion: verification must never
          // fall back to an older row or invalidate a concurrent replacement.
          try {
            await db.update(dashboardOtps).set({ usedAt: new Date() })
              .where(and(eq(dashboardOtps.id, issuance.id), isNull(dashboardOtps.usedAt)));
          } catch {
            console.error("[dashboardAuth.sendOtp] Could not retire rejected issuance");
          }
        }
        console.error("[dashboardAuth.sendOtp] SMTP acceptance not confirmed");
      }

      return { sent: true };
    }),

  /**
   * verifyOtp — checks the code and issues a verified Echelon session cookie on success.
   *
   * After verifying the OTP code, re-resolves live entitlements before issuing
   * the access token. This ensures:
   * - A refunded customer who still has a valid OTP code cannot regain access.
   * - A cancelled subscriber who still has a valid OTP code cannot regain access.
   * - Only currently active purchases/subscriptions grant course access.
   * - Managers get a session even without course entitlements.
   */
  verifyOtp: publicProcedure
    .input(z.object({ email: z.string().email(), code: z.string().length(6), assignmentId: z.string().uuid().optional() }))
    .mutation(async ({ input, ctx }) => {
      const email = normalizeEmail(input.email);
      // Preserve the current verified identity/capability until the OTP claim
      // commits; an anonymous next request could accept a stale learner token.
      const db = await getDb();
      if (!db) throw new Error("Database unavailable");

      const verification = await verifyAndConsumeOtp(db, dashboardOtps, email, hashCode(input.code, input.assignmentId));
      if (!verification.valid) {
        if (verification.reason === "too_many_attempts") {
          throw new Error("Too many incorrect attempts. Please request a new code.");
        }
        if (verification.reason === "wrong_code") {
          const remaining = verification.attemptsRemaining;
          throw new Error(`Incorrect code. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`);
        }
        throw new Error("Code expired or not found. Please request a new code.");
      }

      try {
        // Re-resolve live entitlements — do not use stale purchase/subscription queries.
        // This is the authoritative access check: a refunded or cancelled customer
        // who still has a valid OTP code will not receive course access here.
        const entitlements = await resolveEntitlementsByEmail(email);
        const isManager = entitlements.isManager || await hasRecoverableTeamBilling(email);
        const applicantOnly = !entitlements.hasAnyAccess && !isManager && !(await hasTrainingRecord(email));
        // Verified OTP is an intentional account switch. Clear the prior OAuth
        // session before replacing it, so the next context cannot silently
        // discard this applicant's capability in favor of the previous user.
        // A genuinely later independent login still wins normal context priority.
        clearIdentityCookies(ctx.req, ctx.res);
        if (applicantOnly) {
          try {
            // Signing/clearing happens inside the issuer's transaction. Do not
            // emit its cookie headers until the transaction commits, including
            // when a failure follows successful signing.
            const cookieWrites: Array<() => void> = [];
            const stagedResponse = {
              cookie: (...args: Parameters<typeof ctx.res.cookie>) => {
                cookieWrites.push(() => ctx.res.cookie(...args));
                return stagedResponse;
              },
              clearCookie: (...args: Parameters<typeof ctx.res.clearCookie>) => {
                cookieWrites.push(() => ctx.res.clearCookie(...args));
                return stagedResponse;
              },
            } as typeof ctx.res;
            // Use only the consumed OTP's verified email, never an older identity.
            await issueApplicantCapabilityForOtp({
              req: ctx.req, res: stagedResponse, user: null, studentEmail: email, assessmentOnlySession: null,
            }, input.assignmentId);
            for (const writeCookie of cookieWrites) writeCookie();
          } catch (error) {
            // Consumed OTP failures still clear the old applicant state without
            // leaking the uncommitted replacement capability in response headers.
            clearVerifiedEmailSessionCookie(ctx.res);
            clearAssessmentOnlySessionCookie(ctx.res);
            throw new Error("This invitation is no longer available.", { cause: error });
          }
        } else {
          clearAssessmentOnlySessionCookie(ctx.res);
          await issueVerifiedEmailSessionCookie(ctx.res, email, verifiedSessionMaxAge({ isManager }));
        }

        // Only issue an access token if there are actual course entitlements
        const unlockedExamTypes = applicantOnly ? [] : entitlements.unlockedExamTypes;
        const accessToken = unlockedExamTypes.length > 0
          ? await issueSubscriptionToken({ email, examTypes: unlockedExamTypes })
          : null;

        if (!applicantOnly) await recordLearnerSignIn(ctx.req, { email }, "dashboard_otp");
        return {
          success: true,
          sessionKind: applicantOnly ? "assessment-only" as const : "verified-email" as const,
          email,
          accessToken,
          unlockedExamTypes,
          purchasedProductKeys: applicantOnly ? [] : entitlements.purchasedProductKeys,
        };
      } catch (error) {
        clearVerifiedEmailSessionCookie(ctx.res);
        clearAssessmentOnlySessionCookie(ctx.res);
        throw error;
      }
    }),

  /**
   * me — returns the authenticated email from the Echelon session cookie, or null.
   */
  me: publicProcedure.query(async ({ ctx }) => {
    try {
      const email = await readVerifiedEmailFromRequest(ctx.req);
      return { email };
    } catch {
      return { email: null };
    }
  }),

  /**
   * logout — clears the Echelon verified email session cookie.
   */
  logout: publicProcedure.mutation(async ({ ctx }) => {
    clearIdentityCookies(ctx.req, ctx.res);
    return { success: true };
  }),
});

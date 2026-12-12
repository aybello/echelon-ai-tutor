import { hostnameFromAuthority, regionalRobots } from "../../shared/sitePolicy";
import { registerManagedJobs, requireManagedJob } from "../jobs/managedJobs";
import {
  runPurchaseEmailDelivery,
} from "../purchaseEmailOutbox";
import "dotenv/config";
import express from "express";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { scheduledSecretMatches, allowsUnauthenticatedScheduledRequest } from "./scheduledAuth";
import { createServer } from "http";
import net from "net";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { registerStorageProxy } from "./storageProxy";
import { sdk, type AuthenticatedUser } from "./sdk";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { createViteRenderer, registerViteFallback, serveStatic } from "./vite";
import { registerBlogSsrRoutes, buildDynamicSitemap } from "../blogSsr";
import { registerPageSsrRoutes } from "../pageSsr";
import { registerStripeWebhook } from "../stripe/webhook";
import { trpcRateLimitDispatcher } from "../trpcRateLimit";
import { fetchAndIngest } from "../scripts/fetchJobs.mjs";
import { ensureJobBoardHeartbeat } from "../jobBoardSchedule";
import { publicReleaseHealth, RELEASE_CAPABILITIES, RELEASE_ID } from "../release";
import { ensureDurableBlogHeartbeat } from "../blogSchedule";
import { registerBlogAutomationRoutes } from "../blogScheduler";
import { connectWithRetry, startDbKeepAlive, getDb } from "../db";
import { ENV } from "./env";
import { cutoverStatusChallenge, databaseCutoverWriteFreeze, databaseWritesFrozen } from "./databaseCutover";
import { frameAncestorsForEnvironment } from "../previewSecurity";
import { analyticsCspOrigin, GOOGLE_ADS_SCRIPT_ORIGINS, GOOGLE_ADS_CONNECT_ORIGINS, GOOGLE_ADS_FRAME_ORIGINS } from "../analyticsCsp";
import { assertIndividualPaymentSchemaReady } from "../stripe/paymentSchemaReadiness";
import { interactiveContentNoStore } from "./interactiveContentCache";

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  const app = express();
  const server = createServer(app);
  const analyticsOrigins = analyticsCspOrigin(process.env.VITE_ANALYTICS_ENDPOINT);

  // Trust the first proxy (Cloudflare / load balancer) so req.ip reflects the real client IP
  app.set("trust proxy", 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'", "https://js.stripe.com", ...analyticsOrigins, ...GOOGLE_ADS_SCRIPT_ORIGINS],
          styleSrc: [
            "'self'",
            "'unsafe-inline'",
            "https://fonts.googleapis.com",
          ],
          fontSrc: ["'self'", "data:", "https://fonts.gstatic.com"],
          imgSrc: ["'self'", "data:", "blob:", "https:"],
          // Native videos and caption tracks follow the managed-storage redirect.
          mediaSrc: ["'self'", "https://d36hbw14aib5lz.cloudfront.net"],
          connectSrc: [
            "'self'",
            "https://api.stripe.com",
            "https://*.oaiusercontent.com",
            ...analyticsOrigins,
            ...GOOGLE_ADS_CONNECT_ORIGINS,
          ],
          frameSrc: ["https://js.stripe.com", "https://hooks.stripe.com", ...GOOGLE_ADS_FRAME_ORIGINS],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'", "https://checkout.stripe.com"],
          frameAncestors: frameAncestorsForEnvironment(process.env.NODE_ENV),
          upgradeInsecureRequests:
            process.env.NODE_ENV === "production" ? [] : null,
        },
      },
    })
  );

  // Protect the complete tRPC response, including early parser and gate errors.
  app.use("/api/trpc", interactiveContentNoStore);

  // A final external-database clone must have a stable source snapshot. When
  // DATABASE_CUTOVER_MODE=freeze is set, this rejects every non-read request
  // before Stripe, OAuth, tRPC, scheduled jobs, or bespoke route handlers can
  // create a source-side write.
  app.use(databaseCutoverWriteFreeze());

  // Register Stripe webhook BEFORE express.json() so raw body is preserved for signature verification
  registerStripeWebhook(app);

  // Cookie parser — required for req.cookies to be populated (used by email OTP session)
  app.use(cookieParser());

  // Body parser — uploads go to S3 via presigned URLs, so 1 MB is sufficient here.
  // Raise the limit on a specific route only if genuinely needed.
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ limit: "1mb", extended: true }));

  // OAuth callback under /api/oauth/callback
  registerOAuthRoutes(app);

  // Course media lives in managed storage, never in the public build directory.
  registerStorageProxy(app);

  // Rate limiting
  // Route dotted and batched tRPC procedure names through the intended
  // cost/spam/auth limiter before the general API policy.
  app.use("/api/trpc", trpcRateLimitDispatcher);

  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );

  // ── Health endpoint ────────────────────────────────────────────────────────
  // Public surface includes a non-secret release marker so a merge, migration,
  // scheduled script and serving application cannot be mistaken for one another.
  // Internal details (db, stripe, email, ai checks) are only returned when the
  // caller provides the correct X-Health-Secret header matching ENV.cronSecret.
  app.get("/api/health", async (req, res) => {
    const internalSecret = ENV.cronSecret;
    const callerSecret = req.headers["x-health-secret"];
    const isInternal = internalSecret && callerSecret === internalSecret;

    if (!isInternal) {
      res.set("Cache-Control", "no-store");
      return res.status(200).json(publicReleaseHealth());
    }

    let overallOk = true;
    const checks: Record<string, boolean | string> = {};

    // DB check
    try {
      const db = await getDb();
      checks.db = !!db;
      if (!db) overallOk = false;
      if (db) {
        try {
          await assertIndividualPaymentSchemaReady(db);
          checks.individualPaymentSchema = true;
        } catch {
          // Keep schema details private. A protected health caller can see the
          // failed check; checkout itself will also refuse before Stripe.
          checks.individualPaymentSchema = false;
          overallOk = false;
        }
      } else {
        checks.individualPaymentSchema = false;
      }
    } catch {
      checks.db = false;
      checks.individualPaymentSchema = false;
      overallOk = false;
    }

    // Stripe check
    const stripeKey = process.env.STRIPE_SECRET_KEY ?? "";
    checks.stripe = !!(stripeKey && stripeKey.startsWith("sk_"));
    if (!checks.stripe) overallOk = false;

    // Email provider check
    checks.email = !!(ENV.smtpHost && ENV.smtpUser);
    if (!checks.email) overallOk = false;

    // Cron secret check (warn only — not a hard failure)
    checks.cronSecret = !!ENV.cronSecret;

    // AI provider check
    checks.ai = !!(ENV.forgeApiKey && ENV.forgeApiUrl);
    if (!checks.ai) overallOk = false;

    const status = overallOk ? "ok" : "degraded";
    const httpStatus = overallOk ? 200 : 503;

    if (isInternal) {
      // Full details for internal callers (daily-health-check.mjs, monitoring)
      return res
        .status(httpStatus)
        .json({
          status,
          release: RELEASE_ID,
          capabilities: RELEASE_CAPABILITIES,
          checks,
          ts: new Date().toISOString(),
        });
    }

    return res
      .status(httpStatus)
      .json({
        status,
        release: RELEASE_ID,
        capabilities: RELEASE_CAPABILITIES,
        ts: new Date().toISOString(),
      });
  });

  // The guarded external clone checks this status twice before it writes to a
  // business-owned target. It is intentionally read-only and exposes only the
  // current write-fence state, never secrets or database details.
  app.get("/api/cutover/status", (req, res) => {
    const challenge = cutoverStatusChallenge(req.query.challenge);
    const writesFrozen = databaseWritesFrozen();
    res.set("Cache-Control", "no-store");
    return res.status(200).json({
      writesFrozen,
      mode: writesFrozen ? "freeze" : "normal",
      challenge,
    });
  });

  // ── FIX 4: One-click unsubscribe endpoint for reminder emails ────────────────
  // Accessible without authentication — the token IS the credential.
  app.get("/api/unsubscribe-reminder", async (req, res) => {
    const token =
      typeof req.query.token === "string" ? req.query.token.trim() : "";
    if (!token) {
      return res
        .status(400)
        .send("<html><body><h2>Invalid unsubscribe link.</h2></body></html>");
    }
    try {
      const db = await getDb();
      if (!db)
        return res
          .status(503)
          .send(
            "<html><body><h2>Service temporarily unavailable. Please try again later.</h2></body></html>"
          );
      const { organizationMembers } = await import("../../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      const rows = await db
        .select()
        .from(organizationMembers)
        .where(eq(organizationMembers.unsubscribeToken, token))
        .limit(1);
      if (rows.length === 0) {
        return res
          .status(404)
          .send(
            "<html><body><h2>Unsubscribe link not found or already used.</h2></body></html>"
          );
      }
      await db
        .update(organizationMembers)
        .set({ reminderOptOut: true })
        .where(eq(organizationMembers.unsubscribeToken, token));
      return res.send(
        `<html><head><meta charset='utf-8'><title>Unsubscribed</title><style>body{font-family:Arial,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#F1F5F9;}div{background:#fff;border-radius:12px;padding:40px;max-width:480px;text-align:center;box-shadow:0 2px 16px rgba(0,0,0,0.08);}h2{color:#15803D;margin:0 0 12px;}p{color:#475569;font-size:14px;line-height:1.6;}</style></head><body><div><div style='font-size:40px;margin-bottom:16px'>✅</div><h2>You've been unsubscribed</h2><p>You will no longer receive reminder emails from Echelon Institute for Teams. Your access to the platform is not affected.</p><p style='margin-top:20px;font-size:12px;color:#94A3B8;'>If this was a mistake, contact <a href='mailto:abello@echeloninstitute.ca' style='color:#1D4ED8;'>abello@echeloninstitute.ca</a></p></div></body></html>`
      );
    } catch (err) {
      console.error("[unsubscribe-reminder] Error:", err);
      return res
        .status(500)
        .send(
          "<html><body><h2>An error occurred. Please try again later.</h2></body></html>"
        );
    }
  });

  // ── One-click unsubscribe for captured-lead follow-up emails ────────────────
  // Same pattern as /api/unsubscribe-reminder: the random token IS the
  // credential, no login required, and the opt-out is permanent. The POST route
  // serves RFC 8058 one-click unsubscribes sent by mail clients.
  const handleLeadUnsubscribe = async (
    req: express.Request,
    res: express.Response
  ) => {
    const token =
      typeof req.query.token === "string" ? req.query.token.trim() : "";
    if (!token) {
      return res
        .status(400)
        .send("<html><body><h2>Invalid unsubscribe link.</h2></body></html>");
    }
    try {
      const db = await getDb();
      if (!db)
        return res
          .status(503)
          .send(
            "<html><body><h2>Service temporarily unavailable. Please try again later.</h2></body></html>"
          );
      const { trialEmails } = await import("../../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      const rows = await db
        .select()
        .from(trialEmails)
        .where(eq(trialEmails.unsubscribeToken, token))
        .limit(1);
      if (rows.length === 0) {
        return res
          .status(404)
          .send(
            "<html><body><h2>Unsubscribe link not found or already used.</h2></body></html>"
          );
      }
      await db
        .update(trialEmails)
        .set({ optOut: true })
        .where(eq(trialEmails.unsubscribeToken, token));
      return res.send(
        `<html><head><meta charset='utf-8'><title>Unsubscribed</title><style>body{font-family:Arial,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#F1F5F9;}div{background:#fff;border-radius:12px;padding:40px;max-width:480px;text-align:center;box-shadow:0 2px 16px rgba(0,0,0,0.08);}h2{color:#15803D;margin:0 0 12px;}p{color:#475569;font-size:14px;line-height:1.6;}</style></head><body><div><div style='font-size:40px;margin-bottom:16px'>✅</div><h2>You've been unsubscribed</h2><p>You will no longer receive study follow-up emails from Echelon Institute. Your free practice access is not affected.</p><p style='margin-top:20px;font-size:12px;color:#94A3B8;'>If this was a mistake, contact <a href='mailto:abello@echeloninstitute.ca' style='color:#1D4ED8;'>abello@echeloninstitute.ca</a></p></div></body></html>`
      );
    } catch (err) {
      console.error("[unsubscribe-lead] Error:", err);
      return res
        .status(500)
        .send(
          "<html><body><h2>An error occurred. Please try again later.</h2></body></html>"
        );
    }
  };
  app.get("/api/unsubscribe-lead", handleLeadUnsubscribe);
  app.post("/api/unsubscribe-lead", handleLeadUnsubscribe);

  // ── Abandoned cart unsubscribe (one click) ─────────────────────────────────
  // Every recovery email carries this link and a List-Unsubscribe header. It
  // must work without a login and without a confirmation step.
  const handleCartUnsubscribe: express.RequestHandler = async (req, res) => {
    const token = String(req.query.token ?? "").trim();
    if (!token) {
      return res
        .status(400)
        .send("<html><body><h2>Missing unsubscribe token.</h2></body></html>");
    }
    try {
      const db = await getDb();
      if (!db)
        return res
          .status(503)
          .send(
            "<html><body><h2>Service temporarily unavailable. Please try again later.</h2></body></html>"
          );
      const { abandonedCheckouts } = await import("../../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      const rows = await db
        .select()
        .from(abandonedCheckouts)
        .where(eq(abandonedCheckouts.unsubscribeToken, token))
        .limit(1);
      if (rows.length === 0) {
        return res
          .status(404)
          .send(
            "<html><body><h2>Unsubscribe link not found or already used.</h2></body></html>"
          );
      }
      // Opt the person out everywhere this email appears, not just this cart.
      await db
        .update(abandonedCheckouts)
        .set({ optOut: true })
        .where(eq(abandonedCheckouts.email, rows[0].email));
      return res.send(
        `<html><head><meta charset='utf-8'><title>Unsubscribed</title><style>body{font-family:Arial,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#F1F5F9;}div{background:#fff;border-radius:12px;padding:40px;max-width:480px;text-align:center;box-shadow:0 2px 16px rgba(0,0,0,0.08);}h2{color:#15803D;margin:0 0 12px;}p{color:#475569;font-size:14px;line-height:1.6;}</style></head><body><div><div style='font-size:40px;margin-bottom:16px'>✅</div><h2>You've been unsubscribed</h2><p>You will no longer receive checkout reminder emails from Echelon Institute. Your free practice access is not affected and you can still buy any course at any time.</p><p style='margin-top:20px;font-size:12px;color:#94A3B8;'>If this was a mistake, contact <a href='mailto:abello@echeloninstitute.ca' style='color:#1D4ED8;'>abello@echeloninstitute.ca</a></p></div></body></html>`
      );
    } catch (err) {
      console.error("[unsubscribe-cart] Error:", err);
      return res
        .status(500)
        .send(
          "<html><body><h2>An error occurred. Please try again later.</h2></body></html>"
        );
    }
  };
  app.get("/api/unsubscribe-cart", handleCartUnsubscribe);
  app.post("/api/unsubscribe-cart", handleCartUnsubscribe);

  // ── CRON_SECRET middleware — protects all /api/scheduled/* endpoints ────────
  // Ticket 10: Authenticate scheduled requests via x-cron-secret header OR
  // platform Heartbeat SDK auth (cron_ session cookie). Both paths set
  // res.locals.cronUser when successful.
  app.use("/api/scheduled", async (req, res, next) => {
    // Path 1: x-cron-secret header matches ENV.cronSecret (legacy/manual triggers)
    if (scheduledSecretMatches(ENV.cronSecret, req.headers["x-cron-secret"])) {
      res.locals.scheduledAuthenticated = true;
      return next();
    }
    // Path 2: Platform Heartbeat SDK auth (cron_ session cookie with taskUid)
    try {
      const cronUser = await sdk.authenticateRequest(req);
      if (cronUser.isCron && cronUser.taskUid) {
        res.locals.cronUser = cronUser;
        return next();
      }
    } catch {
      // Fall through to rejection
    }
    // Path 3: No CRON_SECRET set and no SDK auth — local development only.
    // See allowsUnauthenticatedScheduledRequest: every environment other than
    // "development" fails closed, including an unset or misspelled NODE_ENV.
    if (allowsUnauthenticatedScheduledRequest(ENV.cronSecret, process.env.NODE_ENV)) {
      return next();
    }
    if (!ENV.cronSecret) {
      console.error(
        "[scheduled] CRON_SECRET is not configured — rejecting scheduled request. " +
        "Set CRON_SECRET so background jobs can authenticate."
      );
    }
    return res.status(401).json({ error: "Unauthorized scheduled request" });
  });

  registerManagedJobs(app);

  // ── Managed-job rejection diagnostics ───────────────────────────────────────
  // The platform edge only admits cron-cookie requests to /api/scheduled/*, so
  // operators cannot probe those routes directly during an incident. This
  // read-only endpoint lives outside that path and requires the same shared
  // secret. It reports which gate precondition rejected recent scheduled runs;
  // it never returns secret values or task UIDs.
  app.get("/api/ops/managed-job-rejections", async (req, res) => {
    if (
      !scheduledSecretMatches(ENV.cronSecret, req.headers["x-cron-secret"])
    ) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    const { getManagedJobRejections } = await import("../jobs/managedJobs");
    return res.json({
      ok: true,
      envReady:
        process.env.DEPLOYMENT_ENV === "production" &&
        process.env.MANAGED_JOBS_ENABLED === "true" &&
        Boolean(process.env.MANAGED_JOBS_ORIGIN) &&
        Boolean(process.env.MANAGED_JOB_TASK_UIDS),
      rejections: getManagedJobRejections(),
      ts: new Date().toISOString(),
    });
  });

  // ── Platform-managed DB keep-alive endpoint ────────────────────────────────
  // This endpoint is called every 5 minutes by a Manus Heartbeat cron (set up
  // via manus-heartbeat CLI). Uses forceReconnect() which bypasses the cooldown
  // so it always attempts a real connection — fixing the 6-hour gap bug where
  // the cooldown blocked reconnection even after TiDB was ready.
  app.post("/api/scheduled/db-keepalive", async (req, res) => {
    try {
      const { forceReconnect } = await import("../db");
      const ok = await forceReconnect();
      return res.json({
        ok,
        action: ok ? "ping" : "reconnect_failed",
        ts: new Date().toISOString(),
      });
    } catch (err) {
      console.error("[keepalive] forceReconnect failed:", err);
      return res
        .status(500)
        .json({ error: String(err), ts: new Date().toISOString() });
    }
  });

  // ── AI Tutor health probe ─────────────────────────────────────────────────
  // The tutor once failed silently in production and the first signal was a
  // customer review. This runs the same provider path a learner uses and
  // alerts the owner when the tutor cannot answer, or when it is only alive
  // because the fallback provider is carrying it.
  app.post("/api/scheduled/tutor-health", async (_req, res) => {
    try {
      const { checkTutorHealth } = await import("../jobs/tutorHealth");
      const result = await checkTutorHealth();

      if (!result.ok) {
        console.error("[tutor-health] AI Tutor is not answering:", result.error);
        try {
          const { notifyOwner } = await import("./notification");
          await notifyOwner({
            title: "AI Tutor is down",
            content:
              "The AI Tutor could not answer a health probe, so learners cannot get explanations right now. " +
              `Reason: ${result.error ?? "unknown"}. Check the AI provider account and credit balance.`,
          });
        } catch (notifyError) {
          console.error("[tutor-health] owner alert failed", notifyError);
        }
        return res.status(503).json({
          ok: false,
          usedFallback: result.usedFallback,
          latencyMs: result.latencyMs,
          ts: new Date().toISOString(),
        });
      }

      if (result.usedFallback) {
        console.warn("[tutor-health] primary provider unavailable, fallback is serving learners");
        try {
          const { notifyOwner } = await import("./notification");
          await notifyOwner({
            title: "AI Tutor is running on its backup provider",
            content:
              "Learners can still use the AI Tutor, but the primary provider is unavailable and the backup provider is handling every request. " +
              "Restore the primary provider so the backup stays a safety net rather than the main path.",
          });
        } catch (notifyError) {
          console.error("[tutor-health] owner alert failed", notifyError);
        }
      }

      return res.json({
        ok: true,
        usedFallback: result.usedFallback,
        latencyMs: result.latencyMs,
        ts: new Date().toISOString(),
      });
    } catch (err) {
      console.error("[tutor-health] probe failed", err);
      return res
        .status(500)
        .json({ ok: false, ts: new Date().toISOString() });
    }
  });

  // ── Abandoned team order recovery (daily) ─────────────────────────────────
  // A manager who configured licences and opened Stripe has already decided to
  // buy. Live data showed nine team orders created and only two paid, with
  // every unpaid one belonging to a named manager at a real water utility and
  // nobody following up. These are the highest-value leads the business has.
  app.post("/api/scheduled/recover-team-orders", async (_req, res) => {
    try {
      const { recoverAbandonedTeamOrders } = await import("../jobs/abandonedTeamOrders");
      const result = await recoverAbandonedTeamOrders();

      if (result.contacted > 0) {
        console.log(
          `[team-recovery] contacted ${result.contacted} of ${result.considered} abandoned team orders`,
        );
        try {
          const { notifyOwner } = await import("./notification");
          await notifyOwner({
            title: "Abandoned team orders followed up",
            content:
              `${result.contacted} manager${result.contacted === 1 ? "" : "s"} who configured licences but did not pay ` +
              "have been offered a purchase order or invoice. Replies come to your inbox directly.",
          });
        } catch (notifyError) {
          console.error("[team-recovery] owner alert failed", notifyError);
        }
      }

      return res.json({ ok: true, ...result, ts: new Date().toISOString() });
    } catch (err) {
      console.error("[team-recovery] run failed", err);
      return res.status(500).json({ ok: false, ts: new Date().toISOString() });
    }
  });

  // ── Captured-lead follow-ups (daily) ───────────────────────────────────────
  // Leads captured at the quiz gate get exactly two bounded follow-ups: a
  // study nudge at day 3 and a final offer at day 10. Buyers, opt-outs and
  // synthetic addresses are suppressed; the sequence then goes permanently
  // silent so a non-buyer is never drip-marketed.
  app.post("/api/scheduled/lead-follow-ups", async (_req, res) => {
    try {
      const { runLeadFollowUps } = await import("../jobs/leadFollowUps");
      const result = await runLeadFollowUps();

      if (result.sent > 0) {
        console.log(
          `[lead-follow-up] sent ${result.sent} of ${result.considered} due follow-ups ` +
            `(purchased ${result.suppressedPurchased}, opted out ${result.suppressedOptOut}, failed ${result.failed})`,
        );
      }

      return res.json({ ok: true, ...result, ts: new Date().toISOString() });
    } catch (err) {
      console.error("[lead-follow-up] run failed", err);
      return res.status(500).json({ ok: false, ts: new Date().toISOString() });
    }
  });

  // ── Abandoned checkout recovery (every 6 hours) ───────────────────────────
  // A learner who reached the Stripe payment page already chose a course and
  // saw the price. Live data showed six individual checkouts started in two
  // weeks and only two paid, with every abandoner anonymous because the email
  // is typed on Stripe's page. Stripe now returns that email and a link that
  // reopens the same cart, so each abandoned cart gets exactly one reminder.
  app.post("/api/scheduled/recover-abandoned-checkouts", async (_req, res) => {
    try {
      const { runAbandonedCheckoutRecovery } = await import(
        "../jobs/abandonedCheckoutRecovery"
      );
      const result = await runAbandonedCheckoutRecovery();

      if (result.sent > 0) {
        console.log(
          `[abandoned-checkout] sent ${result.sent} of ${result.considered} due reminders ` +
            `(purchased ${result.suppressedPurchased}, synthetic ${result.suppressedSynthetic}, failed ${result.failed})`,
        );
      }

      return res.json({ ok: true, ...result, ts: new Date().toISOString() });
    } catch (err) {
      console.error("[abandoned-checkout] run failed", err);
      return res.status(500).json({ ok: false, ts: new Date().toISOString() });
    }
  });

  // ── Job board refresh endpoint (Heartbeat cron, every 6 hours) ─────────────
  app.post("/api/scheduled/fetch-jobs", async (req, res) => {
    try {
      const cronUser = res.locals.cronUser as AuthenticatedUser | undefined;
      const taskUid =
        cronUser?.taskUid ??
        (req.headers["x-manus-cron-task-uid"] as string | undefined);
      const result = await fetchAndIngest();
      console.log(
        `[fetch-jobs] ${result.newCount} inserted, ${result.seenCount} refreshed, ` +
          `${result.failedUpsertCount} upserts failed, ${result.expiredCount} expired; ` +
          `${result.successfulSources} sources succeeded, ${result.failedSources} failed; ` +
          `${result.productiveTiers} tiers and ${result.provinceCount} provinces covered | ` +
          `taskUid=${taskUid ?? "manual"}`
      );

      // A total upstream or database-processing failure must be visible to the
      // Heartbeat platform so it can retry and alert instead of recording a
      // false-success run.
      const status = result.ok ? 200 : 503;
      return res
        .status(status)
        .json({ ...result, ts: new Date().toISOString() });
    } catch (err) {
      console.error("[fetch-jobs] error:", err);
      return res
        .status(500)
        .json({ error: String(err), ts: new Date().toISOString() });
    }
  });

  registerBlogAutomationRoutes(app);

  // ── Purchase confirmation delivery (Heartbeat cron, every minute) ────────
  app.post("/api/scheduled/purchase-email-delivery", async (req, res) => {
    if (!requireManagedJob(req, res, "purchase-email-delivery")) return;
    const cronUser = res.locals.cronUser as AuthenticatedUser | undefined;
    const taskUid =
      cronUser?.taskUid ??
      (req.headers["x-manus-cron-task-uid"] as string | undefined);
    try {
      const result = await runPurchaseEmailDelivery();
      console.log(
        `[purchase-email] scheduled delivery sent=${result.sent} | ` +
          `taskUid=${taskUid ?? "manual"}`
      );
      return res.json({ ok: true, ...result, ts: new Date().toISOString() });
    } catch (error) {
      console.error("[purchase-email] scheduled delivery failed", error);
      return res.status(500).json({
        ok: false,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        context: { url: req.originalUrl, taskUid: taskUid ?? "manual" },
        timestamp: new Date().toISOString(),
      });
    }
  });

  // isDev is used by both SSR handlers
  const isDev = process.env.NODE_ENV === "development";

  // Create Vite before the SSR routes so they can transform their HTML, but do
  // not mount Vite's SPA catch-all until the explicit public SSR routes exist.
  // Express dispatches in registration order; mounting it first would prevent
  // crawlers from receiving route-specific metadata and server-rendered copy.
  let viteInstance: Awaited<ReturnType<typeof createViteRenderer>> | undefined;
  if (isDev) {
    viteInstance = await createViteRenderer(server);
  }

  // ── Static page SSR routes — must be AFTER Vite init (needs viteInstance) ────────────────────────────────────────
  // Handles /, /pricing, /about, /jobs, /blog, /wpi, /faq, /privacy, /terms, /refund
  // Each returns per-route title, canonical, H1, and structured data in raw HTML.
  registerPageSsrRoutes(app, isDev, viteInstance);
  // ── Blog SSR routes — must be BEFORE the SPA catch-all ────────────────────────────────────────
  // /blog and /blog/:slug return server-rendered HTML so crawlers see full
  // article content without executing JavaScript.
  registerBlogSsrRoutes(app, isDev);
  // ── Dynamic sitemap — generated from DB at request time ────────────────────────────
  // New posts appear in the sitemap automatically with lastmod dates.
  // Must be registered BEFORE serveStatic (which adds a wildcard catch-all).
  app.get("/sitemap.xml", async (req, res) => {
    try {
      const xml = await buildDynamicSitemap(hostnameFromAuthority(req.headers.host));
      res
        .status(200)
        .set({ "Content-Type": "application/xml; charset=utf-8" })
        .end(xml);
    } catch (err) {
      console.error("[sitemap] error:", err);
      res.status(500).send("Internal server error");
    }
  });

  app.get("/robots.txt", (req, res) => res.type("text/plain").set("Cache-Control", "no-store").send(regionalRobots(hostnameFromAuthority(req.headers.host))));

  // ── Static file serving / SPA catch-all — must be LAST ────────────────────────────
  // In production, serve built assets and then fall through to index.html. In dev,
  // mount Vite only after all public SSR, blog SSR, and sitemap routes are registered.
  if (isDev && viteInstance) {
    registerViteFallback(app, viteInstance);
  } else {
    serveStatic(app);
  }

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, async () => {
    console.log(`Server running on http://localhost:${port}/`);
    // A frozen source needs to serve only the explicit status and health reads.
    // Do not open a database pool, run local background work, or create/refresh
    // external automation until the clone and routing decision are complete.
    if (databaseWritesFrozen()) {
      console.log("[cutover] database and automation startup skipped while writes are frozen");
    } else {
      // Warm up the DB connection on startup so the first user request doesn't
      // hit a cold TiDB Serverless cluster (which can take 5-10s to wake).
      await connectWithRetry();
      startDbKeepAlive();
    }
    if (!databaseWritesFrozen() && ENV.isProduction && ENV.forgeApiUrl && ENV.forgeApiKey) {
      void ensureJobBoardHeartbeat()
        .then(action => console.log(`[fetch-jobs] six-hour Heartbeat ${action}`))
        .catch(error => console.error("[fetch-jobs] could not register Heartbeat", error));
      void ensureDurableBlogHeartbeat()
        .then(action =>
          console.log(`[blog-automation] weekly Heartbeat ${action}`)
        )
        .catch(error =>
          console.error(
            "[blog-automation] could not register weekly Heartbeat",
            error
          )
        );
    }
  });
}

startServer().catch(console.error);

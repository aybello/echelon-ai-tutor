import { isUsTeamOrganization } from "../../shared/usTeamBilling";
import { asPaymentMetadata, checkoutDimensions, checkoutHash, dimensions } from "../marketingDimensions";
import { metaActivityAllowed, metaAdForRequest, metaAdInput } from "../metaAttribution";
import { observePaidCourse } from "../paidCourseActivation";
import type Stripe from "stripe";
import { REFERRAL_CODE_PATTERN, REFERRAL_DISCOUNT_CENTS } from "../../shared/referral";
import { createOfferCheckout, verifiedOfferEmail } from "../stripe/referralCheckout";
import { waterPracticeForCourse } from "../../shared/usWaterPractice";
import { wastewaterStreamForProduct } from "../../shared/wastewaterPaths";
import { hasWastewaterPass } from "../wastewaterCourses/access";
import { quebecBank } from "../../shared/quebecBanks";
import { identityEmail, resolveVerifiedIdentity } from "../_core/accessService";
import { randomInt } from "node:crypto";
import { purchaseReadCurrency } from "../purchaseCurrencySql";
import { checkoutOrigin, marketingRegion, siteForHostname } from "../../shared/sitePolicy";
import { managerEmailForContext, resolveManagedOrganization } from "../teams/resolveManagerOrganization";
import { activeCheckoutForBuyer, checkoutIdentityMatches } from "../stripe/checkoutIdentity";
import { getOperatorReceipt, listOperatorReceipts } from "../stripe/operatorReceipt";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { publicProcedure, protectedProcedure, router } from "../_core/trpc";
import { resolveAccess, resolveAccessByEmail, normalizeEmail, resolveEntitlementsByEmail } from "../_core/access";
import { stripe } from "../stripe/stripe";
import { ALL_PRODUCTS, INDIVIDUAL_PRODUCTS, getAllUnlockedExamTypes, PRODUCT_STUDY_PATHS, productCurrency, productUnitAmountCents } from "../stripe/products";
import {
  getAllSubscriptionExamTypes,
  type SubscriptionTier,
  type SubscriptionProvince,
} from "../stripe/subscriptionProducts";
import {
  getTeamBasePriceCents,
  getTeamTotalPriceCents,
  teamRegionCurrency,
  teamBandsForRegion,
  supportsTeamTerm,
} from "../../shared/teamPricing";
import { CATALOGUE_VERSION } from "../../shared/pricingCatalogue";
import { getOrCreateTeamPrice } from "../stripe/teamGraduatedPrice";
import { getDb } from "../db";
import { purchaseReadColumns, purchases, subscriptions } from "../../drizzle/schema";
import { eq, and, gt, count, isNull } from "drizzle-orm";
import { ENV } from "../_core/env";
import { notifyOwner } from "../_core/notification";
import { resolveAccessForRequest, verifyAccessTokenAndRecheckDb } from "../_core/accessService";
import { usesStateMockAccess } from "../../shared/stateMockAccess";
import { practiceIdentity } from "../practiceQuestionReceipt";
import { resolveCourseKey } from "../../shared/courseRegistry";
import { validateOneTimeCheckout } from "../stripe/validateOneTimeCheckout";
import { individualExamPassCheckoutMetadata } from "../stripe/individualExamPass";
import { individualCheckoutRecoveryOptions } from "../stripe/individualCheckoutRecovery";
import { US_INDIVIDUAL_PRICING } from "../stripe/individualPricing";
import { usPricedProduct } from "../../shared/products";
import { googleAdsPurchaseConversion } from "../stripe/googleAdsPurchase";
import { assertIndividualPaymentSchemaReady } from "../stripe/paymentSchemaReadiness";
import { hashAnalyticsAnonymousId, trackEvent } from "../analytics";
import { savePurchaseExamDate } from "../purchaseExamDate";
import { buildTeamSubscriptionBillingDocumentOptions } from "../stripe/teamBillingDocuments";
import { assertLearnerStateAllowed } from "../_core/assessmentOnlySession";
import { buildPricingHref, funnelProvince, individualCheckoutCancelPath, individualCheckoutState, sharedWpiCheckoutState } from "../../shared/funnelNavigation";
import { hasNovaScotiaProvince, isNovaScotiaCheckoutAllowed } from "../../shared/novaScotiaPreparation";
import { isPublicUSCheckoutContext } from "../../shared/usStudyContext";
import { createHiringCheckout } from "../hiring/service";
import {
  getCommercialAvailability,
  ORGANIZATION_COMMERCE_ENABLED,
  ORGANIZATION_COMMERCE_HOLD_MESSAGE,
  US_TEAM_COMMERCE_ENABLED,
  US_TEAM_SIX_MONTH_ENABLED,
  US_TEAM_TAX_POLICY,
  canSellUsTeamTier,
  US_TEAM_COMMERCE_HOLD_MESSAGE,
} from "../commercialAvailability";

function requestCheckoutOrigin(req: { hostname?: string; headers: { host?: string; origin?: string } }): string {
  // Use raw Host for authority, not Express hostname (which can prefer forwarded-host).
  const authority = req.headers.host;
  let hostname = authority?.toLowerCase().replace(/:443$/, "");
  if (!ENV.isProduction && authority) {
    try { hostname = new URL(`http://${authority}`).hostname; } catch { /* Rejected below. */ }
  }
  const base = checkoutOrigin(hostname, authority, req.headers.origin, ENV.isProduction ? undefined : ENV.appBaseUrl, ENV.isProduction ? ENV.appBaseUrl : undefined);
  if (!base) throw new TRPCError({ code: "BAD_REQUEST", message: "Unsupported request origin." });
  return base;
}
function assertUSNotEmployerCheckout(req: { headers: { host?: string; origin?: string } }) {
  const origin = requestCheckoutOrigin(req);
  if (new URL(origin).hostname.endsWith("echelonpass.com")) {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Check available US plans at echelonpass.com/us/teams or contact abello@echeloninstitute.ca." });
  }
  return origin;
}

export const stripeRouter = router({
  // Both handlers require a verified checkout identity (email code or OAuth).
  operatorReceipts: publicProcedure.query(({ ctx }) => {
    ctx.res.setHeader?.("Cache-Control", "private, no-store");
    return listOperatorReceipts(ctx);
  }),
  operatorReceipt: publicProcedure
    .input(z.object({ purchaseId: z.number().int().positive() }).strict())
    .mutation(({ ctx, input }) => {
      ctx.res.setHeader?.("Cache-Control", "private, no-store");
      return getOperatorReceipt(ctx, input.purchaseId);
    }),
  createHiringCheckout: publicProcedure
    .input(z.object({ orgId: z.number().int().positive() }).strict())
    .mutation(async ({ ctx, input }) => { assertUSNotEmployerCheckout(ctx.req); return createHiringCheckout(ctx, input.orgId); }),
  /** Preserve the Canadian API and expose only released USD offers on the US host. */
  getProducts: publicProcedure.query(async ({ ctx }) => {
    const origin = requestCheckoutOrigin(ctx.req);
    if (siteForHostname(new URL(origin).hostname)?.region === "US") {
      const db = await getDb();
      if (!db) return [];
      const available = await getCommercialAvailability(db, ALL_PRODUCTS);
      const keys = new Set(available.map(p => p.key));
      return ALL_PRODUCTS.flatMap(item => {
        const product = keys.has(item.key) && usPricedProduct(item);
        if (!product) return [];
        const { key, name, description, examTypes } = product;
        return [{ key, name, description, examTypes, currency: "usd" as const, priceUSD: productUnitAmountCents(product) }];
      });
    }
    return INDIVIDUAL_PRODUCTS.filter(p => productCurrency(p) === "cad").map(p => ({
      key: p.key,
      name: p.name,
      description: p.description,
      priceCAD: p.priceCAD,
      examTypes: p.examTypes,
    }));
  }),

  /**
   * The clean-database commercial release list. It is intentionally narrower
   * than the product catalogue and returns only products whose live question
   * bank is both explicitly released and learner-ready.
   */
  getCommercialAvailability: publicProcedure.query(async () => {
    const db = await getDb();
    if (!db) return { products: [] };
    return { products: await getCommercialAvailability(db, ALL_PRODUCTS) };
  }),

  /** Create a Stripe Checkout session for a given product key */
  createCheckoutSession: publicProcedure
    .input(z.object({
      productKey: z.string(),
      accessToken: z.string().max(8192).optional(),
      referralCode: z.string().regex(REFERRAL_CODE_PATTERN).optional(),
      // Optional catalogue context when the browser suppresses Referer.
      studyState: z.string().regex(/^[A-Z]{2}$/).optional(),
      email: z.string().email().optional(),
      utmSource: z.string().max(128).optional(),
      utmMedium: z.string().max(128).optional(),
      utmCampaign: z.string().max(128).optional(),
      // Legacy clients may send CAD. Only the canonical product sets currency.
      currency: z.literal("cad").optional().default("cad"),
      province: z.enum(["ON", "BC", "AB", "SK", "MB", "NS"]).optional(),
      // The visitor's site language. It only changes the language of Stripe's
      // payment page and of our receipt; price, currency and access are unchanged.
      locale: z.enum(["en", "fr"]).optional(),
      visitorId: z.string().min(16).max(128).optional(),
      analyticsContext: z.object({
        ...dimensions,
        metaAd: metaAdInput,
        source: z.enum(["campaign", "direct", "organic", "referral", "social"]),
        device: z.enum(["desktop", "mobile", "tablet"]),
        province: z.enum(["ontario", "western", "nova-scotia", "unknown"]),
        surface: z.enum(["pricing", "purchase-gate", "quiz-gate"]),
      }).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const catalogueProduct = ALL_PRODUCTS.find(p => p.key === input.productKey);
      if (!catalogueProduct) throw new Error("Product not found");
      const appBaseUrl = requestCheckoutOrigin(ctx.req);
      let referrerProvince: string | undefined;
      let trustedReferrer: URL | undefined;
      const site = new URL(appBaseUrl);
      const region = siteForHostname(site.hostname)?.region;
      const usSite = region === "US";
      const product = usSite ? usPricedProduct(catalogueProduct) : catalogueProduct;
      if (!product || (region === "CA" && productCurrency(product) !== "cad")) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "This course is unavailable on this site. Choose a course from your regional catalogue.",
        });
      }
      let usCheckout = productCurrency(product) === "usd" || usSite;
      try {
        const referrer = ctx.req.headers.referer && new URL(ctx.req.headers.referer);
        if (referrer && referrer.origin === appBaseUrl) {
          trustedReferrer = referrer;
          const params = referrer.searchParams;
          referrerProvince = hasNovaScotiaProvince(params) ? "NS" : funnelProvince(params.get("province"));
          usCheckout ||= marketingRegion(referrer.hostname, referrer.pathname) === "US" || params.has("country", "US");
        }
      } catch { /* Untrusted or malformed referrers cannot influence eligibility. */ }
      // A stale US page on the Canadian host must never open an unexpected CAD cart.
      if (!usSite && usCheckout && productCurrency(product) === "cad") {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Open the US course catalogue at echelonpass.com to purchase this pass in USD." });
      }
      const signedInProvince = ctx.user?.province?.toUpperCase();
      // A US page or a province in its URL cannot lift a signed-in NS
      // restriction. Canadian checkouts retain their province picker.
      const requestedProvince = input.province === "NS" || (usCheckout && signedInProvince === "NS")
        ? "NS" : referrerProvince ?? input.province ?? signedInProvince;
      if (!isNovaScotiaCheckoutAllowed(product.key, requestedProvince)) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "This course is not available in Nova Scotia. Nova Scotia currently supports treatment Classes I–IV and distribution or collection Classes I–III through shared WPI preparation.",
        });
      }
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "Checkout is temporarily unavailable. Please try again shortly." });
      try {
        await assertIndividualPaymentSchemaReady(db);
      } catch {
        // This runs before the remote Stripe write. No learner can pay while the
        // signed webhook would be unable to record the access and receipt.
        throw new TRPCError({
          code: "SERVICE_UNAVAILABLE",
          message: "Checkout is temporarily unavailable. Please try again shortly.",
        });
      }
      const releasedProducts = await getCommercialAvailability(db, ALL_PRODUCTS);
      if (!releasedProducts.some((released) => released.key === product.key)) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "This course is not currently available for purchase. Join the course launch list and we will notify you when its verified question bank is ready.",
        });
      }
      const stream = wastewaterStreamForProduct(product.key);
      let userEmail = ctx.user?.email ?? input.email;
      if (stream) {
        assertLearnerStateAllowed(ctx);
        const identity = resolveVerifiedIdentity(ctx);
        const email = identityEmail(identity);
        if (identity.type !== "anonymous" && !email) {
          throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Sign in with a verified email before purchasing a study pass." });
        }
        userEmail = email ?? input.email;
        if (await hasWastewaterPass(identity, product.key)) {
          throw new TRPCError({ code: "CONFLICT", message: "You already have this study pass. Open your course to continue." });
        }
      }
      if (quebecBank(product.key)) {
        assertLearnerStateAllowed(ctx);
        if (await resolveAccessForRequest(ctx, product.key, { accessToken: input.accessToken })) {
          throw new TRPCError({ code: "CONFLICT", message: "You already have this study pass. Open your course to continue." });
        }
      }
      // Only the validated checkout origin selects a regional price.
      const currency = productCurrency(product);
      const unitAmount = productUnitAmountCents(product);
      // The cancel path already strips foreign referrers and private query
      // parameters. Keep only a state that actually lists this course.
      const publicStudyState = (code?: string) => stream ? individualCheckoutState(product.key, code)
        : waterPracticeForCourse(code, product.key)?.state ?? sharedWpiCheckoutState(product.key, code, site.host);
      // A no-referrer hint is advisory; it cannot overwrite conflicting trusted
      // public context. Validate before state-page normalization erases duplicates.
      const hintAllowed = !trustedReferrer || isPublicUSCheckoutContext(trustedReferrer, input.studyState);
      const studyState = (usSite || stream) && hintAllowed ? publicStudyState(input.studyState) : undefined;
      const selectedPass = studyState ? buildPricingHref(product.key, undefined, `country=US&state=${studyState}`) : null;
      const cancelUrl = new URL(selectedPass ?? individualCheckoutCancelPath(product.key, ctx.req.headers.referer, appBaseUrl), appBaseUrl);
      if (trustedReferrer && !isPublicUSCheckoutContext(trustedReferrer)) cancelUrl.searchParams.delete("state");
      const checkoutState = usSite ? individualCheckoutState(product.key, cancelUrl.searchParams.get("state")) : undefined;
      const guestState = publicStudyState(checkoutState);
      const requestedChannel = input.analyticsContext?.channel ?? (
        input.utmMedium === "cpc" && input.utmSource === "google" ? "google" :
        input.utmMedium === "paid_social" && input.utmSource === "meta" ? "meta" : "unknown"
      );
      const allowMeta = ctx.user?.role !== "admin" && metaActivityAllowed(ctx.req);
      const channel = requestedChannel === "meta" && !allowMeta ? "unknown" : requestedChannel;
      const metaAd = channel === "meta" ? metaAdForRequest(ctx.req, input.analyticsContext?.metaAd) : undefined;
      const omitMetaTags = !allowMeta && (requestedChannel === "meta" || input.utmSource === "meta");
      const analytics = checkoutDimensions(usSite ? "US" : "CA", { ...input.analyticsContext, channel, metaAd },
        usSite ? checkoutState ?? studyState : product.key.startsWith("qc-") ? "QC" : requestedProvince);

      if (input.referralCode) userEmail = await verifiedOfferEmail(ctx, input.referralCode, input.email);
      const checkoutParams: Stripe.Checkout.SessionCreateParams = {
        payment_method_types: ["card"],
        mode: "payment",
        // Keep the amount shown on the course page through Stripe Checkout.
        adaptive_pricing: { enabled: false },
        // Carry the same public course title onto Stripe's payment receipt.
        payment_intent_data: { description: product.name },
        line_items: [
          {
            price_data: {
              currency,
              unit_amount: unitAmount,
              tax_behavior: "exclusive",
              product_data: {
                name: product.name,
                description: product.description,
              },
            },
            quantity: 1,
          },
        ],
        // Stripe collects the address needed to calculate applicable tax.
        automatic_tax: { enabled: true },
        customer_email: userEmail,
        client_reference_id: ctx.user?.id?.toString() ?? undefined,
        ...(input.locale === "fr" ? { locale: "fr-CA" as const } : {}),
        metadata: {
          product_key: product.key,
          product_name: product.name,
          user_id: ctx.user?.id?.toString() ?? "",
          customer_email: userEmail ?? "",
          utm_source: omitMetaTags ? "" : input.utmSource ?? "",
          utm_medium: omitMetaTags ? "" : input.utmMedium ?? "",
          utm_campaign: omitMetaTags ? "" : input.utmCampaign ?? "",
          currency,
          catalogue_version: CATALOGUE_VERSION,
          analytics_identity_hash: input.visitorId ? hashAnalyticsAnonymousId(input.visitorId) : "",
          ...asPaymentMetadata(analytics),
          analytics_source: input.analyticsContext?.source ?? "unknown",
          analytics_device: input.analyticsContext?.device ?? "unknown",
          analytics_province: input.analyticsContext?.province ?? "unknown",
          analytics_surface: input.analyticsContext?.surface ?? "unknown",
          checkout_province: requestedProvince ?? "",
          site_locale: input.locale ?? "en",
          ...(usSite ? { checkout_site: "US", individual_pricing: US_INDIVIDUAL_PRICING } : {}),
          ...(checkoutState ? { checkout_state: checkoutState } : {}),
          ...individualExamPassCheckoutMetadata(),
        },
        allow_promotion_codes: true,
        // Stripe requires the phone field when collection is enabled. Collect it
        // here for every individual pass, including accelerated wallet checkouts.
        phone_number_collection: { enabled: true },
        // A learner who reaches the payment page has already decided to buy.
        // Recovery keeps a reopenable link to this exact cart and gives us the
        // email they consented to share, so an abandoned checkout becomes one
        // polite follow-up instead of a buyer we never see again.
        // Native-USD and Quebec banks must re-enter through this mutation
        // so availability is checked again before a new checkout.
        ...individualCheckoutRecoveryOptions(product.key, currency),
        // A guest can return to the public edition they browsed without the
        // receipt endpoint disclosing any private metadata before sign-in.
        success_url: `${appBaseUrl}/purchase-success?session_id={CHECKOUT_SESSION_ID}${guestState ? "&studyState=" + guestState : ""}`,
        cancel_url: cancelUrl.href,
      };
      const session = input.referralCode
        ? await createOfferCheckout(db, stripe, checkoutParams, input.referralCode, userEmail!, ctx.user?.id, currency, unitAmount)
        : await stripe.checkout.sessions.create(checkoutParams);

      const checkoutAnalytics = {
        userId: ctx.user?.id?.toString() ?? null,
        email: userEmail ?? null,
        examType: product.examTypes[0] ?? null,
        productKey: product.key,
        anonymousId: input.visitorId ?? null,
        extra: {
          currency,
          ...analytics,
          checkoutHash: checkoutHash(session.id),
          amountCents: input.referralCode ? unitAmount - REFERRAL_DISCOUNT_CENTS : unitAmount,
          source: input.analyticsContext?.source ?? "unknown",
          device: input.analyticsContext?.device ?? "unknown",
          province: input.analyticsContext?.province ?? "unknown",
          surface: input.analyticsContext?.surface ?? "unknown",
        },
      };
      // The Stripe session is already created. Do not wait for telemetry before
      // returning its URL, because an analytics database stall must not turn a
      // valid checkout into a client-visible failure.
      void trackEvent("checkout_started", checkoutAnalytics);
      if (input.utmSource === "quiz-diagnostic") {
        void trackEvent("diagnostic_checkout_started", checkoutAnalytics);
      }

      return { url: session.url };
    }),

  /** Verify a Stripe checkout session and return email/product info */
  verifySession: publicProcedure
    .input(z.object({
      sessionId: z.string(),
    }))
    .mutation(async ({ input, ctx }) => {
      try {
        // customer_details is already on the Session, not an expandable ID.
        const session = await stripe.checkout.sessions.retrieve(input.sessionId);
        // Use canonical validator — never trust client-supplied productKey
        const checkout = validateOneTimeCheckout(session);
        const { email, productKey } = checkout;

        const db = await getDb();
        if (!db) throw new Error("Database unavailable while confirming purchase");
        const existing = await db
          .select({ id: purchases.id, status: purchases.status, accessExpiresAt: purchases.accessExpiresAt,
            refundedAt: purchases.refundedAt, email: purchases.email, productKey: purchases.productKey })
          .from(purchases)
          .where(eq(purchases.stripeSessionId, input.sessionId))
          .limit(1);
        // A matching session reference alone is insufficient. Avoid exposing a
        // different buyer's expiry or declaring the wrong product ready.
        const recorded = existing[0];
        const fulfilledPurchase = recorded && normalizeEmail(recorded.email) === email &&
          recorded.productKey === productKey ? recorded : null;
        const fulfillmentPending = !fulfilledPurchase;
        const accessExpiresAt = fulfilledPurchase?.accessExpiresAt ?? null;

        const identityMatches = checkoutIdentityMatches(ctx, email);
        // This purchase may be recorded even when its access has ended.
        // Only a verified buyer sees its standing; anonymous receipts confirm payment.
        const purchaseCurrent = identityMatches && fulfilledPurchase
          ? fulfilledPurchase.status === "active" && !fulfilledPurchase.refundedAt &&
            (accessExpiresAt === null || accessExpiresAt > new Date())
          : null;
        // Stripe's signed paid webhook is the only writer for Individual Exam
        // Passes. Guests prove email ownership separately through OTP.
        return { email: identityMatches ? email : "", productKey, paid: true,
          ...(checkout.amountPaidCents === 0 ? { freeOrder: true } : {}),
          ...(identityMatches && fulfilledPurchase && ["active", "expired"].includes(fulfilledPurchase.status) && !fulfilledPurchase.refundedAt
            && checkout.amountPaidCents > 0
            ? { receiptPurchaseId: fulfilledPurchase.id } : {}),
          requiresSignIn: !identityMatches,
          purchaseCurrent,
          checkoutState: purchaseCurrent && session.metadata?.checkout_site === "US"
            ? individualCheckoutState(productKey, session.metadata.checkout_state) : undefined,
          unlockedExamTypes: purchaseCurrent === true ? getAllUnlockedExamTypes([productKey]) : [],
          accessToken: null, accessExpiresAt: identityMatches ? accessExpiresAt : null, fulfillmentPending,
          adsConversion: googleAdsPurchaseConversion(checkout, session, !fulfillmentPending) };
      } catch (err: any) {
        console.error("[verifySession] Error:", err.message);
        notifyOwner({
          title: "\u26a0\ufe0f verifySession Error",
          content: `verifySession failed for session ${input.sessionId}.\n\nError: ${err.message}\n\nAction required: check signed Stripe webhook delivery before any manual recovery.`,
        }).catch((err) => { console.error("[stripe] notifyOwner failed:", err); });
        return { email: "", productKey: "", paid: false, requiresSignIn: true, purchaseCurrent: null, checkoutState: undefined, unlockedExamTypes: [], accessToken: null, accessExpiresAt: null, fulfillmentPending: false, adsConversion: null };
      }
    }),

  /** Get all purchases for the current user (by email) */
  getMyPurchases: protectedProcedure
    .query(async ({ ctx }) => {
      const email = ctx.user.email;
      if (!email) return { purchases: [], unlockedExamTypes: [] };

      const db = await getDb();
      if (!db) return { purchases: [], unlockedExamTypes: [] };

      const rows = await db
        .select({ ...purchaseReadColumns, paymentCurrency: purchaseReadCurrency })
        .from(purchases)
        .where(eq(purchases.email, email));

      const now = new Date();
      const productKeys = rows
        .filter((row) =>
          row.status === "active" && !row.refundedAt &&
          (row.accessExpiresAt == null || row.accessExpiresAt > now),
        )
        .map(r => r.productKey);
      const unlockedExamTypes = getAllUnlockedExamTypes(productKeys);

      return { purchases: rows, unlockedExamTypes };
    }),

  /** Save the referral source answer for a completed purchase */
  saveReferralSource: publicProcedure
    .input(z.object({
      sessionId: z.string().min(8).max(128),
      referralSource: z.string().trim().min(1).max(128),
    }))
    .mutation(async ({ input, ctx }) => {
      assertLearnerStateAllowed(ctx);
      const db = await getDb();
      if (!db) return { success: false };
      const purchase = await activeCheckoutForBuyer(db, ctx, input.sessionId);
      if (!purchase) return { success: false };
      await db.update(purchases)
        .set({ referralSource: input.referralSource })
        .where(and(eq(purchases.id, purchase.id), eq(purchases.email, purchase.email),
          eq(purchases.status, "active"), isNull(purchases.refundedAt)));
      return { success: true };
    }),

  /** Save an exam date for the verified buyer, leaving existing dates in place. */
  saveExamDate: publicProcedure
    .input(z.object({
      sessionId: z.string().min(8).max(128),
      examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }))
    .mutation(async ({ input, ctx }) => {
      assertLearnerStateAllowed(ctx);
      const db = await getDb();
      if (!db) return { status: "unavailable" as const };
      const result = await savePurchaseExamDate(db, { ...input, identity: ctx });
      if (result.status === "saved") {
        await trackEvent("exam_date_set", {
          productKey: result.productKey,
          extra: { source: "purchase_success" },
        }).catch(() => undefined);
      }
      return result;
    }),

  /** Legacy endpoint retained to fail closed for stale clients and bookmarked pages. */
  createSubscriptionCheckout: publicProcedure
    .input(z.object({
      tier: z.enum(["class1", "class2", "class3", "class4", "all-access"]),
      province: z.enum(["ontario", "western"]),
      email: z.string().email(),
      name: z.string().max(128).optional(),
      phone: z.string().min(7, "Phone number is required").max(30),
      utmSource: z.string().max(128).optional(),
      utmMedium: z.string().max(128).optional(),
      utmCampaign: z.string().max(128).optional(),
      referralSource: z.string().max(128).optional(),
      currency: z.enum(["cad", "usd"]).default("cad"),
    }))
    .mutation(async (): Promise<{ url: string | null }> => {
      throw new TRPCError({
        code: "PRECONDITION_FAILED",
        message: "Individual subscriptions are no longer available for new purchases. Choose an Individual Exam Pass or a Teams plan.",
      });
    }),

  /** Get active personal subscriptions; team access uses assigned-course entitlements. */
  getMySubscriptions: protectedProcedure
    .query(async ({ ctx }) => {
      const email = ctx.user.email;
      if (!email) return { subscriptions: [], unlockedExamTypes: [] };
      const db = await getDb();
      if (!db) return { subscriptions: [], unlockedExamTypes: [] };
      const now = new Date();
      const rows = await db
        .select()
        .from(subscriptions)
        .where(
          and(
            eq(subscriptions.email, email),
            isNull(subscriptions.orgId),
            eq(subscriptions.status, "active"),
            gt(subscriptions.currentPeriodEnd, now),
          )
        );
      const unlockedExamTypes = getAllSubscriptionExamTypes(
        rows.map(r => ({ tier: r.tier as SubscriptionTier, province: r.province as SubscriptionProvince }))
      );
      return { subscriptions: rows, unlockedExamTypes };
    }),

  /**
   * Same as getMySubscriptions but works for verified email-session users (OTP login)
   * who do not have an OAuth user record. Uses ctx.studentEmail from the Echelon
   * session cookie — fails closed if cookie is missing or invalid.
   */
  getMySubscriptionsForEmailSession: publicProcedure
    .query(async ({ ctx }) => {
      const email = ctx.studentEmail ?? ctx.user?.email ?? null;
      if (!email) return { subscriptions: [], unlockedExamTypes: [] };

      const db = await getDb();
      if (!db) return { subscriptions: [], unlockedExamTypes: [] };

      const now = new Date();
      const rows = await db
        .select()
        .from(subscriptions)
        .where(
          and(
            eq(subscriptions.email, email),
            isNull(subscriptions.orgId),
            eq(subscriptions.status, "active"),
            gt(subscriptions.currentPeriodEnd, now),
          )
        );

      const unlockedExamTypes = getAllSubscriptionExamTypes(
        rows.map(r => ({ tier: r.tier as SubscriptionTier, province: r.province as SubscriptionProvince }))
      );

      return { subscriptions: rows, unlockedExamTypes };
    }),

  /**
   * Create a Stripe Billing Portal session so subscribers can manage their
   * subscription (cancel, update payment method, view invoices) without
   * needing to contact support.
   */
  createBillingPortalSession: publicProcedure
    .input(z.object({
      scope: z.enum(["personal", "team"]).optional(),
      orgId: z.number().int().positive().optional(),
    }).refine(input => input.scope !== "personal" || input.orgId === undefined, {
      message: "Personal billing cannot select an organization.",
      path: ["orgId"],
    }).default({}))
    .mutation(async ({ ctx, input }) => {
      const email = managerEmailForContext(ctx);
      if (!email) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "Sign in to access billing.",
        });
      }
      // Managers (email-code session) return to /team; individual subscribers return to /account
      const isManagerSession = Boolean(ctx.studentEmail && !ctx.user);
      const appBaseUrl = requestCheckoutOrigin(ctx.req);

      const db = await getDb();
      if (!db) throw new Error("Database unavailable");

      const { normalizeEmail: normEmail } = await import("../_core/access");
      const { isNull, desc } = await import("drizzle-orm");
      const normalisedEmail = normEmail(email);
      // Explicit personal billing must not inspect or depend on team ownership,
      // including pending checkouts and invoice-billed organizations. Omitted
      // scope retains the safe legacy team-first behavior for older clients.
      const managerOrg = input.scope === "personal" ? null : await resolveManagedOrganization(ctx, {
        orgId: input.orgId,
        purpose: "billing",
        allowMissing: input.scope !== "team",
      });
      let stripeCustomerId: string | null | undefined;
      if (managerOrg) {
        if (isUsTeamOrganization(managerOrg) &&
            (siteForHostname(new URL(appBaseUrl).hostname)?.region !== "US" ||
             !checkoutIdentityMatches(ctx, managerOrg.managerEmail))) {
          throw new TRPCError({ code: "FORBIDDEN", message: "Use the US team owner's account on echelonpass.com." });
        }
        stripeCustomerId = managerOrg.stripeCustomerId;
        if (managerOrg.billingType === "invoice" || !stripeCustomerId) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "This organization uses invoice billing or has no billing customer. Contact support to recover team billing." });
      } else {
        const rows = await db.select({ stripeCustomerId: subscriptions.stripeCustomerId })
          .from(subscriptions).where(and(eq(subscriptions.email, normalisedEmail), isNull(subscriptions.orgId)))
          .orderBy(desc(subscriptions.createdAt)).limit(5);
        stripeCustomerId = rows.find(r => r.stripeCustomerId)?.stripeCustomerId;
      }
      if (!stripeCustomerId) {
        throw new Error("No Stripe customer found for this email. Please contact abello@echeloninstitute.ca");
      }

      const portalSession = await stripe.billingPortal.sessions.create({
        customer: stripeCustomerId,
        // Preserve the explicit personal view when a manager returns from Stripe.
        return_url: input.scope === "personal" ? `${appBaseUrl}/account?billing=personal`
          : managerOrg || isManagerSession ? `${appBaseUrl}/team` : `${appBaseUrl}/account`,
      });

      return { url: portalSession.url };
    }),

  /** Check if a specific exam type is unlocked for the current user (guests get hasAccess:false) */
  checkAccess: publicProcedure
    .input(z.object({ examType: z.string(), email: z.string().email().optional(), accessToken: z.string().optional() }))
    .query(async ({ input, ctx }): Promise<{ hasAccess: boolean; isOwner: boolean; recoveryOwner?: string }> => {
      assertLearnerStateAllowed(ctx);
      const canonical = resolveCourseKey(input.examType);
      if (wastewaterStreamForProduct(input.examType)) {
        const hasAccess = await hasWastewaterPass(resolveVerifiedIdentity(ctx), input.examType);
        void observePaidCourse(ctx, input.examType, hasAccess ? "paid_course_granted" : "paid_course_denied");
        return { hasAccess, isOwner: false };
      }
      if (canonical?.examFamily === "qc-state") {
        const hasAccess = canonical.isActive && await resolveAccessForRequest(ctx, canonical.courseKey, {
          accessToken: input.accessToken,
        });
        if (canonical.isActive) void observePaidCourse(ctx, canonical.courseKey, hasAccess ? "paid_course_granted" : "paid_course_denied");
        if (!hasAccess) return { hasAccess: false, isOwner: false };
        const { context, owner } = await practiceIdentity(ctx, input.accessToken);
        return {
          hasAccess, isOwner: false,
          ...(context.user || normalizeEmail(context.studentEmail) ? { recoveryOwner: owner } : {}),
        };
      }
      let { hasAccess, isOwner } = await resolveAccess(ctx.user, input.examType);
      // Fallback 1: verify signed access token + live DB re-check (PATCH 1: was JWT-only, now also re-checks DB)
      if (!hasAccess && !ctx.user && !ctx.studentEmail && input.accessToken) {
        const recheckResult = await verifyAccessTokenAndRecheckDb(input.accessToken, input.examType);
        if (recheckResult.hasAccess) hasAccess = true;
      }
      // Fallback 2: OTP / email-session users — ctx.studentEmail is server-verified via
      // the signed httpOnly session cookie issued after OTP login. This is safe because
      // the identity was already proven server-side; no accessToken is needed here.
      if (!hasAccess && !ctx.user && ctx.studentEmail) {
        const emailResult = await resolveAccessByEmail(ctx.studentEmail, input.examType);
        if (emailResult.hasAccess) hasAccess = true;
      }
      // The legacy email input is not proof of identity. Token access above is
      // resolved from the signed token itself and rechecked against live entitlements.
      if (!isOwner && canonical?.isActive) void observePaidCourse(ctx, canonical.courseKey, hasAccess ? "paid_course_granted" : "paid_course_denied");
      if (hasAccess && usesStateMockAccess(input.examType)) {
        const { owner, context } = await practiceIdentity(ctx, input.accessToken);
        if (context.user || normalizeEmail(context.studentEmail)) return { hasAccess, isOwner, recoveryOwner: owner };
      }
      return { hasAccess, isOwner };
    }),

  /**
   * Confirm payment, never mailbox ownership. Identity must already be verified
   * through OAuth/OTP; this receipt endpoint issues no session or access tokens.
   * Team receipts must never expand into personal class-tier entitlements.
   */
  verifySubscriptionSession: publicProcedure
    .input(z.object({ sessionId: z.string() }))
    .mutation(async ({ input, ctx }) => {
      const confirmation = {
        paid: false, email: "", tier: "", province: "",
        examTypes: [] as string[], accessToken: null, requiresSignIn: true,
      };
      try {
        const session = await stripe.checkout.sessions.retrieve(input.sessionId, {
          expand: ["customer_details"],
        });
        // A completed asynchronous checkout is not necessarily paid.
        if (session.mode !== "subscription" || session.payment_status !== "paid") {
          return confirmation;
        }
        const email = normalizeEmail(
          session.customer_details?.email ?? session.customer_email ?? session.metadata?.customer_email
        );
        const identityMatches = !!email && checkoutIdentityMatches(ctx, email);
        const paidConfirmation = { ...confirmation, paid: true, requiresSignIn: !identityMatches };
        const tier = session.metadata?.subscription_tier ?? "";
        const province = session.metadata?.subscription_province ?? "";
        if (!identityMatches || session.metadata?.type === "org" || !tier || !province) {
          return paidConfirmation;
        }
        // Historical receipts confirm payment but cannot restore lapsed access.
        // Current access comes from the common resolver, not checkout metadata.
        const entitlements = await resolveEntitlementsByEmail(email);
        const hasMatchingPersonalSubscription = entitlements.activeSubscriptionRows.some(
          row => row.orgId == null && row.tier === tier && row.province === province
        );
        if (!hasMatchingPersonalSubscription) return paidConfirmation;
        return {
          ...paidConfirmation, email, tier, province,
          examTypes: entitlements.unlockedExamTypes,
        };
      } catch (err: any) {
        console.error("[verifySubscriptionSession] Error:", err.message);
        return confirmation;
      }
    }),

  /**
   * Neutral subscription lookup — confirms only whether an active subscription exists.
   * Does NOT return tokens, exam types, or course data.
   * Access restoration must go through the verified OTP or magic-link flow.
   * @deprecated Use magicLink.requestMagicLink for actual access restoration.
   */
  getSubscriptionsByEmail: publicProcedure
    .input(z.object({ email: z.string().email() }))
    .query(async ({ input }) => {
      // FIX 1 (P0): Never return tokens or unlocked exam types from a public email-only endpoint.
      const db = await getDb();
      if (!db) return { accountExists: false };
      const normalised = normalizeEmail(input.email);
      const now = new Date();
      const rows = await db
        .select({ id: subscriptions.id })
        .from(subscriptions)
        .where(
          and(
            eq(subscriptions.email, normalised),
            eq(subscriptions.status, "active"),
            gt(subscriptions.currentPeriodEnd, now),
          )
        )
        .limit(1);
      return { accountExists: rows.length > 0 };
    }),

  /**
   * Create a Stripe Checkout session for a team (org) plan.
   * mode: subscription, quantity = seats, volume tiered pricing.
   * subscription_data.metadata carries type:"org" plus all fields the webhook needs.
   */
  createTeamCheckout: publicProcedure
    .input(z.object({
      orgName: z.string().trim().min(2).max(200),
      termMonths: z.union([z.literal(6), z.literal(12)]).default(12),
      province: z.enum(["ontario", "western", "nova-scotia", "united-states"]),
      tier: z.enum(["stream-water", "stream-wastewater", "stream-water-dist", "stream-wastewater-coll", "all-access"]).default("all-access"),
      // Floor is 2 to allow US micro-teams; Canadian regions keep the 5-seat
      // minimum, enforced in the handler below.
      seats: z.number().int().min(2).max(500),
      managerEmail: z.string().email(),
      expectedTotalBeforeTaxCents: z.number().int().positive().optional(),
      managerProof: z.string().max(2048).optional(),
      analyticsContext: z.object({
        ...dimensions,
        source: z.enum(["campaign", "direct", "organic", "referral", "social"]),
        device: z.enum(["desktop", "mobile", "tablet"]),
        province: z.enum(["ontario", "western", "nova-scotia", "unknown"]),
        visitorId: z.string().min(16).max(128),
      }).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const usTeam = input.province === "united-states";
      const appBaseUrl = usTeam ? requestCheckoutOrigin(ctx.req) : assertUSNotEmployerCheckout(ctx.req);
      if (!ORGANIZATION_COMMERCE_ENABLED) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: ORGANIZATION_COMMERCE_HOLD_MESSAGE,
        });
      }
      if (usTeam) {
        if (!US_TEAM_COMMERCE_ENABLED || US_TEAM_TAX_POLICY !== "stripe-automatic" ||
            siteForHostname(new URL(appBaseUrl).hostname)?.region !== "US" ||
            ctx.req.headers.origin !== appBaseUrl || (input.termMonths === 6 && !US_TEAM_SIX_MONTH_ENABLED)) {
          throw new TRPCError({ code: "PRECONDITION_FAILED", message: US_TEAM_COMMERCE_HOLD_MESSAGE });
        }
        if (!supportsTeamTerm(input.province, input.tier, input.termMonths)) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Six-month subscriptions require All Streams." });
        }
        // Existing annual clients can still omit a quote. Six-month orders must
        // match the exact graduated subtotal the buyer reviewed, before tax.
        if ((input.termMonths === 6 || input.expectedTotalBeforeTaxCents !== undefined) &&
            input.expectedTotalBeforeTaxCents !== getTeamTotalPriceCents(input.province, input.tier, input.seats, input.termMonths)) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "Refresh the page and review your US team total before checking out.",
          });
        }
        const { verifiedUsTeamBuyer } = await import("../teams/usTeamBuyer");
        const managerEmail = normalizeEmail(input.managerEmail);
        if (!managerEmail || !await verifiedUsTeamBuyer(ctx, input.managerEmail, input.managerProof)) {
          throw new TRPCError({ code: "UNAUTHORIZED", message: "Sign in with the email that will manage this team." });
        }
        if (/[<>\x00-\x1f]/.test(input.orgName)) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Enter a valid organization name." });
        }
        const db = await getDb();
        if (!db || !await canSellUsTeamTier(input.tier, db)) {
          throw new TRPCError({ code: "PRECONDITION_FAILED", message: US_TEAM_COMMERCE_HOLD_MESSAGE });
        }
        const priceId = await getOrCreateTeamPrice(input.tier,
          getTeamBasePriceCents(input.province, input.tier, input.termMonths), "usd", teamBandsForRegion(input.province), input.termMonths);
        const { createUsTeamCheckout } = await import("../stripe/usTeamCheckout");
        return createUsTeamCheckout(db, {
          managerEmail, orgName: input.orgName, seats: input.seats, tier: input.tier, termMonths: input.termMonths, priceId,
        }, stripe.checkout.sessions);
      }
      // Canadian regions keep the 5-seat minimum; only US micro-teams go to 2.
      if (input.seats < 5) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Teams subscriptions require 5 to 500 operator licences.",
        });
      }
      if (!supportsTeamTerm(input.province, input.tier, input.termMonths)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Six-month subscriptions require All Streams in Canada." });
      }
      const expectedTotalCents = getTeamTotalPriceCents(
        input.province,
        input.tier,
        input.seats,
        input.termMonths,
      );

      // A tab opened before the price change still displays the old quote and
      // sends no total. Ask the buyer to review the new total before contacting Stripe.
      if (input.tier === "all-access" && input.termMonths === 12 &&
          input.expectedTotalBeforeTaxCents !== expectedTotalCents) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "Annual All Streams pricing has changed. Refresh the page and review your total before checking out.",
        });
      }
      const teamCurrency = teamRegionCurrency(input.province);
      // Graduated volume pricing: Stripe applies the band arithmetic itself
      const priceId = await getOrCreateTeamPrice(
        input.tier,
        getTeamBasePriceCents(input.province, input.tier, input.termMonths),
        teamCurrency,
        teamBandsForRegion(input.province),
        input.termMonths,
      );

      const analytics = checkoutDimensions(usTeam ? "US" : "CA", input.analyticsContext,
        input.province === "ontario" ? "ON" : input.province === "nova-scotia" ? "NS" : undefined);
      const metadata = {
        ...asPaymentMetadata(analytics),
        type: "org",
        org_name: input.orgName,
        manager_email: input.managerEmail,
        subscription_tier: input.tier,
        subscription_province: input.province,
        term_months: String(input.termMonths),
        seats: String(input.seats),
        pricing_model: "graduated",
        catalogue_version: CATALOGUE_VERSION,
        analytics_identity_hash: input.analyticsContext ? hashAnalyticsAnonymousId(input.analyticsContext.visitorId) : "",
        analytics_source: input.analyticsContext?.source ?? "unknown",
        analytics_device: input.analyticsContext?.device ?? "unknown",
        analytics_province: input.analyticsContext?.province ?? input.province,
        analytics_surface: "teams",
      };
      const suffix = Array.from({ length: 8 }, () => String.fromCharCode(97 + randomInt(26))).join("");
      const session = await stripe.checkout.sessions.create({
        integration_identifier: `echelon_teams_${input.termMonths}m_${suffix}`,
        mode: "subscription",
        line_items: [{ price: priceId, quantity: input.seats }],
        customer_email: input.managerEmail,
        ...buildTeamSubscriptionBillingDocumentOptions(),
        automatic_tax: { enabled: teamCurrency === "cad" },
        metadata: { ...metadata, expected_total_cents: String(expectedTotalCents) },
        subscription_data: { metadata },
        phone_number_collection: { enabled: true },
        allow_promotion_codes: true,
        success_url: `${appBaseUrl}/team?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${appBaseUrl}/teams?plan=${input.termMonths === 6 ? "six-month" : "annual"}&seats=${input.seats}&tier=${input.tier}&region=${input.province}`,
      });

      // The Stripe session is already created. Do not wait for telemetry before
      // returning its URL, because an analytics database stall must not turn a
      // valid checkout into a client-visible failure.
      void trackEvent("checkout_started", {
        email: input.managerEmail,
        identityHash: input.analyticsContext ? hashAnalyticsAnonymousId(input.analyticsContext.visitorId) : null,
        productKey: input.termMonths === 6 ? "teams-six-month" : "teams-annual",
        extra: {
          source: input.analyticsContext?.source ?? "unknown",
          device: input.analyticsContext?.device ?? "unknown",
          province: input.analyticsContext?.province ?? input.province,
          surface: "teams",
          ...analytics,
          seats: input.seats,
          tier: input.tier,
          termMonths: input.termMonths,
        },
      });

      return { url: session.url };
    }),

  /**
   * Update the Stripe subscription quantity for an org (add/remove seats).
   * Stripe prorates the charge. The webhook customer.subscription.updated
   * then syncs seatsTotal on the organizations row.
   */
  updateTeamSeats: publicProcedure
    .input(z.object({
      seats: z.number().int().min(5).max(500),
      orgId: z.number().int().positive().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const email = managerEmailForContext(ctx);
      if (!email) throw new TRPCError({ code: "UNAUTHORIZED", message: "Please sign in." });

      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });

      const org = await resolveManagedOrganization(ctx, { orgId: input.orgId, ownerOnly: true });

      // US seats are fixed for the paid term. An unpaid proration
      // must never increase a US team's capacity.
      if (isUsTeamOrganization(org)) {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Contact support to change your US team order." });
      }

      // Paid Flex reporting can admit a manager after the subscription term ends.
      // Match orgRouter's Annual write policy before any billing side effect.
      if (!org || !["active", "past_due"].includes(org.status) || !org.termEnd || org.termEnd <= new Date()) {
        throw new TRPCError({ code: "FORBIDDEN", message: "The team contract has ended or is inactive. Renew before changing seats." });
      }

      if (!org?.stripeSubscriptionId) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "This organization does not have a Stripe subscription. Please contact support." });
      }

      // Prevent seat downsizing below current-term licence usage (not just active count).
      // An org that used 20 licences but only has 5 active cannot downsize to 5.
      const { organizationTermUsage, organizations } = await import("../../drizzle/schema");
      return db.transaction(async tx => {
      const [locked] = await tx.select().from(organizations).where(eq(organizations.id, org.id)).limit(1).for("update");
      if (!locked || locked.stripeSubscriptionId !== org.stripeSubscriptionId ||
          !["active", "past_due"].includes(locked.status) || !locked.termEnd || locked.termEnd <= new Date()) {
        throw new TRPCError({ code: "FORBIDDEN", message: "The team contract has ended or is inactive. Renew before changing seats." });
      }
      const termStart = locked.termStart ?? new Date(locked.termEnd.getTime() - 365 * 24 * 60 * 60 * 1000);
      const licencesUsedThisTerm = await tx
        .select({ cnt: count() })
        .from(organizationTermUsage)
        .where(
          and(
            eq(organizationTermUsage.orgId, org.id),
            eq(organizationTermUsage.termStart, termStart),
          ),
        )
        .then(r => Number(r[0]?.cnt ?? 0));

      if (input.seats < licencesUsedThisTerm) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Cannot reduce seats to ${input.seats} — ${licencesUsedThisTerm} licence${licencesUsedThisTerm === 1 ? " has" : "s have"} already been used this term. Each licence is consumed for the full contract term.`,
        });
      }

      const live = await stripe.subscriptions.retrieve(org.stripeSubscriptionId!);
      const item = live.items.data[0];
      if (live.items.data.length !== 1 || !item?.id) throw new TRPCError({ code: "BAD_REQUEST", message: "Could not confirm the current team item." });
      const { resolveTeamSeatChange } = await import("../stripe/teamSeatChange");
      if (resolveTeamSeatChange(input.seats, locked.seatsTotal, item.quantity ?? 0, licencesUsedThisTerm) === "unchanged") {
        return { success: true, seats: input.seats, unchanged: true };
      }
      // Quantity only. Keep the existing item and its contracted Stripe Price,
      // including grandfathered annual All Streams rates.
      await stripe.subscriptions.update(org.stripeSubscriptionId!, {
        items: [
          {
            id: item.id,
            quantity: input.seats,
          },
        ],
        proration_behavior: "create_prorations",
      });

      return { success: true, seats: input.seats };
      });
    }),
});

import { metaAdForRequest, metaAdInput, metaActivityFields } from "../metaAttribution";
import { dimensions } from "../marketingDimensions";
import { resolveCourseKey } from "../../shared/courseRegistry";
import { z } from "zod";
import { publicProcedure, router } from "../_core/trpc";
import { trackEvent } from "../analytics";
import { plantTourIds } from "../../shared/plantTourRoutes";
import { ALL_PRODUCTS } from "../../shared/products";

const visitorId = z.string().min(16).max(128);
const metaBrowserEvent = {
  visitorId: visitorId.regex(/^[a-zA-Z0-9_-]+$/),
  metaAd: metaAdInput,
};
const marketingPage = z.enum([
  "home",
  "pricing",
  "teams",
  "courses",
  "wpi",
  "us",
  "us-courses",
  "us-states",
  "us-state",
  "us-teams",
  "continuing-education",
  "partnerships",
  "careers",
  "course-detail",
  "canada-course-detail",
]);
const marketingContext = z.object({
  ...dimensions,
  source: z.enum(["campaign", "direct", "organic", "referral", "social"]),
  device: z.enum(["desktop", "mobile", "tablet"]),
  province: z.enum(["ontario", "western", "nova-scotia", "unknown"]),
});

const knownProductKey = z.string().refine(
  key => ALL_PRODUCTS.some(product => product.key === key),
  "Unknown product key",
);

/**
 * The early study plan offer appearing is its own measurable moment. Without
 * it, capture would be measured against the paywall, which most learners never
 * reach. Exported so the contract can be asserted directly.
 */
export const previewPlanOfferedEvent = z.object({
  event: z.literal("preview_plan_offered"),
  examType: z.string().min(1).max(64),
  questionCount: z.number().int().min(0).max(500),
  visitorId,
});

/**
 * Narrow public endpoint for privacy-safe buyer-journey events. Every event
 * name and field is allowlisted so clients cannot write arbitrary event names,
 * PII, raw URLs, referrers, or unbounded metadata into product analytics.
 */
export const funnelAnalyticsRouter = router({
  track: publicProcedure
    .input(z.discriminatedUnion("event", [
      z.object({
        event: z.literal("plant_tour_engagement"),
        tourId: z.enum(plantTourIds),
        action: z.enum(["viewed", "started", "answer_revealed", "lab_opened"]),
      }).strict(),
      z.object({ event: z.literal("meta_landing"), ...metaBrowserEvent }).strict(),
      z.object({ event: z.literal("meta_practice_started"), ...metaBrowserEvent }).strict(),
      z.object({
        event: z.literal("marketing_page_viewed"),
        page: marketingPage,
        courseKey: z.string().max(64).refine(key => resolveCourseKey(key)?.courseKey === key).optional(),
        visitorId,
      }).merge(marketingContext),
      z.object({ event: z.literal("pricing_viewed"), visitorId }).merge(marketingContext.partial()),
      z.object({ event: z.literal("buyer_path_selected"), buyerType: z.enum(["individual", "team"]), visitorId }).merge(marketingContext.partial()),
      z.object({ event: z.literal("product_selected"), productKey: knownProductKey, visitorId }).merge(marketingContext.partial()),
      // Browsing a course is not buying one. Course pickers, course cards and
      // "Start Studying" links report here so the purchase funnel is not
      // inflated by people exploring free content.
      z.object({
        event: z.literal("course_browsed"),
        // Browsing surfaces reference quiz routes as well as catalogue keys,
        // so this is bounded rather than restricted to purchasable products.
        courseKey: z.string().min(1).max(64),
        surface: z.enum(["course_picker", "course_card", "study_link"]),
        visitorId,
      }).merge(marketingContext.partial()),
      z.object({
        event: z.literal("quiz_started"),
        examType: z.string().min(1).max(64),
        quizMode: z.enum(["standard", "quick10", "missed", "bookmarked", "low-confidence"]),
        visitorId,
      }),
      z.object({
        event: z.literal("quiz_completed"),
        examType: z.string().min(1).max(64),
        quizMode: z.enum(["standard", "quick10", "missed", "bookmarked", "low-confidence"]),
        questionCount: z.number().int().min(1).max(500),
        correctCount: z.number().int().min(0).max(500),
        completionReason: z.enum(["session_limit", "preview_gate", "pool_exhausted"]),
        visitorId,
      }),
      previewPlanOfferedEvent,
      z.object({
        event: z.literal("ai_tutor_opened"),
        examType: z.string().min(1).max(64),
        visitorId,
      }),
    ]))
    .mutation(async ({ input, ctx }) => {
      if (input.event === "plant_tour_engagement") {
        // Anonymous counts only. Free tours cannot satisfy paid-course activation.
        await trackEvent(input.event, { extra: { tourId: input.tourId, action: input.action } });
        return { success: true };
      }
      if (input.event === "meta_landing" || input.event === "meta_practice_started") {
        // A signed-in admin can check a tagged link and review an unreleased quiz.
        if (ctx.user?.role === "admin") return { success: true };
        const metaAd = input.visitorId !== "browser-storage-unavailable"
          ? metaAdForRequest(ctx.req, input.metaAd) : undefined;
        if (metaAd) await trackEvent(input.event, {
          anonymousId: input.visitorId, extra: metaActivityFields(metaAd),
        });
        return { success: true };
      }
      const identity = {
        userId: ctx.user?.id?.toString() ?? null,
        email: ctx.user?.email ?? ctx.studentEmail ?? null,
        anonymousId: input.visitorId,
      };
      // Pricing-to-checkout must remain one journey even before a visitor gives
      // us an email. Use the browser pseudonym throughout that commercial path.
      const commercialIdentity = { anonymousId: input.visitorId };
      const context = "source" in input ? {
        ...(input.market ? { market: input.market, region: input.region?.startsWith(input.market + "-") ? input.region : "unknown" } : {}),
        ...(input.channel ? { channel: input.channel } : {}),
        ...(input.source ? { source: input.source } : {}),
        ...(input.device ? { device: input.device } : {}),
        ...(input.province ? { province: input.province } : {}),
      } : {};

      if (input.event === "marketing_page_viewed") {
        await trackEvent(input.event, {
          ...commercialIdentity,
          productKey: input.page === "course-detail" ? input.courseKey : undefined,
          extra: { page: input.page, ...context },
        });
      } else if (input.event === "pricing_viewed") {
        await trackEvent(input.event, { ...commercialIdentity, extra: context });
      } else if (input.event === "buyer_path_selected") {
        await trackEvent(input.event, { ...commercialIdentity, extra: { buyerType: input.buyerType, ...context } });
      } else if (input.event === "product_selected") {
        await trackEvent(input.event, { ...commercialIdentity, productKey: input.productKey, extra: context });
      } else if (input.event === "course_browsed") {
        await trackEvent(input.event, {
          ...commercialIdentity,
          productKey: input.courseKey,
          extra: { surface: input.surface, ...context },
        });
      } else if (input.event === "quiz_started") {
        await trackEvent(input.event, {
          ...identity,
          examType: input.examType,
          extra: { quizMode: input.quizMode },
        });
      } else if (input.event === "quiz_completed") {
        await trackEvent(input.event, {
          ...identity,
          examType: input.examType,
          extra: {
            quizMode: input.quizMode,
            questionCount: input.questionCount,
            correctCount: input.correctCount,
            completionReason: input.completionReason,
          },
        });
      } else if (input.event === "preview_plan_offered") {
        await trackEvent(input.event, {
          ...identity,
          examType: input.examType,
          extra: { questionCount: input.questionCount },
        });
      } else {
        await trackEvent(input.event, { ...identity, examType: input.examType });
      }
      return { success: true };
    }),
});

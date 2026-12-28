import { isSharedUSCourse } from "@/lib/usPracticeScope";
import { usPassCredentials, usPassOwnership } from "@/lib/usPassOwnership";
import { editionReturn } from "@shared/wastewaterStudyGrade";
import { nyPracticeChoice, nyStudyChoice, withStudyGrade } from "@/lib/usGradeLinks";
import { hasNeweaPractice, neweaStudyGrade } from "@shared/neweaStudyGrade";
import { paidCheckoutContext } from "@/lib/marketingAnalytics";
import { sdMockProfiles } from "@shared/sdWastewaterMock";
import { treatmentMockProfiles } from "@shared/treatmentGradeMock";
import { outlineMockProfiles } from "@shared/outlineGradeMock";
import { wastewaterEdition, wastewaterPracticeCount, wastewaterStreamForProduct, type WastewaterStream } from "@shared/wastewaterPaths";
import { previewDistributionStream, sharedWpiCheckoutState } from "@shared/funnelNavigation";
import { waterPracticeForCourse } from "@shared/usWaterPractice";
import { isPublicUSCheckoutContext } from "@shared/usStudyContext";
import { useRef, useState } from "react";
import { checkoutMarket } from "@/lib/checkoutMarket";
import { useReferralCheckout } from "@/components/adoption/ReferralCheckout";
import { trpc } from "@/lib/trpc";
import { formatProductPrice } from "@shared/products";
import { usCatalogueProduct } from "@/lib/usCoursePass";
import { usCourseHref, type USStateCode } from "@/lib/stateConfig";
import { getCourseByKey } from "@shared/courseRegistry";
import { isNovaScotiaCheckoutAllowed } from "@shared/novaScotiaPreparation";
import { readIndividualCheckoutContext } from "@/lib/checkoutJurisdiction";
import { learnerActivityPreference } from "@/lib/learnerActivityPreference";
import USCourseFit from "./USCourseFit";
import "./UsCoursePurchase.css";

// The reserved general exam is one choice. Grade-specific draws can have
// different lengths and trial questions within the same edition.
function wastewaterMockInclusions(stream: WastewaterStream, state?: string) {
  const edition = wastewaterEdition(stream, state);
  if (!edition) return ["Timed practice exams"];
  const details = ["100-question general mock"];
  if (edition.code === "NY") return [...details, "Three-hour grade mocks scored out of 100"];

  const treatment = treatmentMockProfiles(edition.key);
  if (treatment.length === 1) {
    details.push(`${treatment[0].label} mock with ${treatment[0].questions} questions`);
  } else if (treatment.length) {
    const counts = [...new Set(treatment.map(form => form.questions))].sort((a, b) => a - b);
    details.push(counts.join(" or ") + " questions by grade");
  }

  const sd = sdMockProfiles(edition.key);
  const full = sd.find(form => form.grade === "all") ?? outlineMockProfiles(edition.key)[0];
  if (full?.unscored) {
    details.push(`Timed mocks with ${full.questions} questions including ${full.unscored} unscored`);
  } else if (full && hasNeweaPractice(edition.code, "wastewater-" + stream)) {
    details.push(`${full.questions} questions per voluntary NEWEA grade`);
  }
  const pond = sd.find(form => form.grade === "SP");
  if (pond) details.push(`${pond.questions}-question stabilization pond mock`);
  return details;
}

// Only the four NY launch links can replace the generic catalogue source.
// Never copy arbitrary query values, visitor IDs or click IDs to checkout.
function launchCampaign(stream: WastewaterStream) {
  const params = new URLSearchParams(window.location.search);
  const exact = (key: string, value: string) => params.getAll(key).length === 1 && params.get(key) === value;
  const utmCampaign = "ny_ww_" + stream;
  if (!exact("utm_campaign", utmCampaign) || learnerActivityPreference() !== "allowed") return;
  if (exact("utm_source", "google") && exact("utm_medium", "cpc")) {
    return { utmSource: "google", utmMedium: "cpc", utmCampaign };
  }
  if (exact("utm_source", "meta") && exact("utm_medium", "paid_social")) {
    return { utmSource: "meta", utmMedium: "paid_social", utmCampaign };
  }
}

/**
 * The course pass offer for one course in the US catalogue.
 *
 * Viewing it never starts a payment: checkout begins only on a deliberate tap,
 * and only once the server's live commercial list contains this exact key. The
 * server stays the authority on currency, amount and access; nothing here sends
 * a currency or a price.
 */
export default function UsCoursePurchase({ courseKey, stateCode, describedBy, source = "us-course-catalogue", compact, visitorState = stateCode }: {
  courseKey: string;
  /** Only a state whose catalogue lists this course. */
  stateCode?: USStateCode;
  /** The state the learner arrived from, which may not use this course. */
  visitorState?: USStateCode;
  describedBy?: string;
  /** Where the offer was shown, recorded as the checkout's utmSource. */
  source?: string;
  /** The page already shows the price and what the pass includes. */
  compact?: boolean;
}) {
  const course = getCourseByKey(courseKey);
  const wastewater = wastewaterStreamForProduct(courseKey);
  const { jurisdiction } = readIndividualCheckoutContext(globalThis.window?.location?.search ?? "", course?.examFamily, courseKey);
  const query = new URLSearchParams(globalThis.window?.location?.search);
  const practiceHref = course && usCourseHref(course, "practice", stateCode, previewDistributionStream(query, stateCode));
  const product = course && practiceHref ? usCatalogueProduct(course) : undefined;
  const [error, setError] = useState("");
  // React state updates after a render, so two taps in the same frame would
  // both see isPending as false. A ref is set synchronously by the first tap,
  // so one deliberate tap starts exactly one checkout request.
  const inFlight = useRef(false);
  const availability = trpc.stripe.getCommercialAvailability.useQuery(undefined, {
    enabled: Boolean(product), staleTime: 30_000, retry: 1,
  });
  const selection = new URLSearchParams({ country: "US" });
  if (stateCode) selection.set("state", stateCode);
  if (query.get("stream") === "water-distribution") {
    selection.set("stream", "water-distribution");
  }
  const { otherSite } = checkoutMarket(courseKey, selection.toString(), true);
  // Only this site's server may verify its saved pass or signed-in session.
  const owned = trpc.stripe.checkAccess.useQuery(
    { examType: courseKey, ...usPassCredentials(otherSite ? undefined : product?.key) },
    { enabled: Boolean(product), retry: false, staleTime: 0, refetchOnMount: "always" },
  );
  const referral = useReferralCheckout(otherSite ? undefined : courseKey, undefined, true);
  const checkout = trpc.stripe.createCheckoutSession.useMutation({
    onSuccess: data => {
      // Leave the guard set while the browser navigates to checkout.
      if (data.url) window.location.assign(data.url);
      else { inFlight.current = false; setError("Checkout could not open. Please try again."); }
    },
    onError: (error, input) => {
      // A referral can also conflict. Only the refreshed check proves ownership.
      if (error?.data?.code === "CONFLICT" && input.productKey === courseKey && !otherSite) void owned.refetch();
      referral.onError(error);
      inFlight.current = false;
      setError("Checkout could not open. Please try again.");
    },
  });
  if (!product || !course || !practiceHref) return null;
  if (!isNovaScotiaCheckoutAllowed(courseKey, jurisdiction)) {
    return <p role="status">This course is outside Nova Scotia’s certification scope. <a href="/pricing?province=NS">View Nova Scotia courses</a></p>;
  }

  const ownership = usPassOwnership(owned);
  if (ownership === "owned") {
    const quiz = !stateCode && source === "us-quiz-offer" ? nyPracticeChoice(courseKey, query) : undefined;
    const target = quiz ? usCourseHref(course, "practice", "NY") : undefined;
    const selection = wastewater && editionReturn(query);
    const regional = neweaStudyGrade(stateCode, query);
    const studyHref = selection && selection.state === stateCode && selection.stream === wastewater
      ? practiceHref + "&grade=" + selection.grade
      : !stateCode && !target && course.examFamily === "us-state" && courseKey !== "us-texas-class-d-water"
      ? course.quizPath
      : withStudyGrade(target ?? practiceHref, courseKey, quiz ?? nyStudyChoice(stateCode, query), regional);
    return <div data-us-purchase={courseKey} data-purchase-status="owned" style={{ marginTop: 18 }}>
      <p style={{ margin: "0 0 10px", color: "#334155" }}><strong>You already have this course pass.</strong> No need to buy it again.</p>
      <a className="us-action us-purchase-button" href={studyHref}>Open {course.displayName}</a>
    </div>;
  }

  if (otherSite) return <div data-us-purchase={courseKey} data-purchase-status="us-site" style={{ marginTop: 18 }}>
    <a className="us-action us-purchase-button" href={otherSite} aria-describedby={describedBy}>
      View pass on the US site · {formatProductPrice(product)}
    </a>
  </div>;

  const listed = availability.data?.products.find(item => item.key === courseKey);
  // Inventory can resolve before identity. Do not briefly sell an already-owned
  // pass while that independent access request is still pending or has failed.
  const status = availability.isLoading ? "loading" : availability.isError ? "error" : !listed ? "unavailable"
    : ownership === "error" ? "access-error" : ownership === "checking" ? "checking-access" : "available";
  const pending = checkout.isPending || inFlight.current;
  const price = referral.price ?? formatProductPrice(product);
  // Inclusions come from this course's own registry entry, so they are true for
  // the course on sale rather than copied from another.
  const inclusions = wastewater ? [
    `${wastewaterPracticeCount} practice questions per edition`,
    ...wastewaterMockInclusions(wastewater, stateCode),
    "86 flashcards, matching games and AI Tutor",
  ] : [
    isSharedUSCourse(courseKey) ? "US practice questions with worked solutions"
      : !availability.isError && listed?.questionCount
        ? `${listed.questionCount.toLocaleString("en-US")} practice questions with worked solutions`
        : "Full practice question bank with worked solutions",
    "Timed mock exam",
    ...(course.flashcardPath ? ["Flashcards"] : []),
    "AI Tutor explanations",
  ];

  return <div data-us-purchase={courseKey} data-purchase-status={status} style={{ marginTop: 18 }}>
    {!compact && <>
      <p style={{ margin: 0, color: "#0F172A", fontSize: 30, fontWeight: 800, lineHeight: 1.2 }}>{price}</p>
      <p style={{ margin: "4px 0 12px", color: "#475569", fontSize: 14 }}>One course · 12 months from successful payment · one-time payment</p>
      <ul style={{ margin: "0 0 14px", paddingLeft: 18, color: "#475569", fontSize: 14, lineHeight: 1.6 }}>
        {inclusions.map(item => <li key={item}>{item}</li>)}
      </ul>
    </>}
    {status === "available" && <USCourseFit courseKey={courseKey} stateCode={visitorState} />}
    {status === "available" && referral.notice}
    <button type="button" className={`us-action us-purchase-button${compact ? " us-purchase-button-wide" : ""}`} disabled={status !== "available" || pending || referral.disabled} aria-busy={pending} aria-describedby={describedBy}
      style={{ maxWidth: "100%", whiteSpace: "normal", opacity: status !== "available" || pending ? 0.6 : 1, cursor: pending ? "wait" : status === "available" ? "pointer" : "not-allowed" }}
      onClick={() => {
        if (status !== "available" || inFlight.current || !referral.ready()) return;
        inFlight.current = true;
        setError("");
        const campaign = wastewater && stateCode === "NY" ? launchCampaign(wastewater) : undefined;
        const candidateState = wastewater ? stateCode : waterPracticeForCourse(stateCode, courseKey)?.state
          ?? sharedWpiCheckoutState(courseKey, stateCode, window.location.host);
        // A state prop can survive a picker change or an ambiguous public URL.
        // Recheck at the tap, including when the browser suppresses Referer.
        const studyState = candidateState && isPublicUSCheckoutContext(new URL(window.location.href), candidateState)
          ? candidateState : undefined;
        checkout.mutate({
          productKey: courseKey,
          ...usPassCredentials(courseKey),
          ...(wastewater ? {} : paidCheckoutContext()),
          ...referral.payload,
          ...(campaign ?? { utmSource: source }),
          ...(studyState ? { studyState } : {}),
        });
      }}>
      {pending ? "Opening checkout…" : referral.action ?? (compact ? "Get this Exam Pass" : `Buy course pass · ${price}`)}
    </button>
    {status === "loading" && <p role="status" style={{ fontSize: 13, marginTop: 8 }}>Checking course availability…</p>}
    {status === "checking-access" && <p role="status" style={{ fontSize: 13, marginTop: 8 }}>Checking existing course access…</p>}
    {status === "access-error" && <p role="alert" style={{ fontSize: 13, marginTop: 8 }}>
      We could not check your existing course access. Please check before buying again.{" "}
      <button type="button" className="us-text-button" onClick={() => void owned.refetch()} style={{ background: "none", border: 0, padding: 0, color: "#1D4ED8", textDecoration: "underline", cursor: "pointer", font: "inherit" }}>
        Check access again
      </button>
    </p>}
    {status === "unavailable" && <p role="status" style={{ fontSize: 13, marginTop: 8 }}>This course pass is not available to buy right now. Your free preview is still open.</p>}
    {status === "error" && <p role="alert" style={{ fontSize: 13, marginTop: 8 }}>
      We could not check whether this course is available.{" "}
      <button type="button" className="us-text-button" onClick={() => void availability.refetch()} style={{ background: "none", border: 0, padding: 0, color: "#1D4ED8", textDecoration: "underline", cursor: "pointer", font: "inherit" }}>
        Try again
      </button>
    </p>}
    {error && <p role="alert" style={{ color: "#B91C1C", fontSize: 14 }}>{error}</p>}
  </div>;
}

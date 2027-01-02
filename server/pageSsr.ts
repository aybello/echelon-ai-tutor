import { QUEBEC_PRACTICE_BANKS, quebecBank, quebecPracticeNote } from "../shared/quebecBanks";
import { publicFaq, publicFaqSchema } from "../shared/publicFaq";
import { OIT_FORMAT, oitPracticeSummary, OWWCO_OIT_URL } from "../shared/ontarioOit";
import { preferUSCourseView } from "../shared/usStudyContext";
import { getCourseSeoContent } from "../shared/courseSeoContent";
import { courseDiscovery } from "../shared/courseDiscovery";
import {
  ELECTRICIAN_309A_EXAM_FACTS, ELECTRICIAN_309A_EXAM_SECTIONS, ELECTRICIAN_309A_EXAM_SOURCE, ELECTRICIAN_309A_FAQ, ELECTRICIAN_309A_FREE_TOOLS,
} from "../shared/electrician309aPage";
import {
  TEXAS_ELECTRICIAN_EXAM_PARTS, TEXAS_ELECTRICIAN_EXAM_SECTIONS, TEXAS_ELECTRICIAN_EXAM_SOURCE, TEXAS_ELECTRICIAN_FAQ, TEXAS_ELECTRICIAN_FREE_TOOLS,
  TEXAS_ELECTRICIAN_LIMITS, TEXAS_ELECTRICIAN_PASS_RATE,
} from "../shared/texasElectricianPage";
import { ELECTRICIAN_309A } from "../shared/electrician309aBlueprint";
import { TEXAS_ELECTRICIAN, TEXAS_ELECTRICIAN_PARTS } from "../shared/texasElectricianBlueprint";
import { buildPricingHref } from "../shared/funnelNavigation";
import { usJournal } from "../shared/operatorJournal";
import { blogPosting } from "../shared/blogPosting";
import { publicDocumentHost } from "./publicDocumentHost";
import { REPLACED_US_COURSES, US_COMMERCIAL_RELEASE_KEYS, getReleasedUSProduct } from "../shared/usCommercialRelease";
import { getCourseByKey } from "../shared/courseRegistry";
import { inventoryDate, operatorCountAnswer, operatorInventory } from "../shared/operatorInventory";
import { formatProductPrice, getActiveIndividualProductByKey, productUnitAmountCents, PRODUCT_STUDY_PATHS, usPricedProduct, type EchelonProduct } from "../shared/products";
import { regionalDiscoverySearch, hostnameFromAuthority, canonicalPage, regionalAlternates, isEmployerPath, marketingRegion, SITE_ORIGINS, siteForHostname, US_DOCUMENTS, US_TEAM_ALIASES } from "../shared/sitePolicy";
import { replaceAppRoot } from "./replaceAppRoot";
/**
 * Server-Side Rendering for Static Public Pages
 *
 * Intercepts static public routes BEFORE the SPA catch-all and injects
 * per-route title, meta description, canonical, robots, H1, structured data,
 * and rich body copy so crawlers and AI models see real content without JS.
 *
 * Routes handled:
 *   /          → Homepage
 *   /pricing   → Pricing
 *   /oit       → Ontario OIT hub
 *   /about     → About
 *   /changelog → Platform updates
 *   /jobs      → Jobs
 *   /blog      → Blog index
 *   /wpi       → WPI hub
 *   /faq       → FAQ
 *   /privacy   → Privacy Policy
 *   /terms     → Terms of Service
 *   /refund    → Refund Policy
 *
 * Blog post routes (/blog/:slug) are handled separately in blogSsr.ts.
 * /llms.txt is served here for AI model discoverability.
 */
import type { Express, Request, Response } from "express";
import { WPI_PAGE_COPY, WPI_OFFICIAL_SOURCES } from "../shared/wpiContent";
import { US_STATE_NAMES } from "../shared/usStateNames";
import { US_COURSES_META, US_STATE_DIRECTORY_META, usCourseDetailHref, usStateSeo } from "../shared/usStateSeo";
import { US_STATE_CONFIGS, US_STREAMS, US_RESEARCH_CHECKED_DATE, getUSProgramCoverage, matchedUSCourses, usLocalExamLabel, independentUSPracticeCourses, resolveUSProgram, usCourseHref, type USStateConfig } from "../shared/usExamRouting";
import { withRoutePreloads } from "./routePreloads";
import { usLocalLevels, usProgramSummary, usRegistrationCheck } from "../shared/usProgramSummary";
import { brandedShell } from "./staticHead";
import { boundedPublicBlogLinks, renderPublicBlogLinks, type PublicBlogLink } from "./publicBlogIndex";
import fs from "fs";
import path from "path";
import {
  COURSE_SEO_PAGES,
  REGION_SEO_PAGES,
  formatCad,
  getCoursesForRegion,
  isQuebecLandingActive,
  type CourseSeoPage,
  type RegionSeoPage,
} from "../shared/seoCatalog";
import {
  INDIVIDUAL_PRICES_CAD,
  TEAM_FLEX_FROM_CENTS,
  TEAMS_ALL_ACCESS_MIN_SEATS,
  TEAMS_ALL_ACCESS_PRICE_CENTS,
  TEAMS_SIX_MONTH_ALL_ACCESS_CENTS,
} from "../shared/pricingCatalogue";
import { INDIVIDUAL_REFUND_SUMMARY, REFUND_CONTACT_EMAIL, TEAM_REFUND_SUMMARY } from "../shared/refundPolicy";

/** Currency-aware price label for a course SEO page (US products sell in USD). */
function formatCoursePrice(course: { priceCAD: number; currency: "cad" | "usd" }): string {
  return course.currency === "usd" ? `US$${(course.priceCAD / 100).toFixed(0)}` : formatCad(course.priceCAD);
}
/** ISO currency code for structured data. */
function courseCurrencyCode(course: { currency: "cad" | "usd" }): string {
  return course.currency === "usd" ? "USD" : "CAD";
}
import {
  EQUIPMENT_REGISTRY,
  type EquipmentDefinition,
} from "../shared/equipmentRegistry";
import { equipmentChecks } from "../shared/equipmentChecks";
import { plantTourPages, selectTourChapter, tourIndexHtml } from "./plantTourPages";
import { getStudyUtilityPageMeta } from "./studyUtilityPageMeta";

const SITE_URL = "https://echeloninstitute.ca";
/** Public SEO pages have no account or purchase data, so they can be safely edge-cached. */
export const PUBLIC_SSR_CACHE_CONTROL = "public, max-age=0, s-maxage=300, stale-while-revalidate=86400";
const DEFAULT_OG_IMAGE =
  "https://d2xsxph8kpxj0f.cloudfront.net/310519663446228701/9KAR7mkGo7x7xavTEeEpiA/og-image-new-NPyJfV6kq45KpTXHZ5UW8N.png";
const PUBLISHER_LOGO =
  "https://d2xsxph8kpxj0f.cloudfront.net/310519663446228701/9KAR7mkGo7x7xavTEeEpiA/favicon-512_1eb3c09e.png";

export interface PageMeta {
  path: string;
  hostname?: string;
  usOnly?: boolean;
  requestPath?: string;
  noStore?: boolean;
  title: string;
  description: string;
  h1: string;
  image?: string;
  sitemapVideo?: string;
  /** Rich body copy for crawlers — plain text paragraphs, H2s, internal links */
  bodyHtml?: string;
  /** Optional JSON-LD schema block (already serialized) */
  jsonLd?: string;
  /** changefreq for sitemap */
  changefreq?: string;
  /** priority for sitemap */
  priority?: string;
}

function buildWebPageJsonLd(meta: PageMeta): string {
  const url = `${SITE_URL}${meta.path}`;
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: meta.title,
    description: meta.description,
    url,
    inLanguage: "en-CA",
    isPartOf: {
      "@type": "WebSite",
      name: "Echelon Institute",
      url: SITE_URL,
    },
    publisher: {
      "@type": "Organization",
      name: "Echelon Institute",
      url: SITE_URL,
      logo: {
        "@type": "ImageObject",
        url: PUBLISHER_LOGO,
      },
    },
  });
}

// These pages are statically rendered. Keep the source date visible even after the live catalogue changes.
const inventory = operatorInventory();
const inventoryAnswer = operatorCountAnswer(inventory, "en");
const usInventory = `As of ${inventoryDate("en")}, US operator banks contained ${inventory.us.toLocaleString("en-US")} practice questions. The shared WPI banks are counted separately.`;

// Only publish shared courses with a US price. Class I drinking water has
// dedicated US courses in place of the corresponding Canadian WPI products.
const sharedUSOffers = COURSE_SEO_PAGES.filter(course => course.regionPath === "/wpi").flatMap(course => {
  const product = usPricedProduct(getActiveIndividualProductByKey(course.courseKey));
  return product ? [{ course, product }] : [];
});

function bankSize(key: string, language: "en" | "fr" = "en"): string {
  const count = inventory.countFor(key);
  if (!count) return "";
  return language === "fr"
    ? ` · ${count.toLocaleString("fr-CA")} questions de pratique au ${inventoryDate("fr")}`
    : ` · ${count.toLocaleString("en-CA")} practice questions in the full bank as of ${inventoryDate("en")}`;
}

const faqRows = publicFaq(inventory, "en");

function buildOrganizationJsonLd(): string {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Echelon Institute",
    url: SITE_URL,
    logo: PUBLISHER_LOGO,
    description:
      "Independent Canadian provider of AI-powered exam preparation for the skilled-trades workforce, starting with water and wastewater, with Canadian courses and supported US preparation.",
    areaServed: [
      { "@type": "Country", name: "Canada" },
      { "@type": "Country", name: "United States", description: "Supported operator exam-preparation courses and jurisdictions only." },
    ],
    sameAs: [
      "https://www.linkedin.com/company/echeloninstitute",
      "https://github.com/aybello/echelon-ai-tutor",
    ],
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer support",
      email: "abello@echeloninstitute.ca",
      availableLanguage: "English",
    },
  });
}

function buildPricingJsonLd(): string {
  const prices = Object.entries(INDIVIDUAL_PRICES_CAD)
    .filter(([key]) => !quebecBank(key))
    .map(([, price]) => price);
  return JSON.stringify([
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: "Pricing — Echelon Institute",
      description:
        "View Echelon Institute's 12-month Individual Exam Passes and team plans for utilities and municipalities.",
      url: `${SITE_URL}/pricing`,
    },
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: "Echelon Institute Individual Exam Pass",
      description:
        "12 months of access from successful payment to one selected water or wastewater operator exam-prep course, including practice questions, flashcards, study notes, mock exams, and AI tutor.",
      brand: {
        "@type": "Brand",
        name: "Echelon Institute",
      },
      offers: {
        "@type": "AggregateOffer",
        lowPrice: String(Math.min(...prices) / 100),
        highPrice: String(Math.max(...prices) / 100),
        offerCount: String(prices.length),
        priceCurrency: "CAD",
        availability: "https://schema.org/InStock",
        url: `${SITE_URL}/pricing`,
      },
    },
  ]);
}

const PRICE_309A = formatCad(INDIVIDUAL_PRICES_CAD["electrician-309a"]);
const LIMITS_309A = "This is an independent study course. It is not affiliated with the Red Seal Program, any apprenticeship authority or CSA. It teaches code principles but does not reproduce or drill Canadian Electrical Code rules and tables. The real exam refers to the code book, so study your own copy as well.";

const TEXAS_ELECTRICIAN_PRODUCT = getReleasedUSProduct(TEXAS_ELECTRICIAN.courseKey)!;
const TEXAS_ELECTRICIAN_PRICE = formatProductPrice(TEXAS_ELECTRICIAN_PRODUCT);
const TEXAS_ELECTRICIAN_PATH = getCourseByKey(TEXAS_ELECTRICIAN.courseKey)!.quizPath;
const TEXAS_ELECTRICIAN_PASS_LINE = `a course pass: ${TEXAS_ELECTRICIAN_PRICE} for 12 months, in one payment. <a href="${SITE_ORIGINS.US}${TEXAS_ELECTRICIAN_PATH}">Try 15 practice questions free</a> first.`;
/** Passes for US trades other than water, for the US pricing page. */
const US_TRADE_PRICES_HTML = `
      <h2>Electrician</h2>
      <p><a href="/courses/${TEXAS_ELECTRICIAN.courseKey}">Texas Journeyman Electrician</a>: ${TEXAS_ELECTRICIAN_PRICE} for 12 months, in one payment.</p>`;
const texasPart = (part: (typeof TEXAS_ELECTRICIAN_PARTS)["knowledge" | "calculations"]) => `${part.name}: ${part.questions} questions in ${part.minutes} minutes`;

/** All static public page metadata */
const BASE_STATIC_PAGE_META: PageMeta[] = [
  {
    path: "/",
    title: "AI-Powered Exam Prep for Skilled Trades | Echelon Institute",
    description:
      "AI-powered exam prep for the skilled-trades workforce, starting with water and wastewater. Canadian courses and supported US preparation, plus Red Seal Construction Electrician preparation (309A in Ontario).",
    h1: "AI-Powered Exam Prep for Skilled Trades",
    jsonLd: buildOrganizationJsonLd(),
    bodyHtml: `
      <h2>Exam Preparation for the Skilled-Trades Workforce</h2>
      <p>Echelon Institute is an independent Canadian provider of AI-powered exam preparation for the skilled-trades workforce, starting with water and wastewater. Explore Canadian operator courses, preparation for supported US jurisdictions, and Red Seal Construction Electrician preparation (309A in Ontario). Availability varies by course and jurisdiction.</p>

      <h2>What's Included</h2>
      <p>${escapeHtml(inventoryAnswer)}</p>
      <p>Course-specific practice questions, flashcards, study notes and mock exams help structure your preparation. Inclusions and question totals vary by course. Check the matching course page for its study tools and the pricing page for paid access terms.</p>

      <h2>Courses Available</h2>
      <p>Echelon covers Ontario OIT and Class 1–4 Water Treatment, Water Distribution and Supply, Wastewater Treatment, and Wastewater Collection. WPI-aligned Class I–IV preparation is also available for Western Canadian candidates and supported US jurisdictions. <a href="${SITE_URL}/electrician-309a">Red Seal Construction Electrician preparation (309A in Ontario)</a> is also available across Canada. Certifying authorities control eligibility, exam content, and certification requirements.</p>

      <ul>${REGION_SEO_PAGES.map(region => `<li><a href="${region.path}">${escapeHtml(region.name)} operator exam prep</a></li>`).join("")}
        ${isQuebecLandingActive() ? '<li><a href="/quebec" lang="fr-CA">Québec – préparation en eau potable</a></li>' : ""}
      </ul>
      <h2>Free to Start</h2>
      <p>Paid courses include 15 free practice questions and 10 AI Tutor messages. OIT learners can also try 50 flashcards and 30 mock-exam questions — no account or credit card required. Full access to a paid course requires an Individual Exam Pass for 12 months from successful payment or, for operator courses, an assigned team licence.</p>

      <h2>Team Plans for Utilities</h2>
      <p>Echelon offers bulk seat pricing for utilities, municipalities, and training organizations. Team plans include a shared admin dashboard and volume discounts. Contact us at <a href="mailto:abello@echeloninstitute.ca">abello@echeloninstitute.ca</a> or visit <a href="${SITE_URL}/pricing">our pricing page</a> to learn more.</p>

      <h2>Study Resources</h2>
      <p><a href="/plant-tours">Explore 22 narrated 3D plant tours</a> from all 10 Canadian provinces.</p>
      <p>The <a href="${SITE_URL}/guides">Echelon Process Guides</a> cover water treatment, distribution systems, wastewater treatment, collection, pumping, instrumentation and chemical feed through interactive diagrams and topic-linked practice. The <a href="${SITE_URL}/blog">Echelon blog</a> publishes in-depth certification guides for every province.</p>
    `,
  },
  {
    path: "/electrician-309a",
    title: "Red Seal Electrician Exam Prep (309A in Ontario) | Echelon Institute",
    description: `Prepare for the Red Seal Construction Electrician exam, known as 309A in Ontario. Try 15 practice questions free, then get full practice, timed mock exams, flashcards and notes for ${PRICE_309A}.`,
    h1: "Red Seal Construction Electrician Exam Prep (309A in Ontario)",
    changefreq: "weekly",
    priority: "0.9",
    bodyHtml: `
      <h2>Start With 15 Free Questions</h2>
      <p>Try 15 practice questions, 10 AI Tutor messages, the study notes and the formula sheet with no account or credit card.</p>
      <h2>What the Pass Adds</h2>
      <p>${PRICE_309A} for 12 months, in one payment, for one learner. It adds the rest of the practice questions, timed mock exams, circuit drawings, written flashcards and games.</p>
      <h2>Mock Exams Built Like the Real One</h2>
      <p>Each mock has 100 questions, a four-hour limit and a 70% pass mark. It follows the question count that the Red Seal Program publishes for each of the 28 tasks. Mock questions are kept separate from practice.</p>
      <h2>What This Course Does Not Cover</h2>
      <p>${LIMITS_309A}</p>
      <p><a href="${SITE_URL}/courses/electrician-309a">See the full course page</a>.</p>
    `,
  },
  {
    path: "/electrician-309a-mock",
    title: "Red Seal Electrician Mock Exam | Echelon Institute",
    description: "A 100-question Red Seal Construction Electrician mock exam with a four-hour limit, weighted to the published Red Seal task counts. Included with the course pass.",
    h1: "Red Seal Construction Electrician Mock Exam",
    changefreq: "weekly",
    priority: "0.8",
    bodyHtml: `
      <h2>Weighted to the Published Task Counts</h2>
      <p>Each mock draws 100 original questions using the number the Red Seal Program publishes for each of the 28 tasks. You have four hours, question flags and results for each section. The pass mark is 70%.</p>
      <h2>Included With the Course Pass</h2>
      <p>The mock exam needs a course pass: ${PRICE_309A} for 12 months, in one payment. <a href="${SITE_URL}/electrician-309a">Try 15 practice questions free</a> first.</p>
      <p>${LIMITS_309A}</p>
    `,
  },
  {
    path: "/electrician-309a-flashcards",
    title: "Red Seal Electrician Flashcards | Echelon Institute",
    description: "Written flashcards for the Red Seal Construction Electrician exam, organized by exam section. Included with the course pass.",
    h1: "Red Seal Construction Electrician Flashcards",
    changefreq: "weekly",
    priority: "0.8",
    bodyHtml: `
      <h2>Review Each Section of the Exam</h2>
      <p>Review occupational skills, distribution and services, wiring systems, motors and controls, and signalling and communications with short written cards.</p>
      <h2>Included With the Course Pass</h2>
      <p>Flashcards need a course pass: ${PRICE_309A} for 12 months, in one payment. <a href="${SITE_URL}/electrician-309a">Try 15 practice questions free</a> first.</p>
    `,
  },
  {
    path: "/electrician-309a-formulas",
    title: "Red Seal Electrician Formula Sheet | Echelon Institute",
    description: "Free formula sheet for the Red Seal Construction Electrician exam: Ohm's law, power, three-phase, transformer, motor and voltage drop formulas.",
    h1: "Red Seal Construction Electrician Formula Sheet",
    changefreq: "monthly",
    priority: "0.7",
    bodyHtml: `
      <h2>Formulas for the Exam</h2>
      <p>Review Ohm's law, power, power factor, three-phase line and phase values, transformer ratios, motor speed and voltage drop. The sheet separates the formulas the Red Seal exam supplies from the ones to learn.</p>
      <p><a href="${SITE_URL}/electrician-309a">Practise 15 questions free</a>.</p>
    `,
  },
  {
    path: TEXAS_ELECTRICIAN_PATH, usOnly: true,
    title: "Texas Journeyman Electrician Practice Questions | Echelon Institute",
    description: `Practice for the Texas Journeyman Electrician exam on the 2026 code. Try 15 questions free, then get 500 practice questions, two timed mock exams and flashcards for ${TEXAS_ELECTRICIAN_PRICE}.`,
    h1: "Texas Journeyman Electrician Practice Questions",
    changefreq: "weekly",
    priority: "0.9",
    bodyHtml: `
      <h2>Start With 15 Free Questions</h2>
      <p>Try 15 practice questions, 10 AI Tutor messages, the study notes and the formula sheet with no account or credit card.</p>
      <h2>What the Pass Adds</h2>
      <p>${TEXAS_ELECTRICIAN_PRICE} for 12 months, in one payment, for one learner. It adds the rest of the 500 practice questions, timed mock exams for both parts, written flashcards and games.</p>
      <h2>What This Course Does Not Cover</h2>
      <p>${escapeHtml(TEXAS_ELECTRICIAN_LIMITS)}</p>
      <p><a href="${SITE_ORIGINS.US}/courses/${TEXAS_ELECTRICIAN.courseKey}">See the full course page</a>.</p>
    `,
  },
  {
    path: `${TEXAS_ELECTRICIAN_PATH}-mock`, usOnly: true,
    title: "Texas Journeyman Electrician Mock Exams | Echelon Institute",
    description: "Timed mock exams for both parts of the Texas Journeyman Electrician exam, NEC Knowledge and Calculations, matched to the published question counts.",
    h1: "Texas Journeyman Electrician Mock Exams",
    changefreq: "weekly",
    priority: "0.8",
    bodyHtml: `
      <h2>Two Parts, Two Clocks</h2>
      <p>${texasPart(TEXAS_ELECTRICIAN_PARTS.knowledge)}. ${texasPart(TEXAS_ELECTRICIAN_PARTS.calculations)}. You need ${TEXAS_ELECTRICIAN.passMarkPercent}% on each part, so each one has its own mock exam, timer and score.</p>
      <p>As on the real exam, a few questions in each part are not scored. Results show a score for each topic on the outline.</p>
      <h2>Included With the Course Pass</h2>
      <p>The mock exams need ${TEXAS_ELECTRICIAN_PASS_LINE}</p>
    `,
  },
  {
    path: `${TEXAS_ELECTRICIAN_PATH}-flashcards`, usOnly: true,
    title: "Texas Journeyman Electrician Flashcards | Echelon Institute",
    description: "Written flashcards for the Texas Journeyman Electrician exam, organized by the 10 topics on the outline. Included with the course pass.",
    h1: "Texas Journeyman Electrician Flashcards",
    changefreq: "weekly",
    priority: "0.8",
    bodyHtml: `
      <h2>Review Each Topic on the Outline</h2>
      <p>Review services, feeders, branch circuits, wiring methods, equipment, motors, special occupancies and renewable energy with short written cards. Each card names the code section to look up.</p>
      <h2>Included With the Course Pass</h2>
      <p>Flashcards need ${TEXAS_ELECTRICIAN_PASS_LINE}</p>
    `,
  },
  {
    path: `${TEXAS_ELECTRICIAN_PATH}-formulas`, usOnly: true,
    title: "Texas Journeyman Electrician Formula Sheet | Echelon Institute",
    description: "Free formula sheet for the Texas Journeyman Electrician Calculations exam: dwelling loads, voltage drop, motors, box fill, conduit fill and transformers.",
    h1: "Texas Journeyman Electrician Formula Sheet",
    changefreq: "monthly",
    priority: "0.7",
    bodyHtml: `
      <h2>Formulas for the Calculations Exam</h2>
      <p>Review power, three-phase, dwelling loads, voltage drop, conductor sizing, motors, transformers, box fill and raceway fill, each with a worked example. The sheet names the code section or table to open for the values you look up.</p>
      <p><a href="${SITE_ORIGINS.US}${TEXAS_ELECTRICIAN_PATH}">Practice 15 questions free</a>.</p>
    `,
  },
  {
    path: "/machinist-429a",
    title: "Free 429A / Red Seal Machinist Course | Echelon Institute",
    description: "Eight study lessons, 115 original practice questions and a separate 135-question four-hour mock. Free, with no account or checkout.",
    h1: "Free Ontario 429A Machinist Course",
    changefreq: "monthly",
    priority: "0.7",
    bodyHtml: `
      <h2>What You Get</h2>
      <p>Eight study lessons, 115 original practice questions, flashcards and a separate 135-question mock exam with a four-hour limit. Everything is free and opens without an account.</p>
      <h2>Independent Preparation</h2>
      <p>Echelon writes its own questions. This course is not affiliated with Skilled Trades Ontario or the Red Seal Program. Confirm your eligibility, fees and booking with Skilled Trades Ontario.</p>
    `,
  },
  {
    path: "/guides",
    title: "Interactive Process Guides for Water Operators | Echelon Institute",
    description:
      "Explore interactive drinking water, wastewater, distribution, collection, pumping, instrumentation and chemical feed guides. Save progress and practise each topic for your operator exam.",
    h1: "Interactive Process Guides for Water and Wastewater Operators",
    changefreq: "monthly",
    jsonLd: buildWebPageJsonLd({
      path: "/guides",
      title:
        "Interactive Process Guides for Water Operators | Echelon Institute",
      description:
        "Interactive technical learning guides for water and wastewater operator certification.",
      h1: "Interactive Process Guides for Water and Wastewater Operators",
    }),
    bodyHtml: `
      <h2>Understand the System, Then Practise the Exam</h2>
      <p>Echelon Process Guides connect treatment flow, equipment behaviour and operator decisions to certification practice. Each guide follows one repeatable learning loop: see the system, understand the process, operate the equipment, remember the exam points and prove the topic through practice questions.</p>

      <h2>Seven Interactive Technical Guides</h2>
      <p>Explore <a href="${SITE_URL}/process">Drinking Water Treatment</a>, <a href="${SITE_URL}/wastewater">Wastewater Treatment</a>, <a href="${SITE_URL}/distribution-guide">Water Distribution</a>, <a href="${SITE_URL}/collection-guide">Wastewater Collection</a>, <a href="${SITE_URL}/pumping">Pumping Systems</a>, <a href="${SITE_URL}/instrumentation">Process Control and Instrumentation</a>, and the <a href="${SITE_URL}/chem-calc">Chemical Feed Calculator</a>.</p>

      <h2>Built Around Operator Decisions</h2>
      <p>The guides visualize the variables operators manage in the field: turbidity, disinfectant residual, BOD, TSS, dissolved oxygen, system pressure, flow, head, efficiency, NPSH, process variable, setpoint and controller output.</p>

      <h2>Connected to Certification Practice</h2>
      <p>Select Ontario or WPI/ABC and your certification level inside any guide. Echelon links the current process topic to the matching practice course so learning and exam preparation stay connected.</p>

      <h2>Progress and Bookmarks</h2>
      <p>Guide progress, the last topic visited and bookmarks are saved automatically on the learner's device. Utilities can use Echelon Teams to connect operator learning activity with readiness and topic-level performance.</p>
    `,
  },
  {
    path: "/pricing",
    title: "Pricing — Echelon Institute | Water Operator Exam Prep Plans",
    description:
      `View 12-month Individual Exam Passes from ${formatCad(INDIVIDUAL_PRICES_CAD.oit)} to ${formatCad(INDIVIDUAL_PRICES_CAD["class4-water"])} and team plans for utilities and municipalities.`,
    h1: "Simple, Transparent Pricing for Every Operator",
    jsonLd: buildPricingJsonLd(),
    bodyHtml: `
      <h2>Try 15 Questions Free</h2>
      <p>Every course starts with 15 free questions so you can check the question format and explanations before purchasing. No account or credit card is required. <a href="${SITE_URL}/quiz">Try Water OIT</a> or <a href="${SITE_URL}/oit-ww">try Wastewater OIT</a>.</p>

      <h2>Individual Exam Passes — Ontario</h2>
      <p>Each pass is for one named learner, one selected course, and 12 months of access from successful payment. Prices are in Canadian dollars; applicable taxes are added at checkout.</p>
      <table>
        <thead><tr><th>Course</th><th>Price</th><th>Access</th></tr></thead>
        <tbody>
          <tr><td>Ontario OIT — Water or Wastewater</td><td>${formatCad(INDIVIDUAL_PRICES_CAD.oit)}</td><td>12 months</td></tr>
          <tr><td>Ontario Class 1 — any stream</td><td>${formatCad(INDIVIDUAL_PRICES_CAD["class1-water"])}</td><td>12 months</td></tr>
          <tr><td>Ontario Class 2 — any stream, or Water Quality Analyst</td><td>${formatCad(INDIVIDUAL_PRICES_CAD["class2-water"])}</td><td>12 months</td></tr>
          <tr><td>Ontario Class 3 — any stream</td><td>${formatCad(INDIVIDUAL_PRICES_CAD["class3-water"])}</td><td>12 months</td></tr>
          <tr><td>Ontario Class 4 — any stream</td><td>${formatCad(INDIVIDUAL_PRICES_CAD["class4-water"])}</td><td>12 months</td></tr>
          <tr><td><a href="${SITE_URL}/courses/electrician-309a">Red Seal Construction Electrician</a></td><td>${PRICE_309A}</td><td>12 months</td></tr>
        </tbody>
      </table>
      <p><a href="${SITE_URL}/canada/ontario">Browse every Ontario course</a>.</p>

      <h2>Individual Exam Passes — WPI-Aligned Courses</h2>
      <p>These courses support WPI-aligned treatment, wastewater, distribution, and collection exams. Candidates must confirm local eligibility and exam requirements with their certifying authority.</p>
      <table>
        <thead><tr><th>Course level</th><th>Price</th><th>Access</th></tr></thead>
        <tbody>
          <tr><td>Class I — any WPI stream</td><td>${formatCad(INDIVIDUAL_PRICES_CAD["wpi-class1-water"])}</td><td>12 months</td></tr>
          <tr><td>Class II — any WPI stream</td><td>${formatCad(INDIVIDUAL_PRICES_CAD["wpi-class2-water"])}</td><td>12 months</td></tr>
          <tr><td>Class III — any WPI stream</td><td>${formatCad(INDIVIDUAL_PRICES_CAD["wpi-class3-water"])}</td><td>12 months</td></tr>
          <tr><td>Class IV — any WPI stream</td><td>${formatCad(INDIVIDUAL_PRICES_CAD["wpi-class4-water"])}</td><td>12 months</td></tr>
        </tbody>
      </table>
      <p><a href="${SITE_URL}/wpi">Browse WPI-aligned courses</a>.</p>

      <h2>What Every Plan Includes</h2>
      <p>Paid passes include course-specific practice questions and study tools. Question counts, flashcards, notes and other resources vary by course. See the course page for the exact included tools and practice-exam settings.</p>

      <h2>Team Plans for Utilities and Municipalities</h2>
      <p>Echelon offers three team plans for utilities, municipalities, training organizations, and Indigenous water authorities. All include named-operator accounts, a shared manager dashboard, progress reporting, and volume discounts.</p>

      <h3>Teams Flex</h3>
      <p>Each named operator gets 6 months of access to one released certification course from activation. Teams Flex is a one-time purchase with no five-seat minimum and starts at ${formatCad(TEAM_FLEX_FROM_CENTS)} per operator for Ontario OIT. It is best for a specific upcoming exam or a cohort studying different certifications.</p>

      <h3>Teams 6-Month</h3>
      <p>All four streams cost ${formatCad(TEAMS_SIX_MONTH_ALL_ACCESS_CENTS)} per operator for six months. This subscription requires at least ${TEAMS_ALL_ACCESS_MIN_SEATS} operators and renews every six months until cancelled.</p>

      <h3>Teams Annual</h3>
      <p>New annual plans start at CA$449 per operator for one stream, or All Streams for ${formatCad(TEAMS_ALL_ACCESS_PRICE_CENTS)} per operator per year. Annual plans require at least ${TEAMS_ALL_ACCESS_MIN_SEATS} operators and renew yearly until cancelled. Existing annual subscribers keep their contracted price. <a href="${SITE_URL}/teams">Review Echelon Teams</a> or contact <a href="mailto:abello@echeloninstitute.ca">abello@echeloninstitute.ca</a>.</p>

      <h3>Graduated Volume Discounts</h3>
      <p>Seats 1–9 are list price; seats 10–24 receive 10% off; seats 25–49 receive 15% off; and seats 50 or more receive 20% off. Discounts apply by seat band rather than retroactively to every seat.</p>

      <h2>Free Access</h2>
      <p>Every course includes 15 free practice questions and 10 AI Tutor messages. The OIT preview also includes 50 flashcards and 30 mock-exam questions — no account or credit card required. Visit the <a href="${SITE_URL}/oit">Ontario OIT hub</a> to begin immediately.</p>

      <h2>Refund Policy</h2>
      <p>${INDIVIDUAL_REFUND_SUMMARY} ${TEAM_REFUND_SUMMARY} Read the full <a href="${SITE_URL}/refund">refund policy</a> for all eligibility terms.</p>
    `,
  },
  {
    path: "/oit",
    title: "Ontario OIT Exam Prep — Free Practice | Echelon Institute",
    description:
      `Ontario Operator-in-Training exam preparation for water and wastewater. Start with 15 free questions; a 12-month pass for one selected OIT course is ${formatCad(INDIVIDUAL_PRICES_CAD.oit)}.`,
    h1: "Ontario OIT Exam Prep for Water and Wastewater",
    changefreq: "weekly",
    priority: "0.9",
    jsonLd: buildWebPageJsonLd({
      path: "/oit",
      title: "Ontario OIT Exam Prep — Free Practice | Echelon Institute",
      description:
        "Ontario Operator-in-Training exam preparation with free Water and Wastewater previews, flashcards, mock exams, formulas, and process guides.",
      h1: "Ontario OIT Exam Prep for Water and Wastewater",
    }),
    bodyHtml: `
      <h2>Choose Your Ontario OIT Stream</h2>
      <p>The Operator-in-Training certificate is the entry-level route into regulated water and wastewater operations in Ontario. Echelon provides separate preparation for Water Treatment and Distribution, and for Wastewater Treatment and Collection.</p>

      <h2>Start Free — No Account or Credit Card</h2>
      <ul>
        <li><a href="${SITE_URL}/quiz">Try 15 Water OIT questions</a>${bankSize("oit")}.</li>
        <li><a href="${SITE_URL}/oit-ww">Try 15 Wastewater OIT questions</a>${bankSize("oit-ww")}.</li>
      </ul>

      <h2>One Selected OIT Course for ${formatCad(INDIVIDUAL_PRICES_CAD.oit)}</h2>
      <p>A paid Exam Pass provides 12 months of access from successful payment for one named learner and includes the selected question bank, 400+ flashcards with progress tracking, a timed mock exam, AI Tutor explanations, process guides, formula sheets, and math practice.</p>
      <ul>
        <li><a href="${SITE_URL}/oit-water-flashcards">Water OIT flashcards</a> and <a href="${SITE_URL}/oit-ww-flashcards">Wastewater OIT flashcards</a></li>
        <li><a href="${SITE_URL}/oit-mock">Water OIT mock exam</a> and <a href="${SITE_URL}/oit-ww-mock">Wastewater OIT mock exam</a></li>
        <li><a href="${SITE_URL}/formulas">Formula sheets</a>, <a href="${SITE_URL}/math-practice">math practice</a>, and <a href="${SITE_URL}/guides">interactive process guides</a></li>
      </ul>
      <p><a href="${SITE_URL}/pricing">Review all pricing</a> or <a href="${SITE_URL}/canada/ontario">browse every Ontario course</a>.</p>

      <h2>${OIT_FORMAT.en.question}</h2>
      <p>${oitPracticeSummary()}</p>
      <p>${OIT_FORMAT.en.official} Confirm current rules on the <a href="${OWWCO_OIT_URL}" rel="noopener">OWWCO website</a>. Echelon Institute is an independent exam-preparation provider and is not affiliated with or endorsed by OWWCO or the Ontario Ministry of the Environment, Conservation and Parks.</p>
    `,
  },
  {
    path: "/about",
    title: "About — Echelon Institute",
    description:
      "Meet Echelon Institute founder Ay Bello, MEng, and see how we build and review exam preparation for water and wastewater operators and skilled trades.",
    h1: "About Echelon Institute",
    jsonLd: buildWebPageJsonLd({
      path: "/about",
      title: "About — Echelon Institute",
      description:
        "Meet Echelon Institute founder Ay Bello, MEng, and see how we build and review exam preparation for water and wastewater operators and skilled trades.",
      h1: "About Echelon Institute",
    }),
    bodyHtml: `
      <h2>Our founder</h2>
      <p>In 2025, Ay Bello, MEng, saw that operators preparing for certification had few ways to see inside the equipment they use. He founded Echelon Institute to help them explore those processes. Echelon launched in Ontario in 2026 with practice questions for operators-in-training.</p>
      <p>Ay holds a Master of Engineering in Engineering Management from the University of Ottawa.</p>

      <h2>How we build and review courses</h2>
      <p>We use published exam outlines to guide course topics, check questions and explanations, and review issues learners report. See <a href="${SITE_URL}/changelog">platform updates</a> for new courses, study tools and fixes.</p>
      <p>Follow the flow through a circular clarifier in the <a href="${SITE_URL}/equipment-lab#clarifier">Equipment Lab</a> or try the <a href="${SITE_URL}/quiz">free Ontario Water OIT preview</a> with 15 practice questions and 10 AI Tutor messages.</p>

      <h2>What you can study</h2>
      <p>Find water and wastewater exam preparation for <a href="${SITE_URL}/#find-course">Canada</a>, <a href="${SITE_URL}/quebec#qc-certificats">Québec in French</a> and <a href="${SITE_URL}/us/states">supported US states</a>. Explore the <a href="${SITE_URL}/career">operator career map</a> and <a href="${SITE_URL}/continuing-education">continuing education courses</a>.</p>
      <p>Trades learners can prepare for the <a href="${SITE_URL}/electrician-309a">Red Seal Construction Electrician</a> exam and practise for free with <a href="${SITE_URL}/machinist-429a">Machinist 429A</a> questions and mock exams.</p>
      <p>Echelon is an independent exam preparation provider. Confirm current requirements with your certifying authority and check <a href="${SITE_URL}/pricing">current pricing and terms</a>.</p>

      <h2>Contact Us</h2>
      <p>Questions about Echelon? Reach us at <a href="mailto:abello@echeloninstitute.ca">abello@echeloninstitute.ca</a>. For team and organizational inquiries, visit <a href="${SITE_URL}/teams">team training</a>.</p>
    `,
  },
  {
    path: "/plant-tours",
    title: "3D Canadian Plant Tours | Echelon Institute",
    description: "Explore 22 narrated 3D tours of drinking water and wastewater treatment across Canada's 10 provinces. Independent educational illustrations with English audio.",
    h1: "3D Canadian plant tours",
    bodyHtml: `
      <p>Explore 22 independent 3D illustrations of drinking water and wastewater treatment across all 10 Canadian provinces. Each tour includes English narration.</p>
      <h2>Follow a treatment process</h2>
      <p>See how Saskatoon recovers fertilizer, how Calgary supplies cooling water to a power plant and how Québec City turns organic waste and sewage sludge into renewable gas.</p>
      ${tourIndexHtml(escapeHtml)}
      <p>Enable JavaScript to explore the gallery. You can also study individual machines in the <a href="/equipment-lab">Equipment Lab</a> or browse the <a href="/guides">process guides</a>.</p>
    `,
  },
  {
    path: "/changelog",
    title: "Platform updates — Echelon Institute",
    description: "Search Echelon Institute’s release notes for new courses, changes to study tools and bug fixes.",
    h1: "Platform updates",
    bodyHtml: `
      <p>Browse new courses, changes to study tools and bug fixes from Echelon Institute. Enable JavaScript to search the latest release notes.</p>
      <p>Older entries may describe retired products or prices. <a href="${SITE_URL}/pricing">See current pricing and terms</a>.</p>
      <p><a href="${SITE_URL}/about">About Echelon Institute</a></p>
    `,
  },
  {
    path: "/jobs",
    title: "Water & Wastewater Operator Jobs in Canada | Echelon Institute",
    description:
      "Search Canadian water and wastewater jobs by role, employer, city and province. Check the original posting for requirements and how to apply.",
    h1: "Water & Wastewater Operator Jobs in Canada",
    jsonLd: JSON.stringify({
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "Water & Wastewater Operator Jobs in Canada",
      url: `${SITE_URL}/jobs`,
      publisher: { "@type": "Organization", name: "Echelon Institute", url: SITE_URL },
    }),
    bodyHtml: `
      <h2>Search for an operator role</h2>
      <p>Enable JavaScript to search Canadian job postings by title, employer, city or region. Filter by province and check the board’s update status. Coverage varies by source.</p>
      <p>Echelon lists opportunities from other employers. Confirm requirements and deadlines on the original posting. You can also check <a href="https://www.canada.ca/en/services/jobs.html">Canada.ca</a> and the <a href="https://cwra.org/job-board/">CWRA job board</a>.</p>
      <h2>Plan your next step</h2>
      <p>Compare provincial certification requirements on the <a href="${SITE_URL}/career">operator career map</a> or <a href="${SITE_URL}/#find-course">find an exam preparation course</a>.</p>
    `,
  },
  {
    path: "/blog",
    title: "Water Operator Certification & Workforce Blog | Echelon Institute",
    description:
      "Official-source-backed water and wastewater certification guides, exam preparation, career advice, and municipal workforce resources for Canada and WPI-aligned US jurisdictions.",
    h1: "Operator Certification, Careers & Workforce Readiness",
    jsonLd: JSON.stringify({
      "@context": "https://schema.org",
      "@type": "Blog",
      name: "Echelon Institute Blog",
      description:
        "Official-source-backed certification, exam preparation, career, and utility workforce guides for water and wastewater operators and managers.",
      url: `${SITE_URL}/blog`,
      publisher: {
        "@type": "Organization",
        name: "Echelon Institute",
        url: SITE_URL,
        logo: { "@type": "ImageObject", url: PUBLISHER_LOGO },
      },
    }),
    bodyHtml: `
      <h2>Guides for Operators</h2>
      <p>Echelon publishes source-backed certification, exam preparation, and career guides for Canadian operators and candidates in WPI-aligned US jurisdictions. Local coverage varies, so every regulatory article identifies its jurisdiction, sources, review date, and technical-review status.</p>

      <h2>Resources for Utilities and Municipalities</h2>
      <p>Training managers can use Echelon's workforce-readiness articles to evaluate operator programs, launch certification cohorts, support learners, and measure outcomes responsibly. Visit <a href="${SITE_URL}/teams">Echelon for Teams</a> for institutional onboarding and manager reporting.</p>

      <h2>Featured Articles</h2>
      <ul>
        <li><a href="${SITE_URL}/blog/how-to-pass-ontario-oit-water-exam">How to Pass the Ontario OIT Water Exam</a></li>
        <li><a href="${SITE_URL}/blog/how-to-become-water-wastewater-operator-ontario">How to Become a Water or Wastewater Operator in Ontario</a></li>
        <li><a href="${SITE_URL}/blog/ontario-oit-exam-eligibility-format-fees-study-plan">Ontario OIT Exam: Eligibility, Format, Fees and Study Plan</a></li>
        <li><a href="${SITE_URL}/blog/class-1-water-treatment-practice-questions-study-guide">Class 1 Water Treatment Practice Questions and Study Guide</a></li>
        <li><a href="${SITE_URL}/blog/class-1-wastewater-treatment-practice-questions-study-guide">Class 1 Wastewater Treatment Practice Questions and Study Guide</a></li>
        <li><a href="${SITE_URL}/blog/how-long-study-water-operator-certification-exam">How Long Should You Study for an Operator Exam?</a></li>
        <li><a href="${SITE_URL}/blog/water-operator-certification-reciprocity-canada">Water Operator Certification Reciprocity Across Canada</a></li>
        <li><a href="${SITE_URL}/blog/utilities-build-certification-ready-operator-workforce">How Utilities Can Build a Certification-Ready Workforce</a></li>
        <li><a href="${SITE_URL}/blog/water-operator-training-programs-municipal-manager-checklist">Water Operator Training Programs: Manager Checklist</a></li>
        <li><a href="${SITE_URL}/blog/water-operator-salary-canada-by-province-2026">Water Operator Salary in Canada by Province (2026)</a></li>
        <li><a href="${SITE_URL}/blog/ontario-water-operator-exam-math-formulas-cheat-sheet">Ontario Water Operator Exam Math Formulas Cheat Sheet</a></li>
        <li><a href="${SITE_URL}/blog/water-treatment-chlorination-guide-ontario-operators">Water Treatment Chlorination Guide for Ontario Operators</a></li>
        <li><a href="${SITE_URL}/blog/ontario-class-1-vs-class-2-water-operator-differences">Ontario Class 1 vs Class 2 Water Operator: Key Differences</a></li>
        <li><a href="${SITE_URL}/blog/owwco-wastewater-operator-certification-ontario-guide">OWWCO Wastewater Operator Certification Ontario Guide</a></li>
        <li><a href="${SITE_URL}/blog/canadian-water-operator-certification-by-province">Canadian Water Operator Certification by Province</a></li>
        <li><a href="${SITE_URL}/blog/bc-water-operator-certification-guide">BC Water Operator Certification Guide (EOCP)</a></li>
        <li><a href="${SITE_URL}/blog/eocp-exam-study-tips-bc">EOCP Exam Study Tips for BC Operators</a></li>
        <li><a href="${SITE_URL}/blog/alberta-water-operator-certification-guide">Alberta Water Operator Certification Guide</a></li>
        <li><a href="${SITE_URL}/blog/awwoa-level-1-exam-prep-alberta">Alberta Level I Operator Exam Prep</a></li>
        <li><a href="${SITE_URL}/blog/manitoba-water-operator-certification-guide">Manitoba Water Operator Certification Guide</a></li>
        <li><a href="${SITE_URL}/blog/saskatchewan-water-operator-certification-guide">Saskatchewan Water Operator Certification Guide</a></li>
      </ul>

      <h2>Start Practising</h2>
      <p>Ready to study? <a href="${SITE_URL}/">Start with free practice questions</a> on any course — no account required. Purchase the selected course's 12-month Exam Pass for full access to its question bank, flashcards, mock exams, and AI tutor.</p>
    `,
  },
  {
    path: "/wpi",
    title: WPI_PAGE_COPY.title,
    description: WPI_PAGE_COPY.description,
    h1: WPI_PAGE_COPY.heading,
    bodyHtml: `
      <h2>Water Professionals International</h2><p>${escapeHtml(WPI_PAGE_COPY.identity)}</p>
      <h2>Ontario Also Uses WPI Examinations</h2><p>${escapeHtml(WPI_PAGE_COPY.ontario)}</p>
      <h2>Confirm Your Jurisdiction and Exam Version</h2><p>${escapeHtml(WPI_PAGE_COPY.version)}</p>
      <p><a href="${WPI_OFFICIAL_SOURCES.wpi}">WPI ABC Testing</a> · <a href="${WPI_OFFICIAL_SOURCES.ontario}">OWWCO exam preparation</a> · <a href="${WPI_OFFICIAL_SOURCES.criteria}">WPI exam criteria</a> · <a href="${WPI_OFFICIAL_SOURCES.eocp}">EOCP exam update</a></p>
      <h2>Choose an Echelon Preparation Course</h2>
      <p>As of ${inventoryDate("en")}, Echelon’s WPI-aligned banks included ${inventory.western.toLocaleString("en-CA")} practice questions across all four streams.</p>
      <p>Browse Water Treatment, Wastewater Treatment, Water Distribution and Wastewater Collection at Class I to IV. Every course offers 15 free practice questions. A selected Individual Exam Pass provides 12 months from successful payment.</p>
      <ul>${COURSE_SEO_PAGES.filter(course => course.regionPath === "/wpi").map(course => `<li><a href="${course.quizPath}">${escapeHtml(course.displayName)}</a></li>`).join("")}</ul>
      <p><a href="/canada/ontario">Ontario course catalogue</a> · <a href="/pricing">Individual Exam Passes</a></p>
      <h2>Independent Preparation</h2><p>${escapeHtml(WPI_PAGE_COPY.independence)}</p>
    `,
  },
  {
    path: "/faq",
    title: "FAQ — Echelon Institute | Skilled Trades Exam Prep Questions",
    description:
      "Questions about Echelon's AI-powered exam prep for skilled trades, starting with water and wastewater: Canadian courses, supported US preparation and Red Seal Construction Electrician preparation (309A in Ontario).",
    h1: "Frequently Asked Questions",
    jsonLd: JSON.stringify(publicFaqSchema(faqRows)),
    bodyHtml: `
      ${faqRows.map(({ question, answer, source }) => `<h2>${escapeHtml(question)}</h2><p>${escapeHtml(answer)}</p>${source ? `<a href="${source}">Check OWWCO’s official exam requirements</a>` : ""}`).join("\n")}
      <p><a href="/pricing">View pricing</a> · <a href="/teams">Team training</a> · <a href="/terms">Terms</a> · <a href="mailto:abello@echeloninstitute.ca">Email Echelon</a></p>
    `,
  },
  {
    path: "/privacy",
    title: "Privacy Policy | Echelon Institute",
    description:
      "Read Echelon Institute's privacy policy. Learn how we collect, use, and protect your personal information in compliance with Canadian privacy law (PIPEDA).",
    h1: "Privacy Policy",
    jsonLd: buildWebPageJsonLd({
      path: "/privacy",
      title: "Privacy Policy | Echelon Institute",
      description:
        "Echelon Institute's privacy policy under Canadian law (PIPEDA).",
      h1: "Privacy Policy",
    }),
    bodyHtml: `
      <h2>Your Privacy Matters</h2>
      <p>Echelon Institute is committed to protecting your personal information in compliance with the Personal Information Protection and Electronic Documents Act (PIPEDA) and applicable Canadian provincial privacy laws.</p>
      <h2 id="advertising-measurement">Google Ads Measurement and Controls</h2>
      <p>Google Ads measurement starts automatically on approved public pages and for verified purchases, without an on-page permission prompt. Our regional Google consent defaults permit advertising cookies in Canada except Quebec, and in the United States. All other regions, including the EEA, UK and Switzerland, and Quebec retain denied advertising-storage and advertising-user-data defaults with limited cookieless signals. Browsing or a measurement switch does not grant regional cookie permission. You can turn measurement off in this page's browser controls without losing study access. Existing refusals, unreadable preferences and browser privacy opt-out signals prevent our Google tag from loading.</p>
      <p>Google may receive browser, device and network information, including an IP address, and process data outside Canada. Our event payloads exclude customer contact details, access tokens, raw payment-session URLs and private learner activity. Public URLs retain only approved route templates and bounded Google ad-click identifiers. Configured purchase measurement contains the actual amount, currency and a non-personal one-way order identifier. We do not enable enhanced conversions or personalized advertising. Read <a href="https://policies.google.com/privacy">Google's Privacy Policy</a>.</p>
      <h2>Contact</h2>
      <p>For privacy-related inquiries, contact <a href="mailto:abello@echeloninstitute.ca">abello@echeloninstitute.ca</a>. Return to the <a href="${SITE_URL}/">homepage</a> or read the <a href="${SITE_URL}/terms">terms of service</a>.</p>
    `,
  },
  {
    path: "/terms",
    title: "Terms of Service | Echelon Institute",
    description:
      "Read Echelon Institute's terms of service. These terms govern your use of the platform, Exam Passes, and legacy subscription services.",
    h1: "Terms of Service",
    jsonLd: buildWebPageJsonLd({
      path: "/terms",
      title: "Terms of Service | Echelon Institute",
      description:
        "Terms governing your use of the Echelon Institute platform.",
      h1: "Terms of Service",
    }),
    bodyHtml: `
      <h2>Terms Governing Your Use of Echelon Institute</h2>
      <p>These terms of service govern your access to and use of the Echelon Institute platform, including Individual Exam Passes, Team plans, grandfathered legacy subscriptions, practice questions, flashcards, mock exams, and AI tutor features.</p>
      <h2>Contact</h2>
      <p>For questions about these terms, contact <a href="mailto:abello@echeloninstitute.ca">abello@echeloninstitute.ca</a>. Read the <a href="${SITE_URL}/privacy">privacy policy</a> or return to the <a href="${SITE_URL}/">homepage</a>.</p>
    `,
  },
  {
    path: "/refund",
    title: "Refund Policy | Echelon Institute",
    description:
      "Read Echelon Institute's refund policy for Individual Exam Passes and Teams plans.",
    h1: "Refund Policy",
    jsonLd: buildWebPageJsonLd({
      path: "/refund",
      title: "Refund Policy | Echelon Institute",
      description:
        "Echelon Institute's refund policy for Individual Exam Passes and Teams plans.",
      h1: "Refund Policy",
    }),
    bodyHtml: `
      <h2>Satisfaction Guarantee</h2>
      <p>${INDIVIDUAL_REFUND_SUMMARY}</p>
      <p>${TEAM_REFUND_SUMMARY}</p>
      <h2>Contact</h2>
      <p>To request a refund or ask about eligibility, contact <a href="mailto:${REFUND_CONTACT_EMAIL}">${REFUND_CONTACT_EMAIL}</a>. View <a href="${SITE_URL}/pricing">Exam Pass and Team pricing</a> or return to the <a href="${SITE_URL}/">homepage</a>.</p>
    `,
  },
  // ── US Expansion Pages ────────────────────────────────────────────────────
  {
    path: "/us",
    ...US_DOCUMENTS.home,
    h1: "Prepare for your operator exam.",
    jsonLd: buildWebPageJsonLd({ path: "/us", ...US_DOCUMENTS.home, h1: "Prepare for your operator exam." }),
    bodyHtml: `
      <h2>Start With Your State's Requirements</h2>
      <p><a href="${SITE_URL}/us/states">Find your state</a> before choosing preparation. Exam providers, classifications, and requirements can differ by stream and level. Your certifying authority controls eligibility, exam content, permitted references, and certification.</p>

      <p>${usInventory}</p>

      <h2>Dedicated US Class I Courses</h2>
      <p>Echelon offers dedicated US Class I courses in Water Treatment and Water Distribution, written to the WPI Class 1 Need-to-Know Criteria in US customary units with cited public sources and worked calculation steps. Our shared WPI catalogue covers Water Treatment, Wastewater Treatment, Water Distribution, and Wastewater Collection at Class I to IV. Shared WPI courses teach standardized exam content; dedicated state practice follows the scope and limitations on its state page. <a href="${SITE_URL}/us/courses">Browse the course catalogue</a>.</p>

      <h2>Study Tools in Your Selected Course</h2>
      <p><a href="/plant-tours">Explore 3D plant tours</a> illustrating Canadian drinking water and wastewater treatment.</p>
      <p>Use topic-based practice and explanations, flashcards, formula references, timed mock exams, and progress tracking. Active course-pass holders can use the AI Tutor for concepts and calculations. Practice scores and mock exams are study tools, not a guarantee of an exam result or an exact copy of your state's test.</p>

      <h2>Free Preview and Individual Exam Passes</h2>
      <p>Review the selected course's free preview and access details before purchasing. An Individual Exam Pass is for one named learner, one selected course, and 12 months of access from successful payment. All US courses, including shared WPI passes, are billed in US dollars (USD). Applicable taxes are shown at checkout. <a href="/us/courses#course-prices">Review current course prices</a>.</p>

      <h2>Independent Preparation</h2>
      <p>Echelon Institute is independent and is not affiliated with or endorsed by ABC, WPI, or any state certifying authority. The authority's current documents control. Confirm your exam version, passing score, and registration rules with that authority.</p>
    `,
  },
  {
    ...US_COURSES_META,
    jsonLd: buildWebPageJsonLd(US_COURSES_META),
    bodyHtml: `
      <h2>Check Your State and Exam First</h2>
      <p><a href="${SITE_URL}/us/states">Find your state</a> and confirm your certification stream, class, exam provider, and exam version with the certifying authority. The catalogue includes shared WPI preparation, state-specific courses and independent practice. No course replaces state-specific regulations or authority study material.</p>

      <p>${usInventory}</p>

      <h2>Dedicated US Class I Courses</h2>
      <p>Our US Class I Water Treatment and US Class I Water Distribution courses are written to the WPI Class 1 Need-to-Know Criteria in US customary units, with cited public sources and worked calculation steps.</p>
      <ul>${COURSE_SEO_PAGES.filter(course => getCourseByKey(course.courseKey)?.examFamily === "us-wpi").map(course => `<li><a href="${SITE_URL}${course.quizPath}">${escapeHtml(course.displayName)}</a>: ${formatCoursePrice(course)} for one selected course with 12 months of access from successful payment. <a href="${SITE_ORIGINS.US}${course.path}">View ${escapeHtml(course.displayName)} details</a></li>`).join("")}</ul>

      <h2>Texas Class D Water</h2>
      <p>For Texas learners, our Texas Class D Water course covers water treatment and water distribution in one combined state-specific course. <a href="${SITE_URL}/us-texas-class-d-water">Review Texas Class D Water preparation</a> or read the <a href="${SITE_ORIGINS.US}/courses/us-texas-class-d-water">Class D course overview</a> before purchasing.</p>

      <h2>Four Streams at Class I to IV</h2>
      <p>Our shared WPI catalogue covers Water Treatment, Wastewater Treatment, Water Distribution, and Wastewater Collection. Course names describe the WPI study level, not an automatic match to a state's classification.</p>
      <ul>${sharedUSOffers.map(({ course, product }) => `<li><a href="${SITE_URL}${course.quizPath}?country=US">${escapeHtml(course.displayName)}</a>: ${formatProductPrice(product)} for one selected course with 12 months of access from successful payment. <a href="${SITE_ORIGINS.US}${course.path}">View ${escapeHtml(course.displayName)} details</a></li>`).join("")}</ul>

      <h2>Review the Course Before Purchasing</h2>
      <p>Open the selected course to review its free preview and access details. Course study tools include practice and explanations, flashcards, formula references, timed mock exams, progress tracking, and AI Tutor support, with a free preview on every course and full access for course-pass holders. Mock exams are practice tools, not an exact reproduction of an authority's exam.</p>

      <h2 id="course-prices">Individual Access and Course Pricing</h2>
      <p>Each Individual Exam Pass is for one named learner and one selected course. All US courses, including shared WPI passes, are billed in US dollars (USD). Applicable taxes are shown at checkout. Course passes provide 12 months of access from successful payment. Review the selected course preview and current checkout availability before purchasing.</p>
      <h3>Released US practice-bank prices</h3>
      <ul>${US_COMMERCIAL_RELEASE_KEYS.map(key => { const product = getReleasedUSProduct(key); const course = getCourseByKey(key); return product && course ? `<li><a href="${course.quizPath}">${escapeHtml(course.displayName)}</a>: ${formatProductPrice(product)}.</li>` : ""; }).join("")}</ul>
      <p>Shared WPI and dedicated Class I prices are listed with their courses above.</p>

      <h2>Independent Preparation</h2>
      <p>Echelon Institute is independent and is not affiliated with or endorsed by ABC, WPI, or any state certifying authority. Your certifying authority controls eligibility, exam content, permitted references, and certification. The authority's current documents control.</p>
    `,
  },
  {
    path: "/us/states",
    ...US_STATE_DIRECTORY_META,
    jsonLd: buildWebPageJsonLd({ path: "/us/states", ...US_STATE_DIRECTORY_META }),
    bodyHtml: `
      <h2>Choose Your State</h2>
      <p>This directory includes all 50 states so you can start with your jurisdiction. A listing does not mean every stream or level uses WPI exams or has a dedicated Echelon course. Check the state page's course scope and the authority's current requirements before purchasing.</p>
      <ul>${US_STATE_NAMES.map(state => `<li><a href="${SITE_URL}/us/states/${state.slug}">${escapeHtml(state.name)}</a></li>`).join("")}</ul>

      <h2>Confirm the Stream, Level, and Exam Version</h2>
      <p>Water treatment, wastewater treatment, distribution, and collection can follow different certification rules in the same state. Your certifying authority controls eligibility, exam content, permitted references, passing scores, and certification. The authority's current documents control.</p>

      <h2>Standardized Content, Not State Regulations</h2>
      <p>The <a href="${SITE_URL}/us/courses">course catalogue</a> includes dedicated US Class I courses in water treatment and water distribution, plus shared WPI preparation across four streams at Class I to IV. Courses teach standardized exam content. They do not replace state-specific study material or guarantee a match to your exam. Review the selected course's free preview and access details.</p>

      <h2>Independent Preparation</h2>
      <p>Echelon Institute is independent and is not affiliated with or endorsed by ABC, WPI, or any state certifying authority. Certification decisions belong to the authority, not Echelon.</p>

      <p><a href="${SITE_URL}/us">Return to the US overview</a> or <a href="/us/courses#course-prices">review course prices and access terms</a>.</p>
    `,
  },
];

function buildRegionPageMeta(page: RegionSeoPage): PageMeta {
  const courses = getCoursesForRegion(page);
  return {
    path: page.path,
    title: `${page.title} | Echelon Institute`,
    description: page.description,
    h1: page.heading,
    changefreq: "monthly",
    priority: "0.9",
    jsonLd: JSON.stringify({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "CollectionPage",
          name: page.heading,
          description: page.description,
          url: `${SITE_URL}${page.path}`,
          inLanguage: "en-CA",
          isPartOf: {
            "@type": "WebSite",
            name: "Echelon Institute",
            url: SITE_URL,
          },
        },
        {
          "@type": "ItemList",
          name: `${page.name} operator exam-prep courses`,
          numberOfItems: courses.length,
          itemListElement: courses.map((course, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: course.displayName,
            url: `${SITE_URL}${course.path}`,
          })),
        },
      ],
    }),
    bodyHtml: `
      <p>${escapeHtml(page.summary)}</p>
      <h2>Confirm the Current Certification Requirements</h2>
      <p>${escapeHtml(page.frameworkNote)} <a href="${page.authorityUrl}">Visit ${escapeHtml(page.authorityName)}</a>.</p>
      <h2>${escapeHtml(page.name)} Operator Exam-Prep Courses</h2>
      <ul>${courses.map(course => `<li><a href="${SITE_URL}${course.path}">${escapeHtml(course.displayName)}</a> — ${formatCoursePrice(course)} with 12 months of access from successful payment</li>`).join("")}</ul>
      <h2>Independent Preparation Provider</h2>
      <p>Echelon Institute is independent and is not affiliated with or endorsed by OWWCO, MECP, EOCP, Water Professionals International (WPI), or any provincial certifying authority. The authority's current documents control.</p>
    `,
  };
}

/** The same exam facts, free tools and answers the app shows on the 309A page. */
function electrician309aPageHtml(): string {
  return `<h2>The Exam at a Glance</h2>
      <ul>${ELECTRICIAN_309A_EXAM_FACTS.map(fact => `<li>${escapeHtml(fact.value)} ${escapeHtml(fact.label)}</li>`).join("")}</ul>
      <h2>Where the Questions Come From</h2>
      <ul>${ELECTRICIAN_309A_EXAM_SECTIONS.map(section => `<li>${escapeHtml(section.name)}: ${section.questions} questions. ${escapeHtml(section.covers)}.</li>`).join("")}</ul>
      <p>Source: <a href="${ELECTRICIAN_309A_EXAM_SOURCE.href}">${escapeHtml(ELECTRICIAN_309A_EXAM_SOURCE.label)}</a>, checked January 2027.</p>
      <h2>Free to Use Now</h2>
      <ul>${ELECTRICIAN_309A_FREE_TOOLS.map(tool => `<li><a href="${SITE_URL}${escapeHtml(tool.href)}">${escapeHtml(tool.label)}</a>. ${escapeHtml(tool.text)}</li>`).join("")}</ul>
      ${ELECTRICIAN_309A_FAQ.map(item => `<h2>${escapeHtml(item.question)}</h2>
      <p>${escapeHtml(item.answer)}</p>`).join("")}`;
}

/** The same exam facts, free tools and answers the app shows on the Texas electrician page. */
function texasElectricianPageHtml(): string {
  return `<h2>The Exam at a Glance</h2>
      <ul>${TEXAS_ELECTRICIAN_EXAM_PARTS.map(part => `<li>${escapeHtml(part.name)}: ${part.facts.map(fact => `${escapeHtml(fact.value)} ${escapeHtml(fact.label)}`).join(", ")}</li>`).join("")}</ul>
      <p>${escapeHtml(TEXAS_ELECTRICIAN_PASS_RATE.text)} <a href="${TEXAS_ELECTRICIAN_PASS_RATE.href}">See the TDLR figures</a>.</p>
      <h2>Where the Questions Come From</h2>
      <ul>${TEXAS_ELECTRICIAN_EXAM_SECTIONS.map(section => `<li>${escapeHtml(section.name)}: ${section.questions} scored questions. ${escapeHtml(section.covers)}.</li>`).join("")}</ul>
      <p>Source: <a href="${TEXAS_ELECTRICIAN_EXAM_SOURCE.href}">${escapeHtml(TEXAS_ELECTRICIAN_EXAM_SOURCE.label)}</a>, checked January 2027.</p>
      <h2>Free to Use Now</h2>
      <ul>${TEXAS_ELECTRICIAN_FREE_TOOLS.map(tool => `<li><a href="${SITE_ORIGINS.US}${escapeHtml(tool.href)}">${escapeHtml(tool.label)}</a>. ${escapeHtml(tool.text)}</li>`).join("")}</ul>
      ${TEXAS_ELECTRICIAN_FAQ.map(item => `<h2>${escapeHtml(item.question)}</h2>
      <p>${escapeHtml(item.answer)}</p>`).join("")}
      <h2>What This Course Does Not Cover</h2>
      <p>${escapeHtml(TEXAS_ELECTRICIAN_LIMITS)}</p>`;
}

function buildCoursePageMeta(course: CourseSeoPage, usOffer?: EchelonProduct): PageMeta {
  const cents = usOffer ? productUnitAmountCents(usOffer) : course.priceCAD;
  const currency = usOffer ? "USD" : courseCurrencyCode(course);
  const label = usOffer ? formatProductPrice(usOffer) : formatCoursePrice(course);
  const us = currency === "USD";
  const { title, description, guidance } = courseDiscovery(course, us);
  const example = getCourseSeoContent(course.courseKey);
  const pricingLink = (us ? SITE_ORIGINS.US : SITE_URL) + buildPricingHref(
    course.courseKey, course.regionPath === "/canada/ontario" ? "ON" : null, us ? "country=US" : ""
  );
  const count = inventory.countFor(course.courseKey);
  const fullBank = count
    ? `As of ${inventoryDate("en")}, the full bank included ${count.toLocaleString("en-CA")} practice questions. `
    : "";
  return {
    path: course.path,
    usOnly: currency === "USD",
    title: `${title} | Echelon Institute`,
    description,
    h1: course.heading,
    changefreq: "monthly",
    priority: "0.8",
    jsonLd: JSON.stringify({
      "@context": "https://schema.org",
      "@type": "Course",
      name: course.displayName,
      description,
      url: `${currency === "USD" ? SITE_ORIGINS.US : SITE_URL}${course.path}`,
      inLanguage: currency === "USD" ? "en-US" : "en-CA",
      ...(course.levelLabel ? { educationalLevel: course.levelLabel } : {}),
      provider: {
        "@type": "EducationalOrganization",
        name: "Echelon Institute",
        url: SITE_URL,
      },
      offers: {
        "@type": "Offer",
        price: (cents / 100).toFixed(0),
        priceCurrency: currency,
        availability: "https://schema.org/InStock",
        url: pricingLink,
      },
    }),
    bodyHtml: `
      <p>${escapeHtml(description)}</p>
      ${example ? `<h2>What to study</h2>
      <p>${escapeHtml(example.focus)}</p>
      <h2>Worked example</h2>
      <p><strong>${escapeHtml(example.question)}</strong></p>
      <p>${escapeHtml(example.explanation)}</p>
      <h2>${escapeHtml(example.faqQuestion)}</h2>
      <p>${escapeHtml(example.faqAnswer)}</p>` : ""}
      ${course.courseKey === ELECTRICIAN_309A.courseKey ? electrician309aPageHtml() : course.courseKey === TEXAS_ELECTRICIAN.courseKey ? texasElectricianPageHtml() : ""}
      <h2>What Is Included</h2>
      <p>Start with a free 15-question preview. ${fullBank}Full access includes course-specific practice, explanations, weak-topic tracking, a timed mock exam, study tools, and AI-supported explanations.</p>
      <h2>Individual Exam Pass</h2>
      <p>${label} ${currency} for one course with 12 months of access from successful payment through a one-time payment. <a href="${escapeHtml(pricingLink)}">View current pricing</a>.</p>
      <h2>Start the Free Preview</h2>
      <p><a href="${course.quizPath}${us ? "?country=US" : ""}">Try the first 15 questions</a> with no account or credit card required.</p>
      <h2>Certification Requirements</h2>
      <p>${escapeHtml(guidance.text)} <a href="${escapeHtml(guidance.href)}">${escapeHtml(guidance.label)}</a>${guidance.also ? ` · <a href="${escapeHtml(guidance.also.href)}">${escapeHtml(guidance.also.label)}</a>` : ""}.</p>
      <p>Echelon provides independent preparation. Only your certifying authority can issue a certificate.</p>
    `,
  };
}

function buildUSStatePageMeta(state: USStateConfig): PageMeta {
  const { focus, ...meta } = usStateSeo(state);
  const page = { path: `/us/states/${state.slug}`, ...meta, changefreq: "monthly", priority: "0.6" };
  const scheduled = state.programs.filter(program => program.scheduledChange);
  if (!scheduled.length) return { ...page, bodyHtml: buildUSStatePageBody(state, focus) };

  // regionalPageMeta snapshots these getters on each request. Never let a CDN
  // serve the old grades through the effective instant, even during revalidation.
  return {
    ...page,
    get noStore() {
      return scheduled.some(program => resolveUSProgram(program).scheduledChange);
    },
    get bodyHtml() {
      return buildUSStatePageBody(state, focus);
    },
  };
}

function buildUSStatePageBody(state: USStateConfig, focus: string): string {
  const now = new Date();
  const detailsLink = (courseKey: string, displayName: string) => {
    const href = usCourseDetailHref(courseKey, state);
    return href ? `<a href="${escapeHtml(href)}" aria-label="Course details for ${escapeHtml(displayName)}">Course details</a> | ` : "";
  };
  const body = US_STREAMS.map(stream => {
    const evidence = state.programs.find(item => item.stream === stream.key)!;
    const program = resolveUSProgram(evidence, now);
    const coverage = getUSProgramCoverage(program, now);
    const courses = matchedUSCourses(state, stream.key, now).filter(course => course.courseKey !== "us-texas-class-d-water");
    const independent = independentUSPracticeCourses(state, stream.key)
      .filter(course => !courses.some(match => match.courseKey === course.courseKey));
    // Every listed course uses the same line, whoever writes its exam.
    const choices = [...courses, ...independent].map(course => {
      const grade = usLocalExamLabel(state, course, now);
      return `<li>${grade ? `<strong>${escapeHtml(grade)}</strong> · ` : ""}${escapeHtml(course.displayName)}: ${detailsLink(course.courseKey, course.displayName)}<a href="${escapeHtml(usCourseHref(course, "practice", state.code)!)}">Practice</a> | <a href="${escapeHtml(usCourseHref(course, "mock", state.code)!)}">Mock exam</a> | <a href="${escapeHtml(usCourseHref(course, "flashcards", state.code)!)}">Flashcards</a></li>`;
    });
    const texasWater = state.code === "TX" && (stream.key === "water-treatment" || stream.key === "water-distribution");
    return `<section><h2>${escapeHtml(stream.label)}</h2>
      <p><strong>Program authority:</strong> ${escapeHtml(program.authorityName || "Not confirmed")}</p>
      <p><strong>Local levels:</strong> ${escapeHtml(usLocalLevels(program))}</p><p>${escapeHtml(usProgramSummary(state, evidence, now))}</p>
      ${coverage.kind === "exam-not-offered" ? `<p>${escapeHtml(coverage.label)}. ${escapeHtml(coverage.note)}</p>` : ""}
      ${program.authorityUrl ? `<p><a href="${escapeHtml(program.authorityUrl)}">Official program information</a></p>` : ""}
      ${choices.length ? `<ul>${choices.join("")}</ul>` : ""}
      ${!choices.length && !texasWater ? "<p>No course is listed for this stream yet.</p>" : ""}
      ${program.sources.length ? `<h3>Sources and exam scope</h3><ul>${program.sources.map(source => `<li><a href="${escapeHtml(source.url)}">${escapeHtml(source.title)}</a><p>${escapeHtml(source.evidence)}</p></li>`).join("")}</ul>` : ""}</section>`;
  }).join("");
  const texasClassD = state.code === "TX"
    ? `<section><h2>Texas Class D Water</h2><p>Covers Texas water treatment and water distribution in one combined state-specific course.</p><p>${detailsLink("us-texas-class-d-water", "Texas Class D Water")}<a href="${SITE_URL}/us-texas-class-d-water?country=US&amp;state=TX">Practice</a> | <a href="${SITE_URL}/us-texas-class-d-water-mock?country=US&amp;state=TX">Mock exam</a> | <a href="${SITE_URL}/us-texas-class-d-water-flashcards?country=US&amp;state=TX">Flashcards</a></p></section>`
    : "";
  return `<p>${escapeHtml(focus)}</p><p>Source check: ${US_RESEARCH_CHECKED_DATE}. Echelon Institute is an independent preparation provider and is not affiliated with or endorsed by WPI, ABC, or any state certifying authority. Local grades may not equal WPI class numbers. Your authority's current documents control.</p>${body}${texasClassD}
      <h2>Before you register</h2><p>${escapeHtml(usRegistrationCheck(state))}</p>
      <p><a href="/us/courses?state=${state.code}">View courses and practice</a> or <a href="/us/states">view all states</a>.</p>`;
}

/**
 * Equipment Lab pages are real teaching content, so they are server rendered
 * with their prose, worked calculations and FAQ schema. Crawlers and answer
 * engines see the material without executing the 3D bundle.
 */
function buildEquipmentPageMeta(unit: EquipmentDefinition): PageMeta {
  const path = `/equipment-lab/${unit.slug}`;

  const sections = unit.seo.sections
    .map(
      section =>
        `<h2>${escapeHtml(section.heading)}</h2>${section.paragraphs
          .map(p => `<p>${escapeHtml(p)}</p>`)
          .join("")}`
    )
    .join("");

  const process = `<h2>Follow the process</h2><ol>${unit.stages.map(stage =>
    `<li><strong>${escapeHtml(stage.title)}</strong> ${escapeHtml(stage.description)}</li>`
  ).join("")}</ol>`;
  const check = equipmentChecks[unit.slug];
  const selfCheck = check ? `<h2>Quick check</h2><p>${escapeHtml(check.question)}</p><ol>${check.choices.map(choice =>
    `<li>${escapeHtml(choice)}</li>`).join("")}</ol><details><summary>Check your answer</summary><p>${escapeHtml(check.choices[check.answer])}. ${escapeHtml(check.explanation)}</p></details>` : "";

  const components = `<h2>Main components</h2><ul>${unit.parts
    .map(
      part =>
        `<li><strong>${escapeHtml(part.label)}.</strong> ${escapeHtml(
          part.function
        )} ${escapeHtml(part.operatorLens)} ${escapeHtml(part.examConnection)}</li>`
    )
    .join("")}</ul>`;

  const calculations = `<h2>Worked calculations</h2>${unit.formulas
    .map(
      formula =>
        `<h3>${escapeHtml(formula.name)}</h3>` +
        `<p>${escapeHtml(formula.expression)}</p>` +
        `<dl>${formula.terms.map(term => `<dt>${escapeHtml(term.symbol)}</dt><dd>${escapeHtml(term.meaning)} (${escapeHtml(term.units)})</dd>`).join("")}</dl>` +
        `<p>${escapeHtml(formula.worked.scenario)}</p>` +
        `<p>${escapeHtml(formula.worked.substitution)}</p>` +
        `<p>${escapeHtml(formula.worked.result)}</p>` +
        `<p>${escapeHtml(formula.interpretation)}</p>`
    )
    .join("")}`;

  const symptoms = `<h2>Troubleshooting observations</h2>${unit.symptoms
    .map(
      symptom =>
        `<h3>${escapeHtml(symptom.observation)}</h3>` +
        `<ul>${symptom.likelyCauses
          .map(cause => `<li>${escapeHtml(cause)}</li>`)
          .join("")}</ul>` +
        `<p>${escapeHtml(symptom.examPoint)}</p>`
    )
    .join("")}`;

  const faqHtml = `<h2>Common questions</h2>${unit.seo.faq
    .map(
      item =>
        `<h3>${escapeHtml(item.question)}</h3><p>${escapeHtml(item.answer)}</p>`
    )
    .join("")}`;

  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: unit.seo.faq.map(item => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  });

  return {
    path,
    title: unit.seo.title,
    description: unit.seo.description,
    h1: unit.seo.h1,
    changefreq: "monthly",
    priority: "0.7",
    jsonLd,
    bodyHtml: `<p>${escapeHtml(unit.summary)}</p>${sections}${process}${components}${selfCheck}${calculations}${symptoms}${faqHtml}
      <p>Calculations are presented in metric first. ${unit.formulas.some(formula => formula.workedUs) ? "US unit versions are available for selected examples." : "Worked examples on this module use metric units."} This is a generalized learning illustration, not manufacturer drawings or a site-specific procedure. Your plant's own procedures and your provincial authority's requirements always govern.</p>
      ${unit.sources?.length ? `<h2>Technical reading</h2><ul>${unit.sources.map(source => `<li><a href="${escapeHtml(source.url)}">${escapeHtml(source.title)}</a>. ${escapeHtml(source.supports)}. Source checked ${escapeHtml(source.reviewedAt)}.</li>`).join("")}</ul>` : ""}
      <p><a href="${SITE_URL}${unit.guideRoute}">Open the related process guide</a> or <a href="${SITE_URL}${unit.practiceRoute}">work through practice questions</a>.</p>`,
  };
}

/**
 * The Equipment Lab hub. This is the internal link hub that passes authority to
 * every unit page and the page a searcher lands on for the general "water
 * treatment equipment" style query, so it needs its own meta rather than the
 * generic study-resources fallback.
 */
function buildEquipmentHubMeta(): PageMeta {
  const cards = EQUIPMENT_REGISTRY.map(
    unit =>
      `<h3><a href="${SITE_URL}/equipment-lab/${unit.slug}">${escapeHtml(
        unit.seo.h1
      )}</a></h3><p>${escapeHtml(unit.summary)}</p>`
  ).join("");

  return {
    path: "/equipment-lab",
    title:
      "Equipment Lab: Interactive 3D Water and Wastewater Equipment | Echelon Institute",
    description:
      "Explore water and wastewater treatment equipment in interactive 3D. See inside clarifiers, aeration basins, filters and pumps, with operator notes and worked exam calculations.",
    h1: "Water and Wastewater Equipment in Interactive 3D",
    changefreq: "monthly",
    priority: "0.8",
    bodyHtml: `<p>The Equipment Lab lets water and wastewater operators look inside ${EQUIPMENT_REGISTRY.length + 1} pieces of equipment. Explore interactive 3D assemblies and labelled diagrams, operator notes and worked metric calculations. Selected aeration examples also offer US units.</p>
      <h2>Available modules</h2><h3><a href="${SITE_URL}/equipment-lab#clarifier">Circular clarifier</a></h3><p>Follow settling, sludge collection and clarified effluent through a centre-feed circular clarifier.</p>${cards}
      <p>Every module is free to use. These are generalized learning illustrations, not manufacturer drawings or site-specific procedures. Your plant's own procedures and your provincial authority's requirements always govern.</p>`,
  };
}

export const STATIC_PAGE_META: PageMeta[] = [
  ...BASE_STATIC_PAGE_META,
  ...getStudyUtilityPageMeta(),
  ...plantTourPages(escapeHtml),
  buildEquipmentHubMeta(),
  ...EQUIPMENT_REGISTRY.map(buildEquipmentPageMeta),
  {
    path: "/teams",
    title:
      "Water Operator Training for Utilities & Municipalities | Echelon Teams",
    description:
      "Manage water and wastewater operator exam preparation with flexible team seats, learner assignments, progress reporting, receipts, and invoices.",
    h1: "Operator Training and Exam Preparation for Teams",
    changefreq: "monthly",
    priority: "0.9",
    bodyHtml: `
      <h2>Certification Preparation for Utilities and Municipalities</h2>
      <p>Echelon Teams lets managers assign course access, monitor learner activity, and support operators preparing for water and wastewater certification exams.</p>
      <h2>Team subscriptions</h2>
      <p>Teams 6-Month renews every six months at ${formatCad(TEAMS_SIX_MONTH_ALL_ACCESS_CENTS)} per operator for All Streams. New Teams Annual subscriptions renew yearly at CA$449 per operator for one stream or ${formatCad(TEAMS_ALL_ACCESS_PRICE_CENTS)} for All Streams. Both have a five-seat minimum and graduated discounts. Existing annual subscribers keep their contracted price. Prices exclude tax.</p>
      <h2>Flexible Team Access</h2>
      <p>Teams Flex gives each named operator 6 months of access to one course from activation. Combine courses in one order. Payment records include downloadable receipts and invoices.</p>
      <h2>Independent Training Platform</h2>
      <p>Echelon Institute is an independent preparation provider and is not affiliated with or endorsed by a certifying authority. <a href="${SITE_URL}/teams">Explore Teams</a> or <a href="mailto:abello@echeloninstitute.ca">contact Echelon</a>.</p>
    `,
  },
  ...REGION_SEO_PAGES.map(buildRegionPageMeta),
  ...COURSE_SEO_PAGES.map(course => buildCoursePageMeta(course)),
  ...Object.values(US_STATE_CONFIGS).map(buildUSStatePageMeta),
];

/** Build a map for O(1) lookup */
STATIC_PAGE_META.push(
  {
    path: "/us/formulas", ...US_DOCUMENTS.formulas, usOnly: true, h1: "US operator formula library",
    bodyHtml: `<h2>Find your course sheet</h2><p>Choose your state and certification stream to find available course sheets. Check your <a href="/us/states">state exam references</a> for the units and constants your exam allows.</p>
      <h2>How do I calculate pounds per day?</h2><p>Multiply flow in million gallons per day by concentration in mg/L and 8.34. A flow of 2 MGD at 5 mg/L carries 83.4 lb/day.</p>
      <h2>What can I practice?</h2><p>Review detention time, pressure and head, clarifier loading, activated sludge and lift stations. <a href="/us/courses">Find US practice questions</a>.</p>`,
  },
  { path: "/us/resources", ...US_DOCUMENTS.resources, h1: "Build your understanding.", bodyHtml: `<h2>Study a process</h2><p><a href="/guides">Technical guides</a> and <a href="/equipment-lab">Equipment Lab</a> explain treatment processes and equipment. Training walkthroughs use Canadian facilities as learning examples, not US plant guidance.</p><h2>Check a calculation</h2><p>Explore the <a href="/us/formulas">formula library</a> and confirm permitted references on your <a href="/us/states">state exam page</a>.</p><h2>Keep learning</h2><p><a href="/continuing-education">Noncredit lessons</a> offer completion certificates, not state CEU approval or contact hours.</p>` },
  {
    path: "/us/teams", ...US_DOCUMENTS.teams, h1: "Training built around your team.",
    bodyHtml: `<h2>Plan training by state</h2><p>Check course coverage for water treatment, distribution, wastewater treatment and collection. Share your operators’ grades and team size to confirm the right fit.</p>
      <p><a href="mailto:abello@echeloninstitute.ca?subject=US%20team%20training%20enquiry">Discuss US team training</a></p>
      <h2>Follow each operator’s progress</h2><p>Assign courses by name, review practice results and use equipment walkthroughs for coaching.</p><p><a href="/team/login">Existing manager sign-in</a></p>`,
  },
  {
    path: "/us/jobs", ...US_DOCUMENTS.jobs, usOnly: true, h1: "Water & wastewater jobs",
    bodyHtml: `<h2>Find operator jobs by state</h2><p>Search for water treatment, distribution, wastewater treatment and collection positions. Check the required license, shift pattern and closing date in the original listing. Apply directly with the employer.</p>
      <p>Explore <a href="https://www.governmentjobs.com/jobs?keyword=water%20operator">public utility openings</a> and <a href="https://www.indeed.com/jobs?q=water+operator">water operator jobs</a>.</p>
      <p><a href="/us/states">Check state certification requirements</a> or <a href="/us/blog">read the US operator blog</a>.</p>`,
  },
  {
    path: "/us/blog", ...US_DOCUMENTS.blog, h1: "The US operator journal.", usOnly: true,
    bodyHtml: `<p>Explore certification, operator math and careers in US water and wastewater.</p>
      ${usJournal.map(post => `<h2><a href="/us/blog/${post.slug}">${escapeHtml(post.title)}</a></h2><p>${escapeHtml(post.excerpt)}</p>`).join("")}
      <p><a href="/us/jobs">Find US operator jobs</a></p>`,
  },
  // Only source-controlled editorial copy is rendered here. Database posts
  // follow their own publishing and sanitization path in blogSsr.
  ...usJournal.map(post => ({
    path: `/us/blog/${post.slug}`, usOnly: true, title: post.metaTitle, description: post.metaDescription,
    h1: post.title, jsonLd: JSON.stringify(blogPosting(post, "US")),
    bodyHtml: `<p>By ${escapeHtml(post.author)} · <time datetime="${post.publishedAt}">${post.publishedAt}</time></p>
      ${post.content}<p><a href="/us/blog">More US operator articles</a></p>`,
  })),
);

export function regionalPageMeta(meta: PageMeta, hostname?: string, search = ""): PageMeta {
  const usHost = siteForHostname(hostname)?.region === "US";
  const offer = sharedUSOffers.find(({ course }) => course.path === meta.path);
  if (offer && preferUSCourseView(search, usHost)) {
    meta = buildCoursePageMeta(offer.course, offer.product);
  } else if (usHost && !offer && (meta.path === "/pricing" || meta.path === "/wpi" || meta.path.startsWith("/courses/wpi-"))) {
    // US pricing, WPI discovery and Canadian-only WPI links open the US catalogue.
    const catalogue = META_MAP.get("/us/courses")!;
    // The catalogue lists operator courses. Pricing offers every US trade.
    meta = meta.path === "/pricing" ? { ...catalogue, bodyHtml: `${US_TRADE_PRICES_HTML}${catalogue.bodyHtml ?? ""}` } : catalogue;
  }
  const selected = usHost && meta.path === "/" ? STATIC_PAGE_META.find(item => item.path === "/us")!
    : usHost && US_TEAM_ALIASES.includes(meta.path) ? STATIC_PAGE_META.find(item => item.path === "/us/teams")! : meta;
  const copy = { ...selected, path: meta.path, hostname };
  if (search && meta.path.startsWith("/plant-tours/")) selectTourChapter(copy, search);
  // Keep Canadian pricing links absolute when a legacy .com link selects a province.
  if (!offer || !usHost || copy.usOnly) {
    copy.bodyHtml = copy.bodyHtml?.replace(/href="https:\/\/echeloninstitute\.ca(\/[^" ]*)"/g, 'href="$1"');
  }
  return copy;
}

const META_MAP = new Map<string, PageMeta>(
  STATIC_PAGE_META.map(m => [m.path, m])
);

/** Read the index.html shell (works in both dev and prod) */
function getIndexHtml(isDev: boolean): string {
  const templatePath = isDev
    ? path.resolve(process.cwd(), "client", "index.html")
    : path.resolve(
        path.dirname(new URL(import.meta.url).pathname),
        "public",
        "index.html"
      );
  if (!fs.existsSync(templatePath)) {
    const devPath = path.resolve(process.cwd(), "client", "index.html");
    return fs.readFileSync(devPath, "utf-8");
  }
  return fs.readFileSync(templatePath, "utf-8");
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * hreflang pairs — where a US and a Canadian equivalent exist for the same content,
 * we tell Google which language/region each is for. `/us` is the entry to the US
 * variant; `/` is the entry to the Canadian variant. `x-default` should point to
 * the language-neutral fallback (we use `/` since the site is English-first).
 */
function buildHreflangTags(path: string): string {
  return regionalAlternates(path).map(item => `<link rel="alternate" hreflang="${item.language}" href="${item.href}" />`).join("\n");
}

function buildSeoHead(meta: PageMeta): string {
  const canonical = canonicalPage(meta.hostname, { indexable: true, path: meta.path, usOnly: meta.usOnly })!;
  const canonicalUrl = canonical.href;
  const titleEsc = escapeHtml(meta.title);
  const descEsc = escapeHtml(meta.description);
  const rawJsonLd = meta.jsonLd ?? buildWebPageJsonLd(meta);
  const rewrite = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(rewrite);
    if (value && typeof value === "object") {
      const object = value as Record<string, unknown>;
      const result = Object.fromEntries(Object.entries(object).map(([key, item]) => [key, rewrite(item)]));
      if ("inLanguage" in object) result.inLanguage = canonical.region === "US" ? "en-US" : "en-CA";
      if (object["@type"] === "WebSite" && object.url === SITE_URL) result.url = SITE_ORIGINS[canonical.region] + "/";
      return result;
    }
    if (typeof value === "string" && value.startsWith(SITE_URL + "/")) {
      const url = new URL(value);
      if (url.pathname === meta.path) return canonical.href + url.search + url.hash;
      return canonicalPage(meta.hostname, { indexable: true, path: url.pathname })!.href + url.search + url.hash;
    }
    return value;
  };
  const jsonLd = JSON.stringify(rewrite(JSON.parse(rawJsonLd)));
  const hreflangTags = buildHreflangTags(meta.path);
  const ogLocale = canonical.locale;

  return `
    <meta name="description" content="${descEsc}" />
    <meta name="robots" content="index, follow" />
    <link rel="canonical" href="${canonicalUrl}" />${hreflangTags}
    <meta property="og:title" content="${titleEsc}" />
    <meta property="og:description" content="${descEsc}" />
    <meta property="og:url" content="${canonicalUrl}" />
    <meta property="og:type" content="website" />
    <meta property="og:image" content="${escapeHtml(meta.image ?? DEFAULT_OG_IMAGE)}" />
    <meta property="og:site_name" content="Echelon Institute" />
    <meta property="og:locale" content="${ogLocale}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${titleEsc}" />
    <meta name="twitter:description" content="${descEsc}" />
    <meta name="twitter:image" content="${escapeHtml(meta.image ?? DEFAULT_OG_IMAGE)}" />
    <script type="application/ld+json" data-ssr-schema>${jsonLd.replace(/</g, "\\u003c")}</script>`;
}

/** Rich crawlable HTML body shell with H1, H2s, body copy, and internal links */
function buildSsrBody(meta: PageMeta): string {
  const requestPath = meta.requestPath ?? meta.path;
  const prices = escapeHtml(`/us/courses${regionalDiscoverySearch(requestPath)}#course-prices`);
  const body = (meta.bodyHtml ?? "").replace(/href="\/us\/courses#course-prices"/g, `href="${prices}"`);
  return brandedShell(`<h1>${escapeHtml(meta.h1)}</h1>${body}`, meta.hostname, requestPath);
}

export function injectSeoIntoTemplate(template: string, meta: PageMeta): string {
  const titleTag = `<title>${escapeHtml(meta.title)}</title>`;
  const seoHead = buildSeoHead(meta);
  const ssrBody = buildSsrBody(meta);

  let html = template
    // Replace the default <title>
    .replace(/<title>[^<]*<\/title>/, () => titleTag)
    // Remove default <meta name="description"> to avoid duplicates
    .replace(/<meta name="description"[^>]*>/, "")
    // Remove default canonical to avoid duplicates
    .replace(/<link rel="canonical"[^>]*>/g, "")
    .replace(/<link[^>]*hreflang=[^>]*>/g, "")
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, "")
    // Remove default robots meta to avoid duplicates
    .replace(/<meta name="robots"[^>]*>/, "")
    // Remove all OG meta tags from the template (SSR will inject correct ones)
    .replace(/<meta property="og:[^"]+"[^>]*>/g, "")
    // Remove all Twitter Card meta tags from the template (SSR will inject correct ones)
    .replace(/<meta name="twitter:[^"]+"[^>]*>/g, "")
    // Inject all SEO tags before </head>
    .replace("</head>", () => `${seoHead}\n</head>`);
  html = replaceAppRoot(html, ssrBody);

  return html;
}

function quebecPageRelease(hostname?: string) {
  const active = isQuebecLandingActive();
  const root = new URL(SITE_URL).hostname;
  const host = hostnameFromAuthority(hostname ?? root);
  return { active, indexable: active && (host === root || host === `www.${root}`) };
}

export function injectQuebecPreparationIntoTemplate(template: string, hostname?: string): string {
  const { active, indexable } = quebecPageRelease(hostname);
  return injectSeoIntoTemplate(template, {
    path: "/quebec",
    hostname,
    title: "Préparation aux examens des opérateurs en eau potable du Québec | Echelon Institute",
    description: "Préparez votre qualification en eau potable au Québec. Questions de pratique en français sur le captage, le traitement et la distribution. Essayez 15 questions par cours.",
    h1: "Préparez l'examen de qualification des opérateurs en eau potable",
    bodyHtml: (active
      ? `<h2 id="qc-certificats">Choisissez votre certificat</h2><ul>${QUEBEC_PRACTICE_BANKS
        .filter(bank => getCourseByKey(bank.courseKey)?.isActive)
        .map(({ courseKey, label }) => `<li><a href="${PRODUCT_STUDY_PATHS[courseKey].quizPath}">${escapeHtml(label.replace(/'/g, "’"))}</a> · ${INDIVIDUAL_PRICES_CAD[courseKey] / 100} $ CA${bankSize(courseKey, "fr")}</li>`).join("")}</ul>
        <p>Essayez gratuitement 15 questions de pratique par cours. Un paiement unique donne accès au seul cours choisi pendant 12 mois, pour une personne.</p>
        <p>${escapeHtml(quebecPracticeNote("qc-ocare")!)}</p>
        <p>Les examens blancs sont des exercices indépendants. Leur format peut différer de celui du Ministère.</p>`
      : "<p>En préparation. Les cours ne sont pas encore accessibles.</p>")
      + "<p>Préparation indépendante. Échelon Institute n’est pas affilié au Ministère.</p>",
  })
    .replace(/<html\b([^>]*)\blang="[^"]*"/, '<html$1lang="fr-CA"')
    .replace(/<meta name="robots"[^>]*>/, tag => indexable ? tag : '<meta name="robots" content="noindex, follow" />')
    .replace(/<meta property="og:locale"[^>]*>/, '<meta property="og:locale" content="fr_CA" />')
    .replace(/"inLanguage":"en-(?:CA|US)"/g, '"inLanguage":"fr-CA"');
}

/** Keep public discovery on the same origin and offer list as the visible catalogue.
 * A state directory link is never evidence of an exam match. */
export function buildLlmsTxt(hostname?: string, full = false): string {
  if (siteForHostname(hostname)?.region === "US") {
    const origin = SITE_ORIGINS.US;
    const courseLinks = COURSE_SEO_PAGES.flatMap(course => {
      const href = usCourseDetailHref(course.courseKey);
      const product = usPricedProduct(getActiveIndividualProductByKey(course.courseKey)) ?? getReleasedUSProduct(course.courseKey);
      return href && product ? [`- [${course.displayName}](${href}) — ${formatProductPrice(product)}`] : [];
    });
    const states = full ? US_STATE_NAMES.map(state =>
      `- [${state.name}](${origin}/us/states/${state.slug})`
    ).join("\n") : "";
    return `# Echelon Institute | US operator exam preparation
> Independent water and wastewater study resources. Prices on this site are in USD.

Choose your state, stream and grade first. A state listing or a WPI class number alone cannot confirm a local exam match. Check the issuing authority, exam version and eligibility on the state page.
Echelon provides dedicated US Class I water treatment and distribution courses, shared Water Professionals International (WPI) practice and selected state-specific preparation including Texas Class D Water. Independent practice can differ from the state's exam blueprint. The state authority controls certification.
${usInventory}
An Individual Exam Pass provides one named learner with one selected course and 12 months of access from successful payment. Review availability and included study tools on the course page.

## Start here
- [US operator exam prep](${origin}/)
- [State requirements and official sources](${origin}/us/states)
- [US courses, independent practice and prices](${origin}/us/courses)
- [US teams](${origin}/us/teams)
- [US study resources](${origin}/us/resources)
- [US operator formulas](${origin}/us/formulas)
- [US operator jobs](${origin}/us/jobs)
- [US operator blog](${origin}/us/blog)
${full ? usJournal.map(post => `- [${post.title}](${origin}/us/blog/${post.slug})`).join("\n") : ""}

## Course overviews
${courseLinks.join("\n")}
${full ? "\n## State guides\n" + states + "\n" : ""}`;
  }
  const tours = full ? STATIC_PAGE_META.filter(page => page.path.startsWith("/plant-tours/"))
    .map(page => `- [${page.h1}](${SITE_URL}${page.path})`).join("\n") : "";
  return `# Echelon Institute
> Independent Canadian provider of AI-powered exam preparation for the skilled-trades workforce, starting with water and wastewater, with Canadian courses and supported US preparation.

${inventoryAnswer}

Paid courses include 15 free practice questions and 10 AI Tutor messages. OIT also includes 50 flashcards and 30 mock-exam questions without an account or credit card. An Individual Exam Pass is a one-time payment for one selected course and 12 months of access from successful payment. Access to operator courses can also come through an assigned team licence.

Echelon Institute is independent. It is not affiliated with or endorsed by OWWCO, MECP, EOCP, Water Professionals International (WPI), or a provincial or US state certifying authority. Official authority documents control eligibility, exam content, permitted references, and certification decisions.

## Canadian Course Coverage
- Ontario-specific OIT, Water Quality Analyst, and Class 1–4 preparation for water treatment, water distribution and supply, wastewater treatment, and wastewater collection
- WPI-aligned Class I–IV preparation for water treatment, wastewater treatment, water distribution, and wastewater collection
- Province guides for British Columbia, Alberta, Saskatchewan, and Manitoba explain where to confirm current requirements
- Red Seal Construction Electrician preparation (309A in Ontario) (${PRICE_309A} for 12 months, individual pass only), independent of Skilled Trades Ontario, the Red Seal Program and CSA. Not every trade or exam is offered.

## Ontario Operator-in-Training
${OIT_FORMAT.en.official}
${oitPracticeSummary()}
- [Ontario OIT preparation](${SITE_URL}/oit)
- [OWWCO official requirements](${OWWCO_OIT_URL})

## Key Pages
- Homepage: ${SITE_URL}/
- Ontario Exam Prep: ${SITE_URL}/canada/ontario
- British Columbia Exam Prep: ${SITE_URL}/canada/british-columbia
- Alberta Exam Prep: ${SITE_URL}/canada/alberta
- Saskatchewan Exam Prep: ${SITE_URL}/canada/saskatchewan
- Manitoba Exam Prep: ${SITE_URL}/canada/manitoba
- Course Catalogue: ${SITE_URL}/#courses
- Teams: ${SITE_URL}/teams
- Custom Software for Municipalities: ${SITE_URL}/municipal-solutions
- Narrated 3D plant tours: ${SITE_URL}/plant-tours
- Process Guides: ${SITE_URL}/guides
- Pricing: ${SITE_URL}/pricing
- About: ${SITE_URL}/about
- FAQ: ${SITE_URL}/faq
- Blog: ${SITE_URL}/blog
- WPI-Aligned Exam Preparation: ${SITE_URL}/wpi
- Jobs Board: ${SITE_URL}/jobs

## Course Detail Pages
${COURSE_SEO_PAGES.filter(course => course.currency === "cad").map(course => `- [${course.displayName}](${SITE_URL}${course.path}) — ${formatCoursePrice(course)}`).join("\n")}
${tours ? "\n## Plant tours and transcripts\n" + tours + "\n" : ""}

## Blog Articles (for detailed certification information)
- ${SITE_URL}/blog/how-to-pass-ontario-oit-water-exam
- ${SITE_URL}/blog/how-to-become-water-wastewater-operator-ontario
- ${SITE_URL}/blog/ontario-oit-exam-eligibility-format-fees-study-plan
- ${SITE_URL}/blog/class-1-water-treatment-practice-questions-study-guide
- ${SITE_URL}/blog/class-1-wastewater-treatment-practice-questions-study-guide
- ${SITE_URL}/blog/how-long-study-water-operator-certification-exam
- ${SITE_URL}/blog/water-operator-certification-reciprocity-canada
- ${SITE_URL}/blog/utilities-build-certification-ready-operator-workforce
- ${SITE_URL}/blog/water-operator-training-programs-municipal-manager-checklist
- ${SITE_URL}/blog/water-operator-salary-canada-by-province-2026
- ${SITE_URL}/blog/ontario-water-operator-exam-math-formulas-cheat-sheet
- ${SITE_URL}/blog/water-treatment-chlorination-guide-ontario-operators
- ${SITE_URL}/blog/ontario-class-1-vs-class-2-water-operator-differences
- ${SITE_URL}/blog/owwco-wastewater-operator-certification-ontario-guide
- ${SITE_URL}/blog/canadian-water-operator-certification-by-province
- ${SITE_URL}/blog/bc-water-operator-certification-guide
- ${SITE_URL}/blog/eocp-exam-study-tips-bc
- ${SITE_URL}/blog/alberta-water-operator-certification-guide
- ${SITE_URL}/blog/awwoa-level-1-exam-prep-alberta
- ${SITE_URL}/blog/manitoba-water-operator-certification-guide
- ${SITE_URL}/blog/saskatchewan-water-operator-certification-guide

## Contact
- Email: abello@echeloninstitute.ca
- Website: ${SITE_URL}
`;
}

/** Register SSR routes for all static public pages */
export function registerPageSsrRoutes(
  app: Express,
  isDev: boolean,
  vite?: { transformIndexHtml: (url: string, html: string) => Promise<string> },
  loadBlogLinks: () => Promise<PublicBlogLink[]> = boundedPublicBlogLinks
): void {
  app.get("/quebec", async (req: Request, res: Response) => {
    try {
      const hostname = publicDocumentHost(req);
      const seoHtml = injectQuebecPreparationIntoTemplate(getIndexHtml(isDev), hostname);
      const html = isDev && vite ? await vite.transformIndexHtml(req.originalUrl, seoHtml) : seoHtml;
      res.status(200).set({
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        ...(quebecPageRelease(hostname).indexable ? {} : { "X-Robots-Tag": "noindex, follow" }),
        "Content-Language": "fr-CA",
      }).end(html);
    } catch {
      res.status(503).set({ "Cache-Control": "no-store", "X-Robots-Tag": "noindex, follow" }).send("Préparation Québec temporairement indisponible.");
    }
  });

  // Short address for ads and print. It stays temporary until the destination has proven itself,
  // because browsers remember a permanent redirect. Campaign details continue to the course page.
  app.get("/electrician", (req: Request, res: Response) => {
    const query = req.originalUrl.includes("?") ? req.originalUrl.slice(req.originalUrl.indexOf("?")) : "";
    // Each site has its own electrician course.
    const courseKey = siteForHostname(publicDocumentHost(req))?.region === "US" ? TEXAS_ELECTRICIAN.courseKey : ELECTRICIAN_309A.courseKey;
    res.set("Cache-Control", "no-store").redirect(302, `/courses/${courseKey}${query}`);
  });

  // A course replaced by separate courses sends its old sales page to the new list.
  for (const [courseKey, { page }] of Object.entries(REPLACED_US_COURSES)) {
    app.get(`/courses/${courseKey}`, (_req: Request, res: Response) => res.redirect(301, page));
  }

  app.get(["/llms.txt", "/llms-full.txt"], (req: Request, res: Response) => {
    res.vary("X-Original-Host").vary("X-Forwarded-Host")
      .status(200)
      .set({
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": PUBLIC_SSR_CACHE_CONTROL,
      })
      .end(buildLlmsTxt(publicDocumentHost(req), req.path === "/llms-full.txt"));
  });

  // Exact-path routes only — /blog/:slug is handled by blogSsr.ts
  const staticPaths = STATIC_PAGE_META.map(m => m.path);

  for (const pagePath of staticPaths) {
    app.get(
      pagePath === "/" ? "/" : pagePath,
      async (req: Request, res: Response, next) => {
        // Only handle exact path match (no query string confusion)
        const meta = META_MAP.get(pagePath);
        if (!meta) return res.status(404).send("Not found");

        try {
          const template = getIndexHtml(isDev);
          res.vary("X-Original-Host").vary("X-Forwarded-Host");
          if ((pagePath === "/blog" || pagePath === "/jobs") && siteForHostname(publicDocumentHost(req))?.region === "US") {
            res.setHeader("Cache-Control", "private, no-store");
            return res.redirect(302, `/us${pagePath}${regionalDiscoverySearch(req.originalUrl)}`);
          }
          let renderMeta = { ...regionalPageMeta(meta, publicDocumentHost(req), req.originalUrl.split("?")[1]), requestPath: req.originalUrl };
          let blogUnavailable = false;
          if (pagePath === "/blog") {
            try {
              const posts = await loadBlogLinks();
              const body = (renderMeta.bodyHtml ?? "").replace(/<h2>Featured Articles<\/h2>[\s\S]*?<\/ul>/, () => renderPublicBlogLinks(posts));
              renderMeta = { ...renderMeta, bodyHtml: body };
            } catch {
              blogUnavailable = true;
              renderMeta = { ...renderMeta, bodyHtml: (renderMeta.bodyHtml ?? "").replace(/<h2>Featured Articles<\/h2>[\s\S]*?<\/ul>/, "<h2>Published Articles</h2><p>Articles are temporarily unavailable. Please reload or use the interactive blog when it is ready.</p>") };
            }
          }
          const seoHtml = injectSeoIntoTemplate(template, renderMeta);
          // In dev mode, run Vite's transformIndexHtml so it injects @vite/client
          // and HMR scripts — without this, React never mounts on SSR-served pages.
          const html =
            isDev && vite
              ? await vite.transformIndexHtml(req.originalUrl, seoHtml)
              : withRoutePreloads(seoHtml, req.originalUrl, siteForHostname(publicDocumentHost(req))?.region === "US");
          res
            .status(200)
            .set({
              "Content-Type": "text/html; charset=utf-8",
              "Cache-Control": isDev || blogUnavailable || renderMeta.noStore || !hostnameFromAuthority(req.headers.host) ? "no-store" : PUBLIC_SSR_CACHE_CONTROL,
            })
            .end(html);
        } catch (err) {
          console.error("[pageSsr] Public render unavailable");
          // Known routes keep the SPA shell on transient rendering failures.
          next();
        }
      }
    );
  }
}

/** Export meta map for use in dynamic sitemap */
export { META_MAP };

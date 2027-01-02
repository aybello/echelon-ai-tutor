import { getCourseSeoContent } from "@shared/courseSeoContent";
import { courseDiscovery } from "@shared/courseDiscovery";
import { CoursePracticeCount, TradePracticeCount } from "@/components/CoursePracticeCount";
import { useOperatorInventory } from "@/hooks/useOperatorInventory";
import { Electrician309AExam, Electrician309AFreeAndFaq } from "@/components/electrician309a/CoursePageSections";
import { TexasElectricianExam, TexasElectricianFreeAndFaq } from "@/components/texasElectrician/CoursePageSections";
import { ELECTRICIAN_309A } from "@shared/electrician309aBlueprint";
import { isElectricianCourse, type ElectricianCourseKey } from "@shared/electricianCourses";
import { TEXAS_ELECTRICIAN_MOCK_POOL_SIZE } from "@shared/texasElectricianBlueprint";
import { TEXAS_ELECTRICIAN_LIMITS } from "@shared/texasElectricianPage";
import { useUSExamSchedule } from "@/hooks/useUSExamSchedule";
import type { OperatorInventory } from "@shared/operatorInventory";
import { useEffect, useRef } from "react";
import { Link, Redirect, useRoute, useSearch } from "wouter";
import {
  ArrowRight,
  BookOpenCheck,
  Building2,
  CheckCircle2,
} from "lucide-react";
import {
  Breadcrumbs, CataloguePage, CatalogueHeading, CourseCard, CourseGrid, COURSE_CARD_DESCRIPTION, COURSE_CARD_TERM,
  OfficialRequirements, RegionHero,
} from "@/components/CatalogueParts";
import UsCoursePurchase from "@/components/UsCoursePurchase";
import { usCatalogueProduct } from "@/lib/usCoursePass";
import { REPLACED_US_COURSES, getReleasedUSProduct } from "@shared/usCommercialRelease";
import { US_STATE_NAMES } from "@shared/usStateNames";
import { readUSStudyContext } from "@shared/usStudyContext";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useStructuredData } from "@/hooks/useStructuredData";
import { isAllProvincesCourse, resolveCourseKey } from "@shared/courseRegistry";
import { tradeForCourse } from "@shared/trades";
import { buildPricingHref, courseProvinceHref, individualCheckoutState } from "@shared/funnelNavigation";
import { getStateByCode } from "@shared/usExamRouting";
import { checkoutMarket } from "@/lib/checkoutMarket";
import { formatProductPrice, getActiveIndividualProductByKey, productCurrency, productUnitAmountCents, usPricedProduct } from "@shared/products";
import { hostnameFromAuthority, siteForHostname, SITE_ORIGINS } from "@shared/sitePolicy";
import {
  SITE_URL,
  formatCad,
  getCourseSeoPage,
  getCoursesForRegion,
  getRegionSeoPage,
  type CourseSeoPage,
  type RegionSeoPage,
} from "@shared/seoCatalog";

function graph(nodes: Record<string, unknown>[]) {
  return [{ "@context": "https://schema.org", "@graph": nodes }];
}

const hasReleasedUSPass = (courseKey: string) => {
  const entry = resolveCourseKey(courseKey);
  return Boolean(entry && usCatalogueProduct(entry));
};

/** A state course belongs to the state page it links back to. */
const homeState = (course: CourseSeoPage) =>
  US_STATE_NAMES.find(state => course.regionPath === `/us/states/${state.slug}`);

function canadianPageHref(path: string) {
  return siteForHostname(hostnameFromAuthority(globalThis.window?.location?.host))?.region === "US"
    ? SITE_ORIGINS.CA + path : path;
}

function RegionPage({ page }: { page: RegionSeoPage }) {
  const courses = getCoursesForRegion(page);
  const inventory = useOperatorInventory();
  usePageMeta({
    title: page.title,
    description: page.description,
    path: page.path,
  });
  useStructuredData(
    graph([
      {
        "@type": "CollectionPage",
        "@id": `${SITE_URL}${page.path}#page`,
        name: page.heading,
        description: page.description,
        url: `${SITE_URL}${page.path}`,
        inLanguage: "en-CA",
        about: [
          "water operator certification",
          "wastewater operator certification",
          page.name,
        ],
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
          url: `${SITE_URL}${course.path}`,
          name: course.displayName,
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
          {
            "@type": "ListItem",
            position: 2,
            name: page.name,
            item: `${SITE_URL}${page.path}`,
          },
        ],
      },
    ])
  );

  return (
    <CataloguePage path={page.path}>
      <RegionHero
        crumbs={[{ label: "Home", href: "/" }, { label: "Canada" }, { label: page.name }]}
        name={page.name}
        heading={page.heading}
        summary={page.summary}
        actions={[
          { label: "Browse courses", href: "#courses" },
          { label: "View pricing", href: canadianPageHref("/pricing") },
        ]}
      />
      <OfficialRequirements
        note={page.frameworkNote}
        authorities={[{ name: page.authorityName, url: page.authorityUrl }]}
        independentOf="OWWCO, MOECP, EOCP, WPI, or any provincial certifying authority"
      />
      <section id="courses" className="mx-auto max-w-6xl scroll-mt-20 px-6 pb-16">
        <CatalogueHeading title="Choose the stream and level on your exam">
          Try 15 questions free in any course. Each pass covers one course and is a one-time payment.
        </CatalogueHeading>
        <CourseGrid>
          {courses.map(course => (
            <CourseCard
              key={course.courseKey}
              courseKey={course.courseKey}
              trackLabel={course.trackLabel}
              displayName={course.displayName}
              levelLabel={course.levelLabel}
              count={<CoursePracticeCount courseKey={course.courseKey} inventory={inventory} />}
              description={COURSE_CARD_DESCRIPTION}
              price={formatCad(course.priceCAD)}
              term={COURSE_CARD_TERM}
              href={canadianPageHref(course.path)}
            />
          ))}
        </CourseGrid>
      </section>
    </CataloguePage>
  );
}

/** What each electrician course says about itself on its page. */
const ELECTRICIAN_PAGES: Record<ElectricianCourseKey, {
  Exam: typeof Electrician309AExam; FreeAndFaq: typeof Electrician309AFreeAndFaq; about: string; tools: string[]; limits: string;
}> = {
  [ELECTRICIAN_309A.courseKey]: {
    Exam: Electrician309AExam, FreeAndFaq: Electrician309AFreeAndFaq, about: "Red Seal exam preparation",
    tools: [
      "A free 15-question preview with no account or credit card",
      "Practice questions with circuit drawings, worked calculations and weak-topic tracking",
      "100-question mock exams with a 4-hour timer, weighted to the published Red Seal task counts",
      "Written flashcards, question drills and a matching game",
      "Study notes for all 28 exam tasks and a formula sheet with worked examples",
      "AI-supported explanations for difficult concepts and calculations",
    ],
    limits: "the course teaches code principles but does not reproduce or drill Canadian Electrical Code rules and tables. The real exam refers to the code book, so practise finding rules in your own copy too.",
  },
  "tx-journeyman-electrician": {
    Exam: TexasElectricianExam, FreeAndFaq: TexasElectricianFreeAndFaq, about: "Texas Journeyman Electrician exam preparation",
    tools: [
      "A free 15-question preview with no account or credit card",
      "500 practice questions on the 2026 code, with worked steps for every calculation",
      `Timed mock exams for both parts, drawn from ${TEXAS_ELECTRICIAN_MOCK_POOL_SIZE} questions that practice never shows`,
      "180 written flashcards, question drills and a matching game",
      "Study notes for all 10 topics, with 2026 code points to watch for and where to look in your book",
      "AI-supported explanations for difficult concepts and calculations",
    ],
    limits: TEXAS_ELECTRICIAN_LIMITS,
  },
};

function CoursePage({ course }: { course: CourseSeoPage }) {
  const inventory = useOperatorInventory();
  const search = useSearch();
  const pricingContext = new URLSearchParams(search);
  const family = resolveCourseKey(course.courseKey)?.examFamily;
  const { us, otherSite } = checkoutMarket(course.courseKey, search);
  const base = getActiveIndividualProductByKey(course.courseKey);
  const product = us ? usPricedProduct(base) ?? getReleasedUSProduct(course.courseKey) : base;
  const siteUrl = us ? SITE_ORIGINS.US : SITE_URL;
  const example = getCourseSeoContent(course.courseKey);
  const electrician = isElectricianCourse(course.courseKey) ? ELECTRICIAN_PAGES[course.courseKey] : undefined;
  const discovery = courseDiscovery(course, us);
  const { guidance } = discovery;
  // Region pages list operator courses only, so another trade's page sits directly under Home.
  const region = tradeForCourse(course.courseKey) === "water" ? { label: discovery.regionLabel, href: discovery.regionPath } : undefined;
  // A US course is bought here. Canadian passes keep the pricing page, where
  // the province is confirmed before checkout.
  const buysHere = us && !otherSite && hasReleasedUSPass(course.courseKey);
  const visitorState = readUSStudyContext(search).state?.code ?? homeState(course)?.code;
  useUSExamSchedule(us ? visitorState : undefined);
  // A shared course can be opened from a state that does not use it. It stays
  // on sale, with a note about that state, but is not recorded as a match.
  const buyingState = visitorState && getStateByCode(individualCheckoutState(course.courseKey, visitorState))?.code;
  if (us) pricingContext.set("country", "US");
  else pricingContext.delete("country");
  const pricingHref = buildPricingHref(
    course.courseKey,
    family === "ontario" && !isAllProvincesCourse(course.courseKey) ? "ON" : pricingContext.get("province"),
    pricingContext.toString(),
  );
  usePageMeta({
    title: discovery.title,
    description: discovery.description,
    path: course.path,
    usOnly: us,
  });
  // "Unlock all questions" and Pricing link straight to the pass. The browser looks for it
  // before this page has drawn it, so go there once it exists.
  const passRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (window.location.hash === "#exam-pass") passRef.current?.scrollIntoView({ block: "start" });
  }, [course.path]);
  useStructuredData(
    graph([
      {
        "@type": "Course",
        "@id": `${siteUrl}${course.path}#course`,
        name: course.displayName,
        description: discovery.description,
        url: `${siteUrl}${course.path}`,
        inLanguage: us ? "en-US" : "en-CA",
        ...(course.levelLabel ? { educationalLevel: course.levelLabel } : {}),
        about: [
          course.trackLabel,
          discovery.jurisdictionLabel,
          electrician?.about ?? "operator certification exam preparation",
        ],
        provider: {
          "@type": "EducationalOrganization",
          name: "Echelon Institute",
          url: SITE_URL,
        },
        hasCourseInstance: {
          "@type": "CourseInstance",
          courseMode: "online",
        },
        offers: product && {
          "@type": "Offer",
          price: (productUnitAmountCents(product) / 100).toFixed(0),
          priceCurrency: productCurrency(product).toUpperCase(),
          availability: "https://schema.org/InStock",
          url: `${siteUrl}${pricingHref}`,
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
          ...(region ? [{
            "@type": "ListItem",
            position: 2,
            name: region.label,
            item: `${siteUrl}${region.href}`,
          }] : []),
          {
            "@type": "ListItem",
            position: region ? 3 : 2,
            name: course.displayName,
            item: `${siteUrl}${course.path}`,
          },
        ],
      },
    ])
  );

  const tools = electrician?.tools ?? [
    "A free 15-question preview with no account or credit card",
    "Course-specific practice with explanations and weak-topic tracking",
    "A timed mock exam for a realistic readiness check",
    course.flashcardPath
      ? "Digital flashcards for recall and review"
      : "Process guides and formula support",
    "AI-supported explanations for difficult concepts and calculations",
  ];

  return (
    <CataloguePage path={course.path} us={us}>
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-6 py-14 sm:py-20">
          <Breadcrumbs
            items={[
              { label: "Home", href: "/" },
              ...(region ? [region] : []),
              { label: course.displayName },
            ]}
          />
          <div className="mt-10 grid items-start gap-10 lg:grid-cols-[1.45fr_0.75fr]">
            <div>
              <div className="flex flex-wrap gap-2">
                {[
                  discovery.jurisdictionLabel,
                  course.trackLabel,
                  course.levelLabel,
                ].filter(Boolean).map(label => (
                  <span
                    key={label}
                    className="rounded-full bg-blue-50 px-3 py-1 text-sm font-semibold text-blue-800"
                  >
                    {label}
                  </span>
                ))}
              </div>
              <h1 className="mt-5 text-4xl font-black tracking-tight text-slate-950 sm:text-5xl">
                {course.heading}
              </h1>
              <p className="mt-5 max-w-3xl text-lg leading-8 text-slate-600">
                {discovery.description}
              </p>
              <div className="mt-3 text-blue-800">
                {electrician ? <TradePracticeCount courseKey={course.courseKey} /> : <CoursePracticeCount courseKey={course.courseKey} inventory={inventory} />}
              </div>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href={us ? courseProvinceHref(course.quizPath, course.courseKey, null, pricingContext.toString()) : course.quizPath}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-3 font-bold text-white shadow-sm hover:bg-blue-800"
                >
                  Start the free preview <ArrowRight size={17} />
                </Link>
                <a
                  href={buysHere ? "#exam-pass" : otherSite ?? pricingHref}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 font-bold text-slate-900"
                >
                  View Exam Pass pricing
                </a>
              </div>
            </div>
            <aside id="exam-pass" ref={passRef} aria-label="Individual Exam Pass" className="scroll-mt-20 rounded-2xl border border-slate-200 bg-slate-50 p-6 shadow-sm">
              <p className="text-sm font-semibold text-slate-500">
                Individual Exam Pass
              </p>
              <p className="mt-2 text-3xl font-black">
                {product && formatProductPrice(product)}
              </p>
              <p className="mt-1 text-sm text-slate-600">
                One course · 12 months from successful payment · one-time payment
              </p>
              {buysHere ? (
                <UsCoursePurchase courseKey={course.courseKey} stateCode={buyingState} visitorState={visitorState} source="us-course-page" compact />
              ) : (
                <a
                  href={otherSite ?? pricingHref}
                  className="mt-5 flex min-h-12 items-center justify-center rounded-xl bg-blue-700 px-5 py-3 font-bold text-white shadow-sm hover:bg-blue-800"
                >
                  Get this Exam Pass
                </a>
              )}
              {/* Team plans cover operator courses, so an electrician pass does not offer one. */}
              {!electrician && <div className="mt-5 border-t border-slate-200 pt-5 text-sm leading-6 text-slate-600">
                Need {us ? "licenses" : "licences"} for a utility or municipality?{" "}
                <Link
                  href={us ? "/us/teams" : "/teams"}
                  className="font-semibold text-blue-700 hover:underline"
                >
                  Explore Echelon Teams
                </Link>
                .
              </div>}
            </aside>
          </div>
        </div>
      </section>

      {example && electrician && <electrician.Exam example={example} />}
      {example && !electrician && (
        <section
          aria-labelledby="course-example-heading"
          className="mx-auto max-w-6xl px-6 pt-12"
        >
          <div className="grid gap-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 lg:grid-cols-[1fr_1.3fr]">
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.14em] text-blue-700">
                What to study
              </p>
              <h2 id="course-example-heading" className="mt-2 text-2xl font-bold tracking-tight text-slate-950">
                {course.displayName}
              </h2>
              <p className="mt-3 leading-7 text-slate-700">{example.focus}</p>
              <details className="mt-5 border-t border-slate-200 pt-4">
                <summary className="cursor-pointer font-semibold leading-6 text-blue-800">
                  {example.faqQuestion}
                </summary>
                <p className="mt-3 leading-7 text-slate-700">{example.faqAnswer}</p>
              </details>
            </div>
            <div className="rounded-xl bg-blue-50 p-5 sm:p-6">
              <h3 className="text-sm font-bold uppercase tracking-[0.14em] text-blue-800">
                Worked example
              </h3>
              <p className="mt-3 text-lg font-semibold leading-7 text-slate-950">{example.question}</p>
              <p className="mt-4 border-t border-blue-200 pt-4 leading-7 text-slate-700">{example.explanation}</p>
            </div>
          </div>
        </section>
      )}

      <section className="mx-auto grid max-w-6xl gap-8 px-6 py-14 lg:grid-cols-[1.1fr_0.9fr]">
        <article>
          <p className="text-sm font-bold uppercase tracking-[0.14em] text-blue-700">
            Included study tools
          </p>
          <h2 className="mt-2 text-3xl font-black tracking-tight">
            What your Exam Pass includes
          </h2>
          <ul className="mt-7 space-y-4">
            {tools.map(tool => (
              <li
                key={tool}
                className="flex gap-3 rounded-xl border border-slate-200 bg-white p-4"
              >
                <CheckCircle2
                  className="mt-0.5 shrink-0 text-blue-700"
                  size={20}
                />
                <span className="leading-6 text-slate-700">{tool}</span>
              </li>
            ))}
          </ul>
          {electrician && <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 leading-6 text-slate-800">
            <strong>What it does not cover:</strong> {electrician.limits}
          </p>}
        </article>
        <article className="rounded-2xl bg-slate-950 p-7 text-white">
          <BookOpenCheck size={30} className="text-blue-300" />
          <h2 className="mt-5 text-2xl font-bold">
            Check your certification requirements
          </h2>
          <p className="mt-4 leading-7 text-slate-300">
            {guidance.text}
          </p>
          <p className="mt-3 leading-7 text-slate-300">
            Echelon provides independent preparation. Only your certifying
            authority can issue a certificate.
          </p>
          <a
            href={guidance.href}
            className="mt-6 inline-flex items-center gap-2 font-bold text-blue-300 hover:underline"
          >
            <Building2 size={17} /> {guidance.label}
          </a>
          {guidance.also && <a
            href={guidance.also.href}
            className="mt-4 flex w-fit items-center gap-2 font-bold text-blue-300 hover:underline"
          >
            <Building2 size={17} /> {guidance.also.label}
          </a>}
        </article>
      </section>
      {example && electrician && <electrician.FreeAndFaq example={example} />}
    </CataloguePage>
  );
}

export default function SeoLandingPage() {
  const [courseMatch, courseParams] = useRoute("/courses/:courseKey");
  const [regionMatch, regionParams] = useRoute("/canada/:regionSlug");

  if (courseMatch) {
    const replaced = Object.hasOwn(REPLACED_US_COURSES, courseParams.courseKey) && REPLACED_US_COURSES[courseParams.courseKey];
    if (replaced) return <Redirect to={replaced.page} replace />;
    const course = getCourseSeoPage(courseParams.courseKey);
    // The two Canadian Class I water banks have separate US courses. Never
    // substitute a different bank or show a Canadian offer on its US URL.
    if (course && course.courseKey.startsWith("wpi-") && siteForHostname(hostnameFromAuthority(globalThis.window?.location?.host))?.region === "US"
      && !usPricedProduct(getActiveIndividualProductByKey(course.courseKey))) {
      return <Redirect to="/us/courses" />;
    }
    return course ? <CoursePage course={course} /> : <Redirect to="/404" />;
  }
  if (regionMatch) {
    const region = getRegionSeoPage(regionParams.regionSlug);
    return region ? <RegionPage page={region} /> : <Redirect to="/404" />;
  }
  return <Redirect to="/404" />;
}

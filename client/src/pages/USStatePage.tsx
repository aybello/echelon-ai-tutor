import { useMemo } from "react";
import { useParams, useSearch } from "wouter";
import {
  CatalogueHeading, CataloguePage, CourseCard, CourseGrid, OfficialRequirements, RegionHero, type HeroAction,
} from "@/components/CatalogueParts";
import { CoursePracticeCount } from "@/components/CoursePracticeCount";
import USMockFinder from "@/components/USMockFinder";
import USProgramSources from "@/components/USProgramSources";
import { useOperatorInventory } from "@/hooks/useOperatorInventory";
import { useUSExamSchedule } from "@/hooks/useUSExamSchedule";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useStructuredData } from "@/hooks/useStructuredData";
import { hasNeweaPractice, neweaGrade, neweaHref } from "@/lib/newea";
import { getStateBySlug, getUSProgramCoverage, resolveUSProgram, US_RESEARCH_CHECKED_DATE, US_STREAMS } from "@/lib/stateConfig";
import { usStateCardGroups } from "@/lib/usStateCourses";
import { wastewaterStudy } from "@/lib/wastewaterStudy";
import { wastewaterProductKey } from "@shared/wastewaterPaths";
import { listedEdition } from "@/lib/wastewaterOffer";
import { nyPracticeHref } from "@shared/nyGradePractice";
import { nyStudyChoice } from "@/lib/usGradeLinks";
import { SITE_ORIGINS } from "@shared/sitePolicy";
import { selectedUSCatalogueCourse, usCatalogueCourses, type USStateConfig } from "@shared/usExamRouting";
import { shortAuthorityName, usLocalLevels, usProgramSummary, usRegistrationCheck } from "@shared/usProgramSummary";
import { usStateSeo } from "@shared/usStateSeo";

const reviewMonth = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const INDEPENDENT_OF = "WPI, ABC, or any state certifying authority";

/** One link for each body that certifies operators in the state. */
function authorities(state: USStateConfig) {
  const found = new Map<string, { name: string; url: string }>();
  for (const program of state.programs) {
    const name = program.authorityName && shortAuthorityName(program.authorityName);
    if (name && program.authorityUrl && !found.has(name)) found.set(name, { name, url: program.authorityUrl });
  }
  return [...found.values()];
}

function Message({ path, heading, text, action }: { path: string; heading: string; text: string; action: HeroAction }) {
  return <CataloguePage path={path} us>
    <section className="mx-auto max-w-3xl px-6 py-20">
      <h1 className="text-3xl font-black tracking-tight">{heading}</h1>
      <p role="alert" className="mt-4 leading-7 text-slate-600">{text}</p>
      <a href={action.href} className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-blue-700 px-5 py-3 font-bold text-white">{action.label}</a>
    </section>
  </CataloguePage>;
}

export default function USStatePage() {
  const inventory = useOperatorInventory();
  const params = useParams<{ slug: string }>();
  const state = getStateBySlug(params.slug ?? "");
  const nextChange = useUSExamSchedule(state?.code);
  const query = new URLSearchParams(useSearch());
  const selected = US_STREAMS.find(item => item.key === query.get("stream"));
  const meta = state && usStateSeo(state);
  usePageMeta(meta ?? { title: "State Not Found | Echelon Institute", description: "The requested state page does not exist.", noindex: true });
  const catalogue = state ? usCatalogueCourses(state, selected?.key) : [];
  const available = !selected || catalogue.length > 0;
  const grades = query.getAll("grade");
  const requestedGrade = grades.length === 1 ? grades[0] : null;
  const ny = nyStudyChoice(state?.code, query);
  const regional = hasNeweaPractice(state?.code, selected?.key);
  const regionalGrade = (regional && neweaGrade(requestedGrade)) || undefined;
  const groups = useMemo(
    () => state ? usStateCardGroups(state, inventory, selected?.key, regionalGrade && neweaHref(state.code, regionalGrade), ny) : [],
    [state, inventory, selected, regionalGrade, ny, nextChange],
  );
  const cards = useMemo(() => groups.flatMap(group => group.cards), [groups]);
  const path = `/us/states/${params.slug}`;
  useStructuredData(state ? [{
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ItemList",
        name: `${state.name} operator exam-prep courses`,
        itemListElement: cards.filter(card => card.courseKey).map((card, index) => ({
          "@type": "ListItem", position: index + 1, name: card.displayName, url: `${SITE_ORIGINS.US}/courses/${card.courseKey}`,
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_ORIGINS.US },
          { "@type": "ListItem", position: 2, name: "States", item: `${SITE_ORIGINS.US}/us/states` },
          { "@type": "ListItem", position: 3, name: state.name, item: SITE_ORIGINS.US + path },
        ],
      },
    ],
  }] : []);

  if (!state || !meta) return <Message path={path} heading="State Not Found" text="We couldn’t find that state." action={{ label: "View all states", href: "/us/states" }} />;
  if (query.getAll("stream").length > 1 || (query.has("stream") && !selected)) {
    return <Message path={path} heading={meta.h1} text="We couldn’t identify the certification stream in this link." action={{ label: "Show all streams", href: path }} />;
  }

  const requestedCourse = query.getAll("usProduct").length === 1 ? query.get("usProduct") : undefined;
  const chosen = selectedUSCatalogueCourse(catalogue, requestedCourse);
  const returnQuery = new URLSearchParams({ state: state.code });
  if (selected && available) returnQuery.set("stream", selected.key);
  if (chosen) returnQuery.set("usProduct", chosen.courseKey);
  const edition = selected && listedEdition(inventory, state.code, selected.key);
  const study = wastewaterStudy(state.code, selected?.key, available, !!edition);
  const pass = edition && wastewaterProductKey(edition.stream);
  // A wastewater grade guide stays free even when sales for its pass pause.
  // Link to its price anchor only if the live inventory can render that offer.
  const prices = new URLSearchParams({ state: state.code });
  if (selected && (available || edition)) {
    prices.set("stream", selected.key);
  }
  if (chosen) prices.set("usProduct", chosen.courseKey);
  else if (pass && query.getAll("usProduct").length === 1 && query.get("usProduct") === pass) prices.set("usProduct", pass);
  if (ny && prices.has("stream")) prices.set("grade", ny.grade);
  const regionalAction = { label: regionalGrade ? `Return to Grade ${regionalGrade} NEWEA practice` : "Try free NEWEA practice", href: neweaHref(state.code, regionalGrade) };

  const main: HeroAction = study?.kind === "local" ? { label: "Open guide and practice", href: study.href }
    : regional && !available ? regionalAction
    : ny ? { label: `Return to Grade ${ny.grade} study guide`, href: nyPracticeHref(ny, "guide") }
    : study?.kind === "ny" ? { label: "Open the free grade guide", href: study.href }
    : chosen ? { label: `Return to ${chosen.displayName}`, href: `/us/courses?${returnQuery}` }
    : { label: "Browse courses", href: "#courses" };
  const actions = [
    main,
    ...(main.href === "#courses" ? [] : [{ label: "Browse courses", href: "#courses" }]),
    ...(regional && available ? [regionalAction] : []),
    { label: "View pricing", href: `/us/courses?${prices}#course-prices` },
  ];
  const programs = selected ? [selected, ...US_STREAMS.filter(item => item !== selected)] : US_STREAMS;

  return <CataloguePage path={path} us inventory={inventory}>
    <RegionHero
      crumbs={[{ label: "Home", href: "/" }, { label: "States", href: "/us/states" }, { label: state.name }]}
      name={state.name}
      heading={meta.h1}
      summary={`Practice questions, timed mock exams and flashcards for ${state.name} operators. ${meta.focus}`}
      actions={actions}
    >
      {selected && !available && !study && <p role="status" className="mt-4 text-blue-100">
        No {selected.label.toLowerCase()} course is listed for {state.name} yet. See the other streams below.
      </p>}
    </RegionHero>
    <OfficialRequirements note={usRegistrationCheck(state)} authorities={authorities(state)} independentOf={INDEPENDENT_OF} />
    <section id="courses" className="mx-auto max-w-6xl scroll-mt-20 px-6 pb-16">
      <CatalogueHeading title="Choose the stream and level on your exam">
        Start with a free quiz preview or study guide. Each pass covers one course and is a one-time payment.
      </CatalogueHeading>
      <USMockFinder key={[state.code, selected?.key, requestedCourse, ny?.grade].join(":")} state={state} initialStream={selected?.key}
        product={chosen?.courseKey} grade={ny?.grade} nextChange={nextChange} />
      {/* A state can list 17 courses. Each stream gets its own short list, with links to jump between them. */}
      {groups.length > 1 && cards.length > 6 && (
        <nav aria-label="Streams on this page" className="mt-6 flex flex-wrap gap-2">
          {groups.map(group => (
            <a key={group.key} href={`#courses-${group.key}`} className="inline-flex min-h-11 items-center rounded-full border border-slate-300 bg-white px-4 text-sm font-bold text-slate-900 hover:border-blue-700">
              {group.label} <span className="ml-2 font-semibold text-slate-600">{group.cards.length}</span>
            </a>
          ))}
        </nav>
      )}
      {groups.map(group => (
        <section key={group.key} data-stream-group={group.key} aria-labelledby={groups.length > 1 ? `courses-${group.key}` : undefined} className={groups.length > 1 ? "mt-10" : undefined}>
          {groups.length > 1 && (
            <h3 id={`courses-${group.key}`} className="scroll-mt-24 text-xl font-black tracking-tight text-slate-950">{group.label}</h3>
          )}
          <CourseGrid tight={groups.length > 1}>
            {group.cards.map(card => (
              <CourseCard
                key={card.key}
                headingLevel={groups.length > 1 ? 4 : 3}
                courseKey={card.courseKey}
                trackLabel={card.trackLabel}
                displayName={card.displayName}
                levelLabel={card.levelLabel}
                count={card.courseKey && <CoursePracticeCount courseKey={card.courseKey} inventory={inventory} />}
                description={card.description}
                price={card.price}
                term={card.term}
                href={card.href}
                linkLabel={card.linkLabel}
              >
                {card.lesson && <a href={card.lesson.href} className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-blue-700 underline">{card.lesson.label}</a>}
              </CourseCard>
            ))}
          </CourseGrid>
        </section>
      ))}
    </section>
    <section id="exam-details" className="mx-auto max-w-6xl scroll-mt-20 px-6 pb-16">
      <CatalogueHeading eyebrow="Exam details" title={`How ${state.name} certifies operators`}>
        Open a stream for its levels, exam and official sources.
      </CatalogueHeading>
      <div className="mt-8 grid gap-3">
        {programs.map(stream => {
          const evidence = state.programs.find(item => item.stream === stream.key)!;
          const program = resolveUSProgram(evidence);
          const coverage = getUSProgramCoverage(program);
          return <details key={state.code + stream.key} data-program={stream.key} open={stream === selected || undefined} className="rounded-2xl border border-slate-200 bg-white px-6 py-2">
            <summary className="min-h-11 cursor-pointer py-3 text-lg font-bold text-slate-950">{stream.label}</summary>
            <div className="grid gap-3 border-t border-slate-200 py-4 leading-7 text-slate-700">
              {program.authorityName && <p><strong className="text-slate-950">{program.formatReviewedAt ? "Program contact" : "Certified by"}:</strong> {program.authorityName.replace(/\s{2,}-\s+/g, ", ")}</p>}
              <p><strong className="text-slate-950">Levels:</strong> {usLocalLevels(program)}</p>
              <p>{coverage.kind === "exam-not-offered" && !program.formatReviewedAt
                ? `${coverage.label}. ${coverage.note}` : usProgramSummary(state, evidence)}</p>
              <p className="text-sm text-slate-600">Exam information checked {reviewMonth.format(new Date(program.formatReviewedAt ?? US_RESEARCH_CHECKED_DATE))}.</p>
              {program.authorityUrl && <p><a href={program.authorityUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold text-blue-700 underline">Official program information</a></p>}
              <USProgramSources stateCode={state.code} program={program} />
            </div>
          </details>;
        })}
      </div>
      <a href={selected ? `/us/states?stream=${selected.key}` : "/us/states"} className="mt-8 inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-5 py-3 font-bold text-slate-900">View all states</a>
    </section>
  </CataloguePage>;
}

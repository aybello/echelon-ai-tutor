import { nyWaterGrade } from "@shared/nyExamPrep";
import { listedEdition } from "@/lib/wastewaterOffer";
import { wastewaterPassHref } from "@shared/wastewaterPaths";
import { alaskaPondHref } from "@/lib/usWastewaterLesson";
import { wastewaterStudy } from "@/lib/wastewaterStudy";
import { useOperatorInventory } from "@/hooks/useOperatorInventory";
import { hasNYGuide, nyGrade } from "@/lib/nyWastewaterGuide";
import { hasNeweaPractice, neweaGrade, neweaHref } from "@/lib/newea";
import USCourseCard from "@/components/USCourseCard";
import { combinedUSWaterPracticeScope, selectedUSCatalogueCourse, usCatalogueCourses } from "@shared/usExamRouting";
import { Link, useParams, useSearch } from "wouter";
import { usePageMeta } from "@/hooks/usePageMeta";
import USPageLayout, { USHero } from "@/components/USPageLayout";
import { getStateBySlug, US_STREAMS, US_RESEARCH_CHECKED_DATE, getUSProgramCoverage, matchedUSCourses, independentUSPracticeCourses, usProgramLabel, resolveUSProgram } from "@/lib/stateConfig";

// Keep the review records in usExamResearch for maintainers. Show learners
// how to verify the scope instead of publishing internal research instructions.
const examChecks: Partial<Record<string, string>> = {
  OR: "Confirm the stream and grade on your DEQ exam approval. The Small Wastewater System exam is separate from Grades I–IV.",
  VA: "Virginia numbers wastewater treatment classes in reverse order from WPI. Use the class on your DPOR approval and check the exam edition before choosing a pass.",
  MS: "MDEQ treatment Classes I–IV have grade-specific study plans. Voluntary collection Classes I-C and II-C are separate. General practice does not establish a class match.",
  MO: "For exams from January 1, 2027, match the grade on your Missouri DNR notice. Distribution Systems 1, 2 and 3 use WPI Classes II, III and IV. Voluntary collection and CAFO exams are separate.",
  NV: "Verify your grade with NWEA. Wastewater treatment certification is mandatory. Collection certification is voluntary.",
  SC: "Check the exact license type and level on your exam notice. The Biological Wastewater license and the voluntary WEASC collection credential follow different rules.",
  GA: "Use your Georgia class when choosing a course. The WPI class numbers for biological treatment differ from Georgia’s. Collection has a single separate certificate.",
  AZ: "Verify the profession, grade and testing arrangements with ADEQ. Grade 1 is the usual entry point. Ask ADEQ about approval before testing early or skipping a grade.",
  AK: "Confirm your facility classification, required level and current exam edition with Alaska DEC. The small water system exams and wastewater stabilization pond exam have separate requirements.",
  TX: "Confirm the class on your TCEQ approval and the current testing arrangements before booking. Unlisted credentials need a separate review. Exam preparation does not replace approved training, experience or licensing fees.",
};

export default function USStatePage() {
  const inventory = useOperatorInventory();
  const params = useParams<{ slug: string }>();
  const state = getStateBySlug(params.slug ?? "");
  const query = new URLSearchParams(useSearch());
  const requested = query.get("stream");
  const selected = US_STREAMS.find(item => item.key === requested);
  usePageMeta({ title: state ? `${state.name} Operator Exam Routes | Echelon Institute` : "State Not Found | Echelon Institute", description: state ? `Check ${state.name} water and wastewater exam programs, official sources and confirmed shared WPI course matches. State-specific courses are listed separately.` : "The requested state page does not exist.", noindex: !state });
  if (!state) return <USPageLayout><main className="us-main"><h1>State Not Found</h1><Link href="/us/states" className="us-action">View all states</Link></main></USPageLayout>;
  if (query.getAll("stream").length > 1 || (query.has("stream") && !selected)) {
    return <USPageLayout><main className="us-main">
      <h1>{state.name} operator exam preparation</h1>
      <p role="alert">We couldn’t identify the certification stream in this link.</p>
      <Link className="us-action" href={`/us/states/${state.slug}`}>Show all streams</Link>
    </main></USPageLayout>;
  }
  const examCheck = examChecks[state.code];
  const streams = selected ? [selected, ...US_STREAMS.filter(item => item !== selected)] : US_STREAMS;
  const catalogue = usCatalogueCourses(state, selected?.key);
  const available = !selected || catalogue.length > 0;
  const chosen = query.getAll("usProduct").length === 1
    ? selectedUSCatalogueCourse(catalogue, query.get("usProduct")) : undefined;
  const returnQuery = new URLSearchParams({ state: state.code });
  if (selected && available) returnQuery.set("stream", selected.key);
  if (chosen) returnQuery.set("usProduct", chosen.courseKey);
  const study = wastewaterStudy(state.code, selected?.key, available);
  const guide = !available && selected && hasNYGuide(state.code, selected.key) ? selected.key : undefined;
  const waterGrade = state.code === "NY" && query.getAll("grade").length === 1
    ? nyWaterGrade(selected?.key, query.get("grade")) : undefined;
  if (waterGrade) returnQuery.set("grade", waterGrade);
  const grade = guide && query.getAll("grade").length === 1 ? nyGrade(guide, query.get("grade"))?.grade : undefined;
  const selectedNewea = hasNeweaPractice(state.code, selected?.key);
  const practiceGrade = selectedNewea && query.getAll("grade").length === 1 ? neweaGrade(query.get("grade")) : undefined;
  const practiceLabel = practiceGrade ? `Return to Grade ${practiceGrade} NEWEA practice` : "Try free NEWEA practice";
  const texasClassD = matchedUSCourses(state).find(course => course.courseKey === "us-texas-class-d-water");
  const combinedWater = texasClassD ?? independentUSPracticeCourses(state).find(course => combinedUSWaterPracticeScope(course.courseKey));
  return <USPageLayout>
    <USHero title={`${state.name} operator exam preparation`}>
      <span className="us-badge">{state.code} · Research baseline {US_RESEARCH_CHECKED_DATE}</span>
      <p>Choose your certification stream first. We link shared WPI courses only where the standardized exam and class match are confirmed. Other programs need separate preparation.</p>
      {selectedNewea && <p>Practice for NEWEA’s voluntary regional collection certification, Grades I–IV.</p>}
      {study?.kind === "local" && <p>Try three practice questions and check the credential requirements.</p>}
      {selected && !available && !study && <p role="status">No {selected.label.toLowerCase()} course is listed for {state.name} yet. The exam information for this stream is shown first.</p>}
      {study?.kind === "local" ? <Link className="us-action" href={study.href}>Open guide and practice</Link>
      : selectedNewea && !available ? <Link className="us-action" href={neweaHref(state.code, practiceGrade)}>{practiceLabel}</Link>
      : guide ? <Link className="us-action" href={`/us/courses?state=NY&stream=${guide}${grade ? `&grade=${grade}` : ""}`}>
        {grade ? `Return to Grade ${grade} study guide` : "Open the free grade guide"}
      </Link> : <Link href={`/us/courses?${returnQuery}`} className="us-action">
        {waterGrade ? `Return to Grade ${waterGrade} study guide` : chosen ? `Return to ${chosen.displayName}` : selected ? available ? `View ${selected.label} courses` : `Browse other ${state.name} courses` : "View courses and practice"}
      </Link>}
      {selectedNewea && available && <p><Link className="us-text-link" href={neweaHref(state.code, practiceGrade)}>{practiceLabel}</Link></p>}
    </USHero>
    <main className="us-main">
      <div className="us-notice"><h2>Confirm your exact exam</h2><p>Local grade names may not match WPI class numbers. Your authority sets eligibility, rules, exam dates, passing requirements and calculator policies. A WPI course is not a state-approved licence or a guarantee of complete exam coverage.</p></div>
      {streams.map(stream => {
        const program = resolveUSProgram(state.programs.find(item => item.stream === stream.key)!);
        const coverage = getUSProgramCoverage(program);
        const matches = matchedUSCourses(state, stream.key);
        const hasClassD = matches.some(course => course.courseKey === texasClassD?.courseKey);
        const courses = matches.filter(course => course.courseKey !== texasClassD?.courseKey);
        const practiceCourses = independentUSPracticeCourses(state, stream.key)
          .filter(course => !matches.some(matched => matched.courseKey === course.courseKey));
        const hasCombinedPractice = practiceCourses.some(course => course.courseKey === combinedWater?.courseKey);
        const otherPractice = practiceCourses.filter(course => course.courseKey !== combinedWater?.courseKey);
        const edition = listedEdition(inventory, state.code, stream.key);
        const option = wastewaterStudy(state.code, stream.key, !!(matches.length || practiceCourses.length));
        const newea = hasNeweaPractice(state.code, stream.key);
        return <section key={stream.key} className="us-card us-program" data-program={stream.key}>
          <span className={`us-badge us-coverage-${coverage.kind}`} data-coverage={coverage.kind}>{matches.some(course => course.examFamily === "us-state") ? "State-specific preparation available" : courses.length === 0 && practiceCourses.length > 0 ? "Independent practice available" : usProgramLabel(program)}</span><h2>{stream.label}</h2>
          {program.authorityName && <p><strong>Program authority:</strong> {program.authorityName}</p>}
          <p><strong>Local levels:</strong> {program.localLevels || "Not confirmed"}</p>
          <p>{program.note}</p>
          <p className="us-coverage-note"><strong>{coverage.label}.</strong> {coverage.note}</p>
          {program.authorityUrl && <a href={program.authorityUrl} target="_blank" rel="noopener noreferrer">Official program information</a>}
          {state.code === "AK" && stream.key === "wastewater-treatment" &&
            <p><Link className="us-text-link" href={alaskaPondHref}>Free guide for Alaska’s separate stabilization pond exam (WWSP)</Link></p>}
          {hasClassD && <p><a href="#combined-water">Texas Class D covers both water treatment and distribution</a></p>}
          {hasCombinedPractice && <p><a href="#combined-water">View independent practice for water treatment and distribution</a></p>}
          {courses.length > 0 && <div className="us-card-grid us-course-grid">{courses.map(course =>
            <USCourseCard inventory={inventory} key={course.courseKey} course={course} state={state} />)}</div>}
          {edition && <div className="us-actions"><Link className="us-action" href={wastewaterPassHref(edition.stream, state.code)}>
            View {stream.label.toLowerCase()} study pass
          </Link></div>}
          {option?.kind === "local" ? <Link className="us-action" href={option.href}>{stream.label} guide and practice</Link>
            : !matches.length && !practiceCourses.length && hasNYGuide(state.code, stream.key)
            ? <div className="us-actions"><Link className="us-action us-action-secondary"
                href={`/us/courses?state=NY&stream=${stream.key}${guide === stream.key && grade ? `&grade=${grade}` : ""}`}>
                {stream.label} study guide
              </Link></div>
            : !matches.length && !practiceCourses.length && !newea && <p><strong>No state-matched course is linked for this stream yet.</strong> {program.examSystem === "not-offered" ? "Check with the authority about the certification path for your role." : "We need a verified local course or class mapping before presenting one as a match."}</p>}
          {newea && <div>
            <h3>NEWEA collection practice</h3>
            <p>Choose Grade I, II, III or IV for free practice questions. NEWEA offers voluntary regional certification for collection operators. Check which credential your employer requires.</p>
            <Link className={matches.length || practiceCourses.length ? "us-text-link" : "us-action"} href={neweaHref(state.code, practiceGrade)}>{practiceLabel}</Link>
          </div>}
          {otherPractice.length > 0 && <div data-independent-practice>
            <h3>Independent practice</h3>
            <p>Try 15 original questions. Course passes include 12 months of access with a one-time payment.</p>
            <div className="us-card-grid us-course-grid">{otherPractice.map(course =>
              <USCourseCard inventory={inventory} key={course.courseKey} course={course} state={state} independent />)}</div>
          </div>}
          {program.sources.length > 0 && <details><summary>Sources and exam scope</summary><ul>{program.sources.map((source, index) => <li key={`${source.url}-${index}`}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a><p>{source.evidence}</p></li>)}</ul></details>}
        </section>;
      })}
      {combinedWater && <section id="combined-water" className="us-course-section" data-independent-practice={!texasClassD || undefined}>
        <h2>Combined water treatment and distribution</h2>
        <div className="us-card-grid us-course-grid"><USCourseCard inventory={inventory} course={combinedWater} state={state} independent={!texasClassD} /></div>
      </section>}
      {examCheck ? <section className="us-card us-program">
        <h2>Before you register</h2>
        <p>{examCheck}</p>
      </section> : <>
        {state.dedicatedCourseNeeds.length > 0 && <section className="us-card us-program">
          <h2>Dedicated course research</h2>
          <p>{state.code === "PA" ? "Class E distribution and E4 collection practice are linked above. Other Pennsylvania credentials remain research needs. These practice banks are not official exam blueprints." : "Available practice courses are listed above. The items below still need scope or local exam-mapping research. They are not a promise of complete coverage."}</p>
          <ul>{state.dedicatedCourseNeeds.map(item => <li key={item}>{item}</li>)}</ul>
        </section>}
        {state.limits.length > 0 && <section className="us-card us-program"><h2>What still needs confirmation</h2><ul>{state.limits.map(item => <li key={item}>{item}</li>)}</ul></section>}
      </>}
      <Link href={selected ? `/us/states?stream=${selected.key}` : "/us/states"} className="us-action us-action-secondary">Back to all states</Link>
    </main>
  </USPageLayout>;
}

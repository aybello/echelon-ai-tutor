import { CoursePracticeCount } from "@/components/CoursePracticeCount";
import { inventoryDate } from "@shared/operatorInventory";
import { useOperatorInventory } from "@/hooks/useOperatorInventory";
import UsCoursePurchase from "@/components/UsCoursePurchase";
import { Link, useParams } from "wouter";
import { usePageMeta } from "@/hooks/usePageMeta";
import USPageLayout, { USHero } from "@/components/USPageLayout";
import { getStateBySlug, US_STREAMS, US_RESEARCH_CHECKED_DATE, getUSProgramCoverage, matchedUSCourses, independentUSPracticeCourses, usCourseHref, usProgramLabel, resolveUSProgram } from "@/lib/stateConfig";

export default function USStatePage() {
  const inventory = useOperatorInventory();
  const texasCount = inventory.countFor("us-texas-class-d-water");
  const params = useParams<{ slug: string }>();
  const state = getStateBySlug(params.slug ?? "");
  usePageMeta({ title: state ? `${state.name} Operator Exam Routes | Echelon Institute` : "State Not Found | Echelon Institute", description: state ? `Check ${state.name} water and wastewater exam programs, official sources and confirmed shared WPI course matches. State-specific courses are listed separately.` : "The requested state page does not exist.", noindex: !state });
  if (!state) return <USPageLayout><main className="us-main"><h1>State Not Found</h1><Link href="/us/states" className="us-action">View all states</Link></main></USPageLayout>;
  return <USPageLayout>
    <USHero title={`${state.name} operator exam preparation`}>
      <span className="us-badge">{state.code} · Source check: {US_RESEARCH_CHECKED_DATE}</span>
      <p>Choose your certification stream first. We link shared WPI courses only where the standardized exam and class match are confirmed. Other programs need separate preparation.</p>
      <Link href={`/us/courses?state=${state.code}`} className="us-action">View courses and practice</Link>
    </USHero>
    <main className="us-main">
      <div className="us-notice"><h2>Confirm your exact exam</h2><p>Local grade names may not match WPI class numbers. Your authority sets eligibility, rules, exam dates, passing requirements and calculator policies. A WPI course is not a state-approved licence or a guarantee of complete exam coverage.</p></div>
      {US_STREAMS.map(stream => {
        const program = resolveUSProgram(state.programs.find(item => item.stream === stream.key)!);
        const coverage = getUSProgramCoverage(program);
        const courses = matchedUSCourses(state, stream.key).filter(course => course.courseKey !== "us-texas-class-d-water");
        const practiceCourses = independentUSPracticeCourses(state, stream.key)
          .filter(course => !courses.some(matched => matched.courseKey === course.courseKey));
        return <section key={stream.key} className="us-card us-program" data-program={stream.key}>
          <span className={`us-badge us-coverage-${coverage.kind}`} data-coverage={coverage.kind}>{courses.some(course => course.examFamily === "us-state") ? "State-specific preparation available" : courses.length === 0 && practiceCourses.length > 0 ? "Independent practice available" : usProgramLabel(program)}</span><h2>{stream.label}</h2>
          {program.authorityName && <p><strong>Program authority:</strong> {program.authorityName}</p>}
          <p><strong>Local levels:</strong> {program.localLevels || "Not confirmed"}</p>
          <p>{program.note}</p>
          <p className="us-coverage-note"><strong>{coverage.label}.</strong> {coverage.note}</p>
          {program.authorityUrl && <a href={program.authorityUrl} target="_blank" rel="noopener noreferrer">Official program information</a>}
          {courses.length > 0 ? <div className="us-card-grid" style={{ marginTop: 22 }}>{courses.map(course => <article key={course.courseKey} className="us-card" data-course-key={course.courseKey}>
            <h3>{course.displayName}</h3>
            <CoursePracticeCount inventory={inventory} courseKey={course.courseKey} />
            {state.code === "PA" && <p>Original practice in US customary units. Not an official exam blueprint. Try 15 free questions, or buy 12 months of access to this course.</p>}<div className="us-actions">
              <Link href={usCourseHref(course, "practice", state.code)!} className="us-action">Practice</Link>
              <Link href={usCourseHref(course, "mock", state.code)!} className="us-action us-action-secondary">Mock Exam</Link>
              {course.flashcardPath && <Link href={usCourseHref(course, "flashcards", state.code)!} className="us-action us-action-secondary">Flashcards</Link>}
            </div>
            <UsCoursePurchase courseKey={course.courseKey} />
          </article>)}</div> : practiceCourses.length === 0 && <p><strong>No state-matched course is linked for this stream yet.</strong> {program.examSystem === "not-offered" ? "Check with the authority about the certification path for your role." : "We need a verified local course or class mapping before presenting one as a match."}</p>}
          {practiceCourses.length > 0 && <div data-independent-practice>
            <h3>Independent practice</h3>
            <p>Try 15 original questions. Not an official exam blueprint. Course passes include 12 months of access with a one-time payment.</p>
            <div className="us-card-grid">{practiceCourses.map(course => <article className="us-card" key={course.courseKey} data-course-key={course.courseKey}>
              <h4>{course.displayName}</h4>
              <CoursePracticeCount inventory={inventory} courseKey={course.courseKey} />
              <Link href={usCourseHref(course, "practice", state.code)!} className="us-action">Practice Quiz</Link>
              <UsCoursePurchase courseKey={course.courseKey} />
            </article>)}</div>
          </div>}
          {program.sources.length > 0 && <details><summary>Sources and exam scope</summary><ul>{program.sources.map((source, index) => <li key={`${source.url}-${index}`}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a><p>{source.evidence}</p></li>)}</ul></details>}
        </section>;
      })}
      {state.code === "TX" && <section className="us-card us-program" data-course-key="us-texas-class-d-water">
        <span className="us-badge">Texas-specific preparation</span><h2>Texas Class D Water</h2>
        <p>Covers Texas water treatment and water distribution. This combined course includes {texasCount ? `${texasCount} ` : ""}original questions based on the public TCEQ Class D topic scope, worked calculation steps, AI Tutor support and a timed mock exam. Echelon is an independent preparation provider and is not endorsed by TCEQ.{texasCount && !inventory.live && ` Count as of ${inventoryDate("en")}.`}</p>
        <div className="us-actions">
          <Link href="/us-texas-class-d-water" className="us-action">Practice</Link>
          <Link href="/us-texas-class-d-water-mock" className="us-action us-action-secondary">Mock Exam</Link>
          <Link href="/us-texas-class-d-water-flashcards" className="us-action us-action-secondary">Flashcards</Link>
        </div>
      </section>}
      {state.dedicatedCourseNeeds.length > 0 && <section className="us-card us-program"><h2>Dedicated course research</h2><p>{state.code === "PA" ? "Class E distribution and E4 collection practice are linked above. Other Pennsylvania credentials remain research needs. These practice banks are not official exam blueprints." : state.code === "TX" ? "Available Texas practice courses are listed above. Unlisted credentials and missing local exam mappings remain research needs." : "Available practice courses are listed above. The items below still need scope or local exam-mapping research; they are not a promise of complete coverage."}</p><ul>{state.dedicatedCourseNeeds.map(item => <li key={item}>{item}</li>)}</ul></section>}
      {state.limits.length > 0 && <section className="us-card us-program"><h2>What still needs confirmation</h2><ul>{state.limits.map(item => <li key={item}>{item}</li>)}</ul></section>}
      <Link href="/us/states" className="us-action us-action-secondary">Back to all states</Link>
    </main>
  </USPageLayout>;
}

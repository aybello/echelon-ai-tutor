import { CoursePracticeCount } from "@/components/CoursePracticeCount";
import { inventoryDate } from "@shared/operatorInventory";
import { useOperatorInventory } from "@/hooks/useOperatorInventory";
import { useEffect, useRef } from "react";
import UsCoursePurchase from "@/components/UsCoursePurchase";
import { Link, useLocation, useSearch } from "wouter";
import { usePageMeta } from "@/hooks/usePageMeta";
import USPageLayout, { USHero } from "@/components/USPageLayout";
import { getStateByCode, US_STATE_CONFIGS, US_STREAMS, getUSProgramCoverage, sharedUSCourses, matchedUSCourses, independentUSPracticeCourses, usCourseHref, resolveUSProgram } from "@/lib/stateConfig";
import { usCatalogueCourses, selectedUSCatalogueCourse } from "@shared/usExamRouting";
import type { CourseEntry } from "@shared/courseRegistry";

export default function USCourses() {
  const inventory = useOperatorInventory();
  const texasCount = inventory.countFor("us-texas-class-d-water");
  const search = useSearch();
  const [, navigate] = useLocation();
  const query = new URLSearchParams(search);
  const requestedState = query.get("state");
  const state = getStateByCode(requestedState);
  const stream = US_STREAMS.find(item => item.key === query.get("stream"));
  const invalidState = !!requestedState && !state;
  const courses = invalidState ? [] : state ? matchedUSCourses(state, stream?.key) : sharedUSCourses(stream?.key);
  const practiceCourses = invalidState ? [] : independentUSPracticeCourses(state, stream?.key)
    .filter(course => !courses.some(matched => matched.courseKey === course.courseKey));
  // The course a learner already chose (from a pricing link, the finder or a
  // cancelled checkout) is shown once, first. It is honoured only when this
  // exact page lists it, so an unknown or mismatched key selects nothing.
  const selected = invalidState ? undefined
    : selectedUSCatalogueCourse(usCatalogueCourses(state, stream?.key), query.get("usProduct"));
  const notSelected = (course: CourseEntry) => course.courseKey !== selected?.courseKey;
  const texasClassD = state?.code === "TX" ? courses.find(course => course.courseKey === "us-texas-class-d-water" && notSelected(course)) : undefined;
  const streamCourses = courses.filter(course => course.courseKey !== "us-texas-class-d-water" && notSelected(course));
  const otherPracticeCourses = practiceCourses.filter(notSelected);
  const selectedHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    // Move focus after rendering so keyboard and screen-reader users land on
    // the course they picked rather than at the top of a long list.
    if (!selected || !selectedHeading.current) return;
    selectedHeading.current.focus({ preventScroll: true });
    selectedHeading.current.scrollIntoView({ block: "start" });
  }, [selected?.courseKey]);
  const statePrograms = state ? state.programs.filter(program => !stream || program.stream === stream.key).map(program => resolveUSProgram(program)) : [];
  const coveragePrograms = statePrograms.map(program => ({
    program,
    streamLabel: US_STREAMS.find(item => item.key === program.stream)?.label ?? program.stream,
    coverage: getUSProgramCoverage(program),
  }));
  const directPrograms = coveragePrograms.filter(item => item.coverage.kind === "wpi-direct");
  const mixedPrograms = coveragePrograms.filter(item => item.coverage.kind === "state-with-wpi-component");
  const unavailablePrograms = coveragePrograms.filter(item => item.coverage.kind === "state-specific");
  usePageMeta({ title: "US Operator Exam Courses | Echelon Institute", description: "Dedicated US Class I water treatment and water distribution courses in US customary units, plus shared WPI preparation for other streams and class levels." });
  const select = (key: "state" | "stream", value: string) => {
    const next = new URLSearchParams(search);
    if (value) next.set(key, value); else next.delete(key);
    // A changed filter makes the old selection stale; drop it rather than risk
    // presenting a course from a different state or stream as the choice.
    next.delete("usProduct");
    navigate(`/us/courses${next.size ? `?${next}` : ""}`);
  };
  return <USPageLayout>
    <USHero title="US operator exam courses">
      <p>Dedicated US Class I courses in water treatment and water distribution, written to the WPI Class 1 Need-to-Know Criteria in US customary units. Shared WPI study tools are available for other streams and class levels.</p>
      <p>Choose your state and stream to see confirmed course matches and, where available, independent state practice. Independent practice banks are not official exam blueprints.</p>
      <div className="us-filters">
        <label>State<select value={state?.code ?? (invalidState ? "invalid" : "")} onChange={event => select("state", event.target.value)}>
          <option value="">Shared catalogue, no state match selected</option>
          {invalidState && <option value="invalid">Unrecognized state</option>}
          {Object.values(US_STATE_CONFIGS).map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
        </select></label>
        <label>Certification stream<select value={stream?.key ?? ""} onChange={event => select("stream", event.target.value)}>
          <option value="">All streams</option>{US_STREAMS.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
        </select></label>
      </div>
    </USHero>
    <main className="us-main">
      {!state && <div className="us-notice"><h2>Check your state before buying</h2><p>The catalogue includes standardized WPI preparation and independent practice banks. Confirm which exam and grade your authority uses.</p><Link href="/us/states" className="us-action">Find your state</Link></div>}
      {courses.length === 0 && practiceCourses.length === 0 && <div className="us-empty" role="status">{invalidState ? "That state is not recognized. Choose a state from the list." : state ? "No source-backed shared course is available for this state and stream. Check the state page for official sources and state-specific course needs." : "No confirmed shared course match for this selection. Check the state page for official sources and dedicated-course needs."}</div>}
      <section id="course-prices" className="us-course-section" aria-labelledby="us-prices-title">
        <h2 id="us-prices-title">Course prices and access</h2>
        <p>Cards offering a course pass show its price and currency. If no courses are listed, change your state or stream filters.</p>
        {selected && <div className="us-card-grid" data-selected-course={selected.courseKey}>
          <article className="us-card" data-course-key={selected.courseKey} aria-labelledby="us-selected-course">
            <span className="us-badge">Your selected course</span>
            <h3 id="us-selected-course" ref={selectedHeading} tabIndex={-1}>{selected.displayName}</h3>
            <CoursePracticeCount inventory={inventory} courseKey={selected.courseKey} />
            <p>{selected.examFamily === "us-state" ? "Original practice in US customary units. Not an official exam blueprint. Try the free preview, or buy 12 months of access to this course." : selected.examFamily === "us-wpi"
              ? "Written to the WPI Class 1 Need-to-Know Criteria in US customary units, with cited public sources and worked calculation steps."
              : "Confirm your authority's exam version and local class before choosing this course."}</p>
            <div className="us-actions">
              <Link href={usCourseHref(selected, "practice", state?.code)!} className="us-action">Practice Quiz</Link>
              <Link href={usCourseHref(selected, "mock", state?.code)!} className="us-action us-action-secondary">Mock Exam</Link>
              {selected.flashcardPath && <Link href={usCourseHref(selected, "flashcards", state?.code)!} className="us-action us-action-secondary">Flashcards</Link>}
            </div>
            <UsCoursePurchase courseKey={selected.courseKey} />
          </article>
        </div>}
      </section>
      {texasClassD && <section className="us-course-section">
        <h2>Texas Class D Water</h2>
        <div className="us-card-grid"><article className="us-card" data-course-key="us-texas-class-d-water">
          <span className="us-badge">Texas-specific preparation</span><h3>Texas Class D Water</h3>
          <p>Covers Texas water treatment and water distribution. Includes {texasCount ? `${texasCount} ` : ""}original questions based on the public TCEQ Class D topic scope, worked calculation steps, AI Tutor support and a timed mock exam. Echelon is an independent preparation provider and is not endorsed by TCEQ.{texasCount && !inventory.live && ` Count as of ${inventoryDate("en")}.`}</p>
          <div className="us-actions">
            <Link href={usCourseHref(texasClassD, "practice", state?.code)!} className="us-action">Practice Quiz</Link>
            <Link href={usCourseHref(texasClassD, "mock", state?.code)!} className="us-action us-action-secondary">Mock Exam</Link>
            <Link href={usCourseHref(texasClassD, "flashcards", state?.code)!} className="us-action us-action-secondary">Flashcards</Link>
          </div>
        </article></div>
      </section>}
      {US_STREAMS.filter(item => streamCourses.some(course => course.track === item.key)).map(item => <section key={item.key} className="us-course-section">
        <h2>{item.label}</h2>
        <div className="us-card-grid">{streamCourses.filter(course => course.track === item.key).map(course => <article key={course.courseKey} className="us-card" data-course-key={course.courseKey}>
          <span className="us-badge">{course.examFamily === "us-state" ? "State-specific practice · free preview" : course.examFamily === "us-wpi" ? "Dedicated US Class I course" : "Shared WPI preparation"}</span><h3>{course.displayName}</h3>
          <CoursePracticeCount inventory={inventory} courseKey={course.courseKey} />
          <p>{course.examFamily === "us-state" ? "Original practice in US customary units. Not an official exam blueprint. Try the free preview, or buy 12 months of access to this course." : course.examFamily === "us-wpi"
            ? "Written to the WPI Class 1 Need-to-Know Criteria in US customary units, with cited public sources and worked calculation steps."
            : state ? `Confirmed ${state.name} program match. Review the local class names on the state page.` : "Confirm your authority's exam version and local class before choosing this course."}</p>
          <div className="us-actions">
            <Link href={usCourseHref(course, "practice", state?.code)!} className="us-action">Practice Quiz</Link>
            <Link href={usCourseHref(course, "mock", state?.code)!} className="us-action us-action-secondary">Mock Exam</Link>
            {course.flashcardPath && <Link href={usCourseHref(course, "flashcards", state?.code)!} className="us-action us-action-secondary">Flashcards</Link>}
          </div>
          <UsCoursePurchase courseKey={course.courseKey} />
        </article>)}</div>
      </section>)}
      {otherPracticeCourses.length > 0 && <section className="us-course-section" data-independent-practice>
        <h2>{state ? `${state.name} practice banks` : "State and multi-state practice banks"}</h2>
        <p>Try 15 original practice questions. These banks are not official exam blueprints. Course passes include 12 months of access with a one-time payment.</p>
        <div className="us-card-grid">{otherPracticeCourses.map(course => <article className="us-card" key={course.courseKey} data-course-key={course.courseKey}>
          <span className="us-badge">Independent practice · free preview</span>
          <h3>{course.displayName}</h3>
          <CoursePracticeCount inventory={inventory} courseKey={course.courseKey} />
          <div className="us-actions"><Link href={usCourseHref(course, "practice", state?.code)!} className="us-action">Practice Quiz</Link><Link href={usCourseHref(course, "mock", state?.code)!} className="us-action us-action-secondary">Mock Exam</Link>{course.flashcardPath && <Link href={usCourseHref(course, "flashcards", state?.code)!} className="us-action us-action-secondary">Flashcards</Link>}</div>
          <UsCoursePurchase courseKey={course.courseKey} />
        </article>)}</div>
      </section>}
      {state && <div className="us-notice">
        <details data-state-coverage="source-backed">
          <summary><strong>{state.name}: source-backed course routes</strong></summary>
          <p>Confirmed shared WPI matches and separately registered state-specific practice are shown above when available. Other credentials need separate preparation.</p>
          <ul className="us-coverage-summary"><li><strong>WPI Direct:</strong> {directPrograms.length} {stream ? "selected stream" : "stream(s)"}</li><li><strong>State program + WPI component:</strong> {mixedPrograms.length} {stream ? "selected stream" : "stream(s)"}</li><li><strong>State-specific / no shared course:</strong> {unavailablePrograms.length} {stream ? "selected stream" : "stream(s)"}</li></ul>
          {coveragePrograms.map(({ program, streamLabel, coverage }) => <p key={program.stream} className="us-coverage-note" data-program-coverage={coverage.kind}><strong>{streamLabel} · {coverage.label}.</strong> {coverage.note}</p>)}
        </details>
        <Link href={`/us/states/${state.slug}${stream ? `?stream=${stream.key}` : ""}`} className="us-action us-action-secondary">View {state.name} exam details</Link>
      </div>}
      <section className="us-notice"><h2>Need a state-specific course?</h2><p>Our dedicated US Class I courses cover standardized exam content in US customary units. Texas Class D Water preparation is listed separately for Texas learners. These courses do not replace state eligibility or licensing requirements.</p><Link href="/us/states" className="us-action us-action-secondary">Check state-specific needs</Link></section>
    </main>
  </USPageLayout>;
}

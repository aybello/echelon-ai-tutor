import USCourseCard from "@/components/USCourseCard";
import { usCataloguePassHref } from "@/lib/usCoursePass";
import { Link, useLocation, useSearch } from "wouter";
import { usePageMeta } from "@/hooks/usePageMeta";
import USPageLayout, { USHero } from "@/components/USPageLayout";
import { getStateByCode, US_STATE_CONFIGS, US_STREAMS, getUSProgramCoverage, sharedUSCourses, matchedUSCourses, independentUSPracticeCourses, resolveUSProgram } from "@/lib/stateConfig";
import { usCatalogueCourses, usCourseChoiceLabel, selectedUSCatalogueCourse } from "@shared/usExamRouting";
import type { CourseEntry } from "@shared/courseRegistry";

export default function USCourses() {
  const search = useSearch();
  const [, navigate] = useLocation();
  const query = new URLSearchParams(search);
  const requestedState = query.get("state");
  const state = getStateByCode(requestedState);
  const requestedStream = query.get("stream");
  const stream = US_STREAMS.find(item => item.key === requestedStream);
  const invalidState = !!requestedState && !state;
  const invalidStream = !!requestedStream && !stream;
  const invalidFilter = invalidState || invalidStream;
  const courses = invalidFilter ? [] : state ? matchedUSCourses(state, stream?.key) : sharedUSCourses(stream?.key);
  const practiceCourses = invalidFilter ? [] : independentUSPracticeCourses(state, stream?.key)
    .filter(course => !courses.some(matched => matched.courseKey === course.courseKey));
  // The course a learner already chose (from a pricing link, the finder or a
  // cancelled checkout) is shown once, first. It is honoured only when this
  // exact page lists it, so an unknown or mismatched key selects nothing.
  const choices = [...courses, ...practiceCourses];
  const selected = selectedUSCatalogueCourse(choices, query.get("usProduct"));
  const notSelected = (course: CourseEntry) => course.courseKey !== selected?.courseKey;
  const texasClassD = state?.code === "TX" ? courses.find(course => course.courseKey === "us-texas-class-d-water" && notSelected(course)) : undefined;
  // The combined Texas course is only listed in Texas. Provide a direct route
  // from the national catalogue without making it a match in other states.
  const nationalTexasLink = !requestedState && !invalidFilter && !selected
    ? matchedUSCourses(US_STATE_CONFIGS.TX, stream?.key).find(course => course.courseKey === "us-texas-class-d-water")
    : undefined;
  const streamCourses = courses.filter(course => course.courseKey !== "us-texas-class-d-water" && notSelected(course));
  const otherPracticeCourses = practiceCourses.filter(notSelected);
  const availableStreams = state && !courses.length && !practiceCourses.length
    ? US_STREAMS.filter(item => usCatalogueCourses(state, item.key).length > 0)
    : [];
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
  const select = (key: "state" | "stream" | "usProduct", value: string) => {
    const next = new URLSearchParams(search);
    if (value) next.set(key, value); else next.delete(key);
    // A changed filter makes the old selection stale; drop it rather than risk
    // presenting a course from a different state or stream as the choice.
    if (key !== "usProduct") next.delete("usProduct");
    navigate(`/us/courses${next.size ? `?${next}` : ""}`);
  };
  return <USPageLayout>
    <USHero title="US operator exam courses">
      <p>{state ? `Review the courses listed for ${state.name}. Check your local class or grade before choosing a pass.` : "Choose your state and certification stream to find the courses available for your exam."} Independent practice banks are listed separately from confirmed program matches.</p>
      <div className="us-filters">
        <label>State<select value={state?.code ?? (invalidState ? "invalid" : "")} onChange={event => select("state", event.target.value)}>
          <option value="">All US courses, no state selected</option>
          {invalidState && <option value="invalid">Unrecognized state</option>}
          {Object.values(US_STATE_CONFIGS).map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
        </select></label>
        <label>Certification stream<select value={stream?.key ?? (invalidStream ? "invalid" : "")} onChange={event => select("stream", event.target.value)}>
          <option value="">All streams</option>
          {invalidStream && <option value="invalid">Unrecognized stream</option>}
          {US_STREAMS.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
        </select></label>
        {state && stream && choices.length > 1 && <label>Exam or level
          <select value={selected?.courseKey ?? ""} onChange={event => select("usProduct", event.target.value)}>
            <option value="">All courses in this stream</option>
            {choices.map(course => <option key={course.courseKey} value={course.courseKey}>
              {usCourseChoiceLabel(state, course)}
            </option>)}
          </select>
        </label>}
      </div>
    </USHero>
    <main className="us-main">
      {!state && !invalidFilter && <div className="us-notice"><h2>Check your state before buying</h2><p>The catalogue includes standardized WPI preparation and independent practice banks. Confirm which exam and grade your authority uses.</p><Link href={stream ? `/us/states?stream=${stream.key}` : "/us/states"} className="us-action">Find your state</Link></div>}
      <section id="course-prices" className="us-course-section" aria-labelledby="us-prices-title">
        <h2 id="us-prices-title">Course prices and access</h2>
        {!choices.length && <p>Cards offering a course pass show its price and currency. If no courses are listed, change your state or stream filters.</p>}
        {choices.length > 0 && <p>Try 15 questions free. Each pass covers one course for 12 months. Prices are in US dollars (US$) or Canadian dollars (CA$). Applicable taxes appear at checkout.</p>}
        {invalidState ? <div className="us-empty" role="status">That state is not recognized. Choose a state from the list.</div>
          : invalidStream ? <div className="us-empty" role="status">That certification stream is not recognized. Choose a stream from the list.</div>
          : availableStreams.length > 0 && state && stream ? <div className="us-empty">
            <p role="status">No {stream.label.toLowerCase()} course is listed for {state.name} yet.</p>
            <strong>Other streams available in {state.name}</strong>
            <div className="us-actions">{availableStreams.map(item => <Link className="us-action us-action-secondary" key={item.key}
              href={`/us/courses?state=${state.code}&stream=${item.key}#course-prices`}>{item.label}</Link>)}</div>
          </div>
          : !courses.length && !practiceCourses.length ? <p className="us-empty" role="status">No courses are listed for this selection. Check the exam guide for official sources.</p>
          : query.get("usProduct") && !selected ? <p role="status">Your requested course is not listed for this selection. Review the options below before choosing a course.</p>
          : null}
        {selected && <div className="us-card-grid us-course-grid" data-selected-course={selected.courseKey}>
          <USCourseCard key={selected.courseKey} course={selected} state={state} selected independent={practiceCourses.some(course => course.courseKey === selected.courseKey)} />
        </div>}
      </section>
      {nationalTexasLink && <div className="us-notice">
        <h2>Studying for Texas Class D?</h2>
        <p>One Texas course covers both water treatment and water distribution.</p>
        <Link className="us-action us-action-secondary" href={usCataloguePassHref(nationalTexasLink, US_STATE_CONFIGS.TX, stream?.key)}>View Texas Class D Water</Link>
      </div>}
      {texasClassD && <section className="us-course-section">
        <h2>Combined water treatment and distribution</h2>
        <div className="us-card-grid us-course-grid"><USCourseCard course={texasClassD} state={state} /></div>
      </section>}
      {US_STREAMS.filter(item => streamCourses.some(course => course.track === item.key)).map(item => <section key={item.key} className="us-course-section">
        <h2>{item.label}</h2>
        <div className="us-card-grid us-course-grid">{streamCourses.filter(course => course.track === item.key).map(course =>
          <USCourseCard key={course.courseKey} course={course} state={state} />)}</div>
      </section>)}
      {otherPracticeCourses.length > 0 && <section className="us-course-section" data-independent-practice>
        <h2>{state ? `${state.name} practice banks` : "State and multi-state practice banks"}</h2>
        <p>Independent practice banks are listed separately from confirmed program matches. Check your state’s exam requirements before buying.</p>
        <div className="us-card-grid us-course-grid">{otherPracticeCourses.map(course =>
          <USCourseCard key={course.courseKey} course={course} state={state} stream={stream?.key} independent />)}</div>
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
    </main>
  </USPageLayout>;
}

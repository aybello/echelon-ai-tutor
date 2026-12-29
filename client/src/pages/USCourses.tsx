import { readGuidePractice } from "@shared/usGuidePractice";
import { readNYStudyPage } from "@shared/nyStudyPages";
import { practice as regionalPractice, topics as regionalTopics } from "@/lib/neweaPractice";
import { nyPracticeQuery } from "@shared/nyGradePractice";
import { nyStudyChoice } from "@/lib/usGradeLinks";
import { nyWaterGrades } from "@shared/nyExamPrep";
import NYGradeStudy from "@/components/NYGradeStudy";
import { waterPracticeFromQuery } from "@shared/usWaterPractice";
import { lazy, Suspense, useEffect, useRef } from "react";
import { alaskaPondHref } from "@/lib/usWastewaterLesson";
import { trpc } from "@/lib/trpc";
import WastewaterOffer, { WastewaterPassLink } from "@/components/WastewaterOffer";
import { listedEdition, listedStreams } from "@/lib/wastewaterOffer";
import { wastewaterPaths, wastewaterProductKey } from "@shared/wastewaterPaths";
import { wastewaterGuide } from "@/lib/wastewaterGuides";
import { wastewaterStudy } from "@/lib/wastewaterStudy";
import WastewaterGuide from "@/components/WastewaterGuide";
import { useOperatorInventory } from "@/hooks/useOperatorInventory";
import { useUSExamSchedule } from "@/hooks/useUSExamSchedule";
import NeweaPractice from "@/components/NeweaPractice";
import { hasNeweaPractice, neweaGrade, neweaHref } from "@/lib/newea";
import NYWastewaterGuide from "@/components/NYWastewaterGuide";
import { hasNYGuide } from "@/lib/nyWastewaterGuide";
import USCourseCard from "@/components/USCourseCard";
import { CourseCard, CourseGrid } from "@/components/CatalogueParts";
import { CoursePracticeCount } from "@/components/CoursePracticeCount";
import { inLadderOrder, usCourseCardDetails } from "@/lib/usStateCourses";
import { statePracticeBank } from "@shared/pennsylvaniaBanks";
import { US_COURSES_META } from "@shared/usStateSeo";
import { usRegistrationCheck } from "@shared/usProgramSummary";
import { Link, useLocation, useSearch } from "wouter";
import { usePageMeta } from "@/hooks/usePageMeta";
import USPageLayout, { USHero } from "@/components/USPageLayout";
import { getStateByCode, US_STATE_CONFIGS, US_STREAMS, sharedUSCourses, matchedUSCourses, independentUSPracticeCourses, resolveUSProgram } from "@/lib/stateConfig";
import { usCatalogueCourses, usCourseChoiceLabel, usCourseHref, selectedUSCatalogueCourse } from "@shared/usExamRouting";

const FreeQuiz = lazy(() => import("./USGuideQuiz"));
const GradeStudyPage = lazy(() => import("./NYGradeStudyPage"));
const GradePractice = lazy(() => import("./NYGradeQuiz"));
const USWaterStudy = lazy(() => import("./USWaterStudy"));
const USWastewaterLesson = lazy(() => import("./USWastewaterLesson"));

export default function USCourses() {
  const search = useSearch();
  const query = new URLSearchParams(search);
  const activity = readNYStudyPage(query);
  if (activity) return <Suspense fallback={<p role="status">Loading study page…</p>}>
    <GradeStudyPage key={search} {...activity} />
  </Suspense>;
  const gradeQuiz = nyPracticeQuery(query);
  if (gradeQuiz) return <Suspense fallback={<p role="status">Loading quiz…</p>}>
    <GradePractice key={search} {...gradeQuiz} />
  </Suspense>;
  const water = waterPracticeFromQuery(query);
  if (water) return <Suspense fallback={<p role="status">Loading water study guide…</p>}>
    <USWaterStudy key={search} route={water} />
  </Suspense>;
  if (query.has("lesson")) return <Suspense fallback={<p role="status">Loading study guide…</p>}>
    <USWastewaterLesson key={search} search={search} />
  </Suspense>;
  return <CourseCatalogue />;
}

function CourseCatalogue() {
  const inventory = useOperatorInventory();
  // The nav already resolves identity. A cached role may show the link, but
  // opening the course requires fresh admin authorization on every operation.
  const { data: user } = trpc.auth.me.useQuery(undefined, { enabled: false });
  const search = useSearch();
  const [, navigate] = useLocation();
  const query = new URLSearchParams(search);
  const requestedState = query.get("state");
  const state = getStateByCode(requestedState);
  useUSExamSchedule(state?.code);
  const requestedStream = query.get("stream");
  const stream = US_STREAMS.find(item => item.key === requestedStream);
  const invalidState = query.getAll("state").length > 1 || (query.has("state") && !state);
  const invalidStream = query.getAll("stream").length > 1 || (query.has("stream") && !stream);
  const invalidFilter = invalidState || invalidStream;
  const passes = invalidFilter ? [] : listedStreams(inventory, state?.code, stream?.key);
  const chosenPass = query.getAll("usProduct").length === 1
    ? passes.find(item => wastewaterProductKey(item) === query.get("usProduct")) : undefined;
  const expandedPass = chosenPass ?? (!query.has("usProduct") && state && stream ? passes[0] : undefined);
  const passMismatch = state && stream && passes.length > 0 && query.has("usProduct") && !chosenPass;
  useEffect(() => {
    if (!["#free-study", "#ny-grade-plan"].includes(window.location.hash)) return;
    const target = document.getElementById(window.location.hash.slice(1));
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "start" });
  }, [search, expandedPass]);
  // "Pricing" in the menu and "View pricing" on a state page arrive from another
  // page, where the browser makes no fragment jump of its own. Live inventory
  // can also change the height above the prices after the first paint, so the
  // jump repeats once it arrives unless the reader has already moved on.
  const pricesJump = useRef<{ search: string; y: number } | null>(null);
  useEffect(() => {
    if (window.location.hash !== "#course-prices" || expandedPass) return;
    const target = document.getElementById("course-prices");
    if (!target) return;
    const last = pricesJump.current;
    if (last && last.search === search && Math.abs(window.scrollY - last.y) > 4) return;
    target.scrollIntoView({ block: "start" });
    pricesJump.current = { search, y: window.scrollY };
  }, [search, expandedPass, inventory.live]);
  const draft = !invalidFilter && user?.role === "admin" && wastewaterPaths.find(p =>
    p.code === state?.code && "wastewater-" + p.stream === stream?.key);
  const courses = invalidFilter ? [] : state ? matchedUSCourses(state, stream?.key) : sharedUSCourses(stream?.key);
  const practiceCourses = invalidFilter ? [] : independentUSPracticeCourses(state, stream?.key)
    .filter(course => !courses.some(matched => matched.courseKey === course.courseKey));
  // The course a learner already chose (from a pricing link, the finder or a
  // cancelled checkout) is shown once, first. It is honoured only when this
  // exact page lists it, so an unknown or mismatched key selects nothing.
  const choices = [...courses, ...practiceCourses];
  const guideStream = !invalidFilter && !choices.length && stream && hasNYGuide(state?.code, stream.key) ? stream.key : undefined;
  const localGuide = !invalidFilter && !choices.length && state && stream ? wastewaterGuide(state.code, stream.key) : undefined;
  const guideLinks = !invalidFilter && state && !stream ? US_STREAMS.flatMap(item => {
    const study = wastewaterStudy(state.code, item.key, usCatalogueCourses(state, item.key).length > 0,
      !!listedEdition(inventory, state.code, item.key));
    return study ? [{ label: item.label, href: study.href }] : [];
  }) : [];
  const waterGuide = !invalidFilter && state?.code === "NY"
    && (stream?.key === "water-treatment" || stream?.key === "water-distribution") ? stream.key : undefined;
  const waterBank = waterGuide && inventory.live ? practiceCourses.find(course =>
    course.courseKey === "ny-" + waterGuide && inventory.countFor(course.courseKey)) : undefined;
  const requestedGrade = query.getAll("grade").length > 1 ? "" : query.get("grade");
  const regional = !invalidFilter && hasNeweaPractice(state?.code, stream?.key);
  // Keep the independent course cards in NH and VT available. When someone
  // opens a specific pass, the practice link stays secondary to that pass.
  const selected = query.getAll("usProduct").length === 1
    ? selectedUSCatalogueCourse(choices, query.get("usProduct")) : undefined;
  const showPractice = regional && (!choices.length || (query.has("grade") && !selected));
  const ny = !invalidFilter ? nyStudyChoice(state?.code, query) : undefined;
  const grade = waterGuide || guideStream ? ny?.grade
    : showPractice ? neweaGrade(requestedGrade ?? "I") : undefined;
  const details = new URLSearchParams();
  if (stream) details.set("stream", stream.key);
  if (grade && requestedGrade) details.set("grade", grade);
  if (selected) details.set("usProduct", selected.courseKey);
  else if (chosenPass) details.set("usProduct", wastewaterProductKey(chosenPass));
  // Without a state, list the shared and multi-state courses and link to each
  // state's own page instead of printing every state course on one page.
  const listed = choices.filter(course => course.courseKey !== selected?.courseKey
    && (state || !statePracticeBank(course.courseKey) || statePracticeBank(course.courseKey)?.stateCode === "US"));
  const stateLinks = state ? [] : Object.values(US_STATE_CONFIGS).flatMap(item => {
    const count = usCatalogueCourses(item, stream?.key).filter(course => course.examFamily === "us-state").length;
    return count ? [{ item, count }] : [];
  });
  const availableStreams = state && !courses.length && !practiceCourses.length
    ? US_STREAMS.filter(item => usCatalogueCourses(state, item.key).length > 0)
    : [];
  const statePrograms = state ? state.programs.filter(program => !stream || program.stream === stream.key).map(program => resolveUSProgram(program)) : [];
  usePageMeta(US_COURSES_META);
  if (state && readGuidePractice(search) === 1) {
    const regionGrade = showPractice && neweaGrade(grade ?? null);
    if (regionGrade) return <Suspense fallback={<p role="status">Loading quiz…</p>}>
      <FreeQuiz key={search} pool={regionalPractice[regionGrade]} topics={regionalTopics}
        title={state.name + " · NEWEA collection · Grade " + regionGrade} />
    </Suspense>;
    if (localGuide && stream && !query.has("grade")) return <Suspense fallback={<p role="status">Loading quiz…</p>}>
      <FreeQuiz key={search} pool={localGuide.questions} title={state.name + " · " + stream.label} />
    </Suspense>;
  }
  const select = (key: "state" | "stream" | "usProduct" | "grade", value: string) => {
    const next = new URLSearchParams(search);
    next.delete("practice");
    if (value) next.set(key, value); else next.delete(key);
    // Grade changes stay in one NY pass. Changing state or stream clears
    // the prior grade and selected pass so neither can cross a boundary.
    if (key !== "grade") next.delete("grade");
    if (key !== "usProduct" && !(key === "grade" && state?.code === "NY" && (selected || chosenPass))) next.delete("usProduct");
    navigate(`/us/courses${next.size ? `?${next}` : ""}`);
  };
  return <USPageLayout inventory={inventory}>
    <USHero title={US_COURSES_META.h1}>
      {localGuide ? <p>Check the certification path for {state?.name} and try a short practice set. No account or payment is needed.</p>
        : guideStream && stream ? <p>New York {stream.label.toLowerCase()} has a free study guide. Select your grade for a study plan, a worked case and a practice quiz.</p>
        : regional && !choices.length ? <p>Explore free wastewater collection practice for New England.</p>
        : <p>{state ? `Compare the ${state.name} courses. Check the class or grade on your approval before you choose a pass.` : "Choose your state and certification stream to find the courses available for your exam."}</p>}
      <div className="us-filters">
        <label>State<select value={invalidState ? "invalid" : state?.code ?? ""} onChange={event => select("state", event.target.value)}>
          <option value="">All US courses, no state selected</option>
          {invalidState && <option value="invalid">Unrecognized state</option>}
          {Object.values(US_STATE_CONFIGS).map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
        </select></label>
        <label>Certification stream<select value={invalidStream ? "invalid" : stream?.key ?? ""} onChange={event => select("stream", event.target.value)}>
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
      {!invalidFilter && state?.code === "AK" && (!stream || stream.key === "wastewater-treatment") &&
        <Link className="us-text-link" href={alaskaPondHref}>Taking the separate pond exam? Open the free WWSP guide</Link>}
    </USHero>
    <main className="us-main">
      {draft && <Link className="us-action" href={draft.route + (grade && requestedGrade ? `?grade=${grade}` : "")}>Review full course · Admin</Link>}
      {!state && !invalidFilter && <div className="us-notice"><h2>Start with your state</h2><p>Some states use the shared WPI exams below. Others write their own, and we have courses for those too. Your state page shows which courses fit.</p><Link href={stream ? `/us/states?stream=${stream.key}` : "/us/states"} className="us-action">Find your state</Link></div>}
      {passMismatch && <p role="status">The requested pass doesn’t match this selection. Review the available pass before continuing.</p>}
      {passes.length > 0 && !expandedPass && <section className="us-notice" aria-label="Wastewater study passes">
        <h2>Wastewater study passes</h2>
        <p>Study one stream for 12 months. Move between included states without buying the shared material again.</p>
        <div className="us-actions">{passes.map(item =>
          <WastewaterPassLink key={item} stream={item} state={state?.code} />)}</div>
      </section>}
      {expandedPass && <section id="course-prices" aria-label="Wastewater study pass">
        <WastewaterOffer key={expandedPass} stream={expandedPass} state={state?.code} selected={Boolean(chosenPass)} />
      </section>}
      {guideLinks.length > 0 && <div className="us-notice">
        <h2>Free study guides for {state?.name}</h2>
        <div className="us-actions">{guideLinks.map(link => <Link key={link.href} className="us-action us-action-secondary" href={link.href}>{link.label}</Link>)}</div>
      </div>}
      {(localGuide || showPractice || guideStream || waterGuide) && state && <div id="free-study" tabIndex={-1}>
        <span className="us-kicker">Free study guide · {state.name}</span>
        {waterGuide && <section className="ny-picker" aria-label="New York water study">
          <div>
            <h2>Choose your New York water grade</h2>
            <p>{waterGuide === "water-treatment" ? "Check the treatment process and design capacity on your approval. The A and B grades cover different systems."
              : "Grade C includes small-system responsibilities. Check whether your system requires a Grade D distribution operator."}</p>
            <p>Use the free lessons and questions for your grade. The course bank covers the full stream. NYSDOH determines eligibility and exam requirements.</p>
          </div>
          <div className="ny-groups">
            <fieldset><legend>Grade on your approval</legend><div>
              {nyWaterGrades[waterGuide].map(g => <button key={g} type="button" aria-label={"Grade " + g}
                aria-pressed={g === grade} onClick={() => select("grade", g)}>{g}</button>)}
            </div></fieldset>
            {requestedGrade !== null && !grade && <p role="alert">Choose a valid grade for this water system.</p>}
          </div>
        </section>}
        {localGuide && <WastewaterGuide key={state.code + localGuide.stream} guide={localGuide} stateName={state.name} />}
        {showPractice && <NeweaPractice key={state.code} grade={neweaGrade(grade ?? null)} onSelect={value => select("grade", value)} />}
        {guideStream && <NYWastewaterGuide stream={guideStream} requested={requestedGrade === null ? null : ny?.grade ?? ""}
          onSelect={value => select("grade", value)} />}
        {(guideStream || waterGuide) && grade && stream &&
          <NYGradeStudy key={stream.key + "-" + grade} stream={stream.key} grade={grade} hasOffer={!!expandedPass}
            waterPractice={waterBank ? usCourseHref(waterBank, "practice", "NY") : undefined} />}
      </div>}
      {regional && !showPractice && state && <Link className="us-text-link" href={neweaHref(state.code)}>
        Try free NEWEA practice
      </Link>}
      {!localGuide && !guideStream && (!regional || choices.length > 0) && <section id={expandedPass ? "other-course-prices" : "course-prices"} className="us-course-section" aria-labelledby="us-prices-title">
          <h2 id="us-prices-title">Course prices and access</h2>
          {!choices.length && <p>Cards offering a course pass show its price and currency. If no courses are listed, change your state or stream filters.</p>}
          {choices.length > 0 && <p>Try 15 questions free. Each pass covers one course for 12 months. All passes are billed in US dollars (US$). Applicable taxes appear at checkout.</p>}
          {state?.code === "NV" && !invalidFilter && statePrograms.some(program => program.stream.startsWith("wastewater-")) &&
            <p className="us-coverage-note">
              {stream?.key === "wastewater-collection"
                ? "Nevada collection certification is voluntary. Grades 1–4 have study guides."
                : "Nevada treatment Grades II–IV have study guides. Treatment Grade I and Restricted status have no confirmed class match here."}
              {" "}The wastewater guides were reprinted in 2023. Confirm your exam edition with{" "}
              <a className="us-text-link" href="https://www.nvwea.org/needtoknow" target="_blank" rel="noopener noreferrer">NWEA</a>.
            </p>}
          {invalidState ? <div className="us-empty" role="status">That state is not recognized. Choose a state from the list.</div>
            : invalidStream ? <div className="us-empty" role="status">That certification stream is not recognized. Choose a stream from the list.</div>
            : availableStreams.length > 0 && state && stream ? <div className="us-empty">
              <p role="status">No {stream.label.toLowerCase()} course is listed for {state.name} yet.</p>
              <strong>Other streams available in {state.name}</strong>
              <div className="us-actions">{availableStreams.map(item => <Link className="us-action us-action-secondary" key={item.key}
                href={`/us/courses?state=${state.code}&stream=${item.key}#course-prices`}>{item.label}</Link>)}</div>
            </div>
            : !courses.length && !practiceCourses.length ? <p className="us-empty" role="status">No courses are listed for this selection. Check the exam guide for official sources.</p>
            : query.get("usProduct") && !selected && !chosenPass && !passMismatch ? <p role="status">Your requested course is not listed for this selection. Review the options below before choosing a course.</p>
            : null}
          {selected && <div className="us-card-grid us-course-grid" data-selected-course={selected.courseKey}>
            <USCourseCard inventory={inventory} key={selected.courseKey} course={selected} state={state} stream={stream?.key} ny={ny} selected independent={practiceCourses.some(course => course.courseKey === selected.courseKey)} />
          </div>}
      </section>}
      {listed.length > 0 && <section className="us-course-section us-catalogue public-redesign public-redesign-seo" aria-label="Courses">
        {US_STREAMS.filter(item => listed.some(course => course.track === item.key)).map(item => <section key={item.key} className="us-stream-courses">
          <h2>{item.label}</h2>
          <CourseGrid>{inLadderOrder(listed.filter(course => course.track === item.key)).map(course => {
            const card = usCourseCardDetails(course, state, stream?.key, ny);
            return card && <CourseCard key={card.key} courseKey={card.courseKey} trackLabel={card.trackLabel} displayName={card.displayName}
              levelLabel={card.levelLabel} count={<CoursePracticeCount courseKey={course.courseKey} inventory={inventory} />}
              description={card.description} price={card.price} term={card.term} href={card.href}>
              {card.lesson && <a href={card.lesson.href} className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-blue-700 underline">{card.lesson.label}</a>}
            </CourseCard>;
          })}</CourseGrid>
        </section>)}
      </section>}
      {!state && !invalidFilter && stateLinks.length > 0 && <section className="us-course-section" aria-labelledby="us-state-courses">
        <h2 id="us-state-courses">Courses written for one state</h2>
        <p>Open your state to see its courses, classes and prices.</p>
        <div className="us-card-grid">{stateLinks.map(({ item, count }) =>
          <Link key={item.code} href={`/us/states/${item.slug}${stream ? `?stream=${stream.key}` : ""}`} className="us-card us-state-card">
            <span className="us-code">{item.code}</span><strong>{item.name}</strong>
            <small>{count} {count === 1 ? "course" : "courses"}</small>
          </Link>)}</div>
      </section>}
      {state && !invalidFilter && <div className="us-notice">
        <h2>{state.name} exam details</h2>
        <p>{usRegistrationCheck(state)}</p>
        <Link href={`/us/states/${state.slug}${details.size ? `?${details}` : ""}`} className="us-action us-action-secondary">View {state.name} exam details</Link>
      </div>}
    </main>
  </USPageLayout>;
}

import { listedEdition } from "@/lib/wastewaterOffer";
import { wastewaterStudy } from "@/lib/wastewaterStudy";
import { CoursePracticeCount } from "@/components/CoursePracticeCount";
import { operatorCountAnswer } from "@shared/operatorInventory";
import { FinderInventory, useOperatorInventory } from "@/hooks/useOperatorInventory";
import { US_DOCUMENTS } from "@shared/sitePolicy";
import { ArrowRight, Check, ChevronDown, ClipboardCheck, Droplets, MessageSquareText, Network, PencilLine, Play, Recycle, Waves } from "lucide-react";
import type { ReactNode } from "react";
import { Link, useSearch } from "wouter";
import HomepageCourseDiscovery from "@/components/HomepageCourseDiscovery";
import TrainingShowcase from "@/components/TrainingShowcase";
import USPageLayout from "@/components/USPageLayout";
import HomepageShowcase from "@/components/HomepageShowcase";
import TrustedOrganizations from "@/components/TrustedOrganizations";
import LearnerReviews from "@/components/LearnerReviews";
import { ManagerDashboardExample } from "@/components/HomepageTeams";
import USProductDemo from "@/components/USProductDemo";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useUSExamSchedule } from "@/hooks/useUSExamSchedule";
import { US_STREAMS, sharedUSCourses, usCourseHref, getStateByCode, matchedUSCourses, usCatalogueCourses, selectedUSCatalogueCourse } from "@shared/usExamRouting";
import { usCataloguePassHref, usCatalogueProduct } from "@/lib/usCoursePass";
import { formatProductPrice } from "@shared/products";
import { US_STATE_NAMES, usStateIdentity } from "@shared/usStateNames";
import "./Landing.css";
import "./USLanding.css";

const ROMAN = ["", "I", "II", "III", "IV"] as const;
const STREAM_DETAILS: Record<string, { icon: ReactNode; description: string }> = {
  "water-treatment": { icon: <Droplets size={22} aria-hidden="true" />, description: "Coagulation, filtration, disinfection and chemical feed." },
  "wastewater-treatment": { icon: <Recycle size={22} aria-hidden="true" />, description: "Activated sludge, nutrient removal, solids and lab work." },
  "water-distribution": { icon: <Network size={22} aria-hidden="true" />, description: "Mains, storage, pressure zones and cross-connection control." },
  "wastewater-collection": { icon: <Waves size={22} aria-hidden="true" />, description: "Gravity sewers, lift stations and inflow and infiltration." },
};

export default function USLanding() {
  const inventory = useOperatorInventory();
  usePageMeta({
    ...US_DOCUMENTS.home,
  });

  const search = useSearch();
  const query = new URLSearchParams(search);
  const stateCode = usStateIdentity(query.get("state"))?.code ?? "";
  useUSExamSchedule(stateCode);
  const streamKey = US_STREAMS.find(item => item.key === query.get("stream"))?.key ?? "";
  const state = US_STATE_NAMES.find(item => item.code === stateCode);
  const catalogueHref = (stream: string) => {
    const next = new URLSearchParams();
    if (stateCode) next.set("state", stateCode); else next.delete("state");
    if (stream) next.set("stream", stream); else next.delete("stream");
    if (selectedKey && stream === streamKey) next.set("usProduct", selectedKey);
    return `/us/courses${next.size ? `?${next}` : ""}`;
  };
  const invalidSelection = (query.has("state") && !state) || (query.has("stream") && !streamKey);
  const dedicatedCourses = invalidSelection ? [] : sharedUSCourses(streamKey).filter(course => course.examFamily === "us-wpi");
  const stateConfig = getStateByCode(stateCode);
  const filtered = invalidSelection ? [] : stateConfig ? usCatalogueCourses(stateConfig, streamKey) : dedicatedCourses;
  const example = query.has("usProduct")
    ? selectedUSCatalogueCourse(filtered, query.get("usProduct"))
    : !stateConfig || filtered.length === 1 ? filtered[0] : undefined;
  const selectedKey = stateConfig && streamKey && ["usProduct", "state", "stream"].every(key => query.getAll(key).length === 1)
    ? example?.courseKey : undefined;
  const stateDetailsHref = `${state ? `/us/states/${state.slug}` : "/us/states"}${streamKey ? `?stream=${streamKey}` : ""}${selectedKey ? `&usProduct=${encodeURIComponent(selectedKey)}` : ""}`;
  const formulaHref = example && usCourseHref(example, "formula", stateConfig?.code);
  const practiceHref = example && usCourseHref(example, "practice", stateConfig?.code, query.getAll("stream").length === 1 ? streamKey : undefined);
  const mockHref = example && usCourseHref(example, "mock", stateConfig?.code);
  const streamSummary = (stream: string) => {
    if (stateConfig) {
      const edition = listedEdition(inventory, stateConfig.code, stream);
      const count = usCatalogueCourses(stateConfig, stream).length + Number(!!edition);
      const matched = matchedUSCourses(stateConfig, stream).length;
      const range = [
        matched > 0 && `${matched} matched`,
        count > matched && `${count - matched} independent`,
      ].filter(Boolean).join(" · ");
      return { count, range };
    }
    const courses = sharedUSCourses(stream);
    const levels = courses.map(course => course.classLevel).filter(level => level > 0);
    const low = Math.min(...levels), high = Math.max(...levels);
    const range = levels.length === 0 ? "" : low === high ? `Class ${ROMAN[low]}` : `Classes ${ROMAN[low]}–${ROMAN[high]}`;
    return { count: courses.length, range };
  };

  return (
    <USPageLayout inventory={inventory}>
      <main className="echelon-homepage usl">
        <section className="us-hero" aria-labelledby="us-intro-title">
          <div className="homepage-hero">
            <div className="homepage-hero-copy">
              <div className="course-path-hero">
                <span className="homepage-kicker">US water &amp; wastewater certification</span>
                <h1 id="us-intro-title" className="landing-hero-reveal landing-hero-reveal-1">Prepare for your <span>operator exam.</span></h1>
                <p className="course-path-intro landing-hero-reveal landing-hero-reveal-2">Explore equipment in 3D, practice in US units and get step-by-step help from your AI Tutor.</p>
                <div className="homepage-hero-actions">
                  <a className="homepage-primary-button" href="#find-course">Find your course <ArrowRight size={18} aria-hidden="true" /></a>
                  <Link href="/us/teams" className="homepage-secondary-button">Train your team <ArrowRight size={17} aria-hidden="true" /></Link>
                </div>
                <p className="homepage-hero-note"><Check size={16} aria-hidden="true" /> Try a 15-question quiz preview or a free study guide without an account.</p>
              </div>
            </div>
            <div className="homepage-hero-visual">
              <HomepageShowcase us><USProductDemo /></HomepageShowcase>
            </div>
          </div>
        </section>

        <TrustedOrganizations />

        <section className="homepage-finder-section" id="find-course" aria-label="Find your certification course">
          <FinderInventory.Provider value={inventory}>
            <HomepageCourseDiscovery defaultCountry="us" />
          </FinderInventory.Provider>
          <p className="usl-note">Exam providers and local grades differ by state. Match the course to your state approval. <Link className="us-text-link" href={stateDetailsHref}>{state ? `View ${state.name} exam details` : "Check state exam details"}</Link> <Link className="us-text-link" href="/us/courses">Browse all US courses</Link></p>
        </section>

        {!state && dedicatedCourses.length > 0 && (
          <section className="usl-band" aria-labelledby="us-start-title">
            <div className="us-main">
              <div className="usl-heading">
                <span className="us-kicker">No state needed</span>
                <h2 id="us-start-title">Or start a course right now</h2>
                <p>Dedicated US Class I courses, written in US customary units with worked calculation steps.</p>
              </div>
              <div className="usl-course-grid">
                {dedicatedCourses.map(course => {
                  const product = usCatalogueProduct(course);
                  return <article className="us-card usl-course" key={course.courseKey} data-course-key={course.courseKey}>
                    <span className="us-badge">Dedicated US Class I course</span>
                    <h3>{course.displayName}</h3>
                    <CoursePracticeCount us inventory={inventory} courseKey={course.courseKey} />
                    <p>15 free practice questions, then 12 months of access with a course pass.</p>
                    <div className="us-actions">
                      <Link href={usCourseHref(course, "practice")!} className="us-action">Practice <ArrowRight size={16} aria-hidden="true" /></Link>
                      <Link href={usCourseHref(course, "mock")!} className="us-action us-action-secondary">Mock exam</Link>
                      {course.flashcardPath && <Link href={usCourseHref(course, "flashcards")!} className="us-action us-action-secondary">Flashcards</Link>}
                    </div>
                    {product && <Link href={usCataloguePassHref(course)} className="us-text-link" aria-label={`View course pass for ${course.displayName} · ${formatProductPrice(product)}`}>View course pass · {formatProductPrice(product)} <ArrowRight size={16} aria-hidden="true" /></Link>}
                  </article>;
                })}
              </div>
            </div>
          </section>
        )}

        <section className="us-main" aria-labelledby="us-stream-title">
          <div className="usl-heading">
            <span className="us-kicker">Four streams</span>
            <h2 id="us-stream-title">Browse by stream</h2>
            {state ? <p>See the {state.name} courses in each stream. Check your exam and local grade before buying.</p>
              : <p>Dedicated US Class I courses cover water treatment and water distribution in US customary units. Shared WPI preparation spans Classes I–IV across the four streams.</p>}
          </div>
          <div className="usl-stream-grid">
            {US_STREAMS.map(item => {
              const summary = streamSummary(item.key);
              const study = wastewaterStudy(stateConfig?.code, item.key, summary.count > 0);
              return (
                <Link className="us-card us-stream-tile" key={item.key} href={catalogueHref(item.key)}>
                  <span className="usl-stream-icon">{STREAM_DETAILS[item.key]?.icon}</span>
                  <h3>{item.label}</h3>
                  <p>{STREAM_DETAILS[item.key]?.description}</p>
                  <span className="usl-stream-meta">{summary.count ? `${summary.count} ${state ? "" : "WPI "}${summary.count === 1 ? "course" : "courses"}` : study?.title ?? "No courses listed"}{summary.range ? ` · ${summary.range}` : ""}</span>
                  <span className="usl-stream-link">{state ? summary.count ? `View courses for ${state.name}` : study ? `Study in ${state.name}` : `Check ${state.name} options` : "View courses"} <ArrowRight size={16} aria-hidden="true" /></span>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="usl-band" aria-labelledby="us-tools-title">
          <div className="us-main">
            <div className="usl-heading">
              <span className="us-kicker">More than a question bank</span>
              <h2 id="us-tools-title">Learn it. Practice it. Put it to the test.</h2>
              <p>Study tools vary by course. {example ? `Explore the tools for ${example.displayName}.` : "Choose your course in the finder to open its study tools."}</p>
            </div>
            <div className="usl-stages">
              <article className="usl-stage">
                <div className="usl-stage-top"><MessageSquareText size={24} aria-hidden="true" /><span>01 / Understand</span></div>
                <h3>Get past the part that stops you.</h3>
                <p>Break down calculations with worked solutions, then review the formulas and flashcards. Try 10 free AI Tutor messages per course, with a daily allowance for active course-pass holders.</p>
                <ul><li>Step-by-step calculation support</li><li>Formula references in US units</li><li>Flashcards by topic</li></ul>
                {formulaHref && <Link href={formulaHref} className="us-text-link">Open the US formula sheets <ArrowRight size={16} aria-hidden="true" /></Link>}
              </article>
              <article className="usl-stage usl-stage-featured">
                <div className="usl-stage-top"><PencilLine size={24} aria-hidden="true" /><span>02 / Practice</span></div>
                <h3>Work the questions yourself.</h3>
                <p>Practice by topic and read the explanation for every answer, right or wrong, so you know why before you move on.</p>
                <ul><li>Topic practice, course by course</li><li>Explanations for every answer</li><li>Free quiz previews and study guides</li></ul>
                {practiceHref && <Link href={practiceHref} className="us-text-link">Try a practice question <ArrowRight size={16} aria-hidden="true" /></Link>}
              </article>
              <article className="usl-stage">
                <div className="usl-stage-top"><ClipboardCheck size={24} aria-hidden="true" /><span>03 / Rehearse the exam</span></div>
                <h3>Find the gaps before exam day.</h3>
                <p>Work against the clock in timed mock exams, then use your results and topic accuracy to plan the next session.</p>
                <ul><li>Timed mock exams and review</li><li>Results by topic</li><li>Progress dashboard</li></ul>
                {mockHref && <Link href={mockHref} className="us-text-link">Open a timed mock exam <ArrowRight size={16} aria-hidden="true" /></Link>}
              </article>
            </div>
          </div>
        </section>

        <details open className="homepage-disclosure homepage-tours" onToggle={event => {
          if (!event.currentTarget.open) event.currentTarget.querySelectorAll("video").forEach(video => video.pause());
        }}>
          <summary><Play size={16} aria-hidden="true" /> Watch narrated plant tours <ChevronDown size={18} aria-hidden="true" /></summary>
          <TrainingShowcase compact us />
        </details>

        <LearnerReviews />

        <section className="homepage-teams" id="teams" aria-labelledby="us-team-title">
          <div className="homepage-teams-summary">
            <div>
              <span className="homepage-kicker">For utilities and employers</span>
              <h2 id="us-team-title">Prepare your crew for exam day</h2>
              <p className="homepage-teams-lead">Tell us your state, the grades your operators need and how many people are studying. We’ll confirm course coverage and pricing with you.</p>
            </div>
            <Link className="homepage-primary-button" href="/us/teams">Explore team training <ArrowRight size={17} aria-hidden="true" /></Link>
          </div>
          <details className="homepage-disclosure">
            <summary>Preview the manager dashboard <ChevronDown size={18} aria-hidden="true" /></summary>
            <div className="homepage-teams-inner">
              <div className="homepage-teams-copy">
                <h3>See who could use a hand</h3>
                <p className="homepage-teams-lead">Check when each operator last practiced and who has an exam coming up. Use the study estimates to decide where a review session could help.</p>
                <p className="homepage-teams-lead">US team training is arranged by inquiry. We can also build walkthroughs for your plant and equipment.</p>
                <Link className="homepage-text-link" href="/us/teams#contact">Discuss your training needs <ArrowRight size={16} aria-hidden="true" /></Link>
              </div>
              <ManagerDashboardExample us />
            </div>
          </details>
        </section>

        <section className="usl-band" aria-labelledby="us-faq-title">
          <div className="us-main usl-faq">
            <div className="usl-heading usl-heading-center">
              <span className="us-kicker">Before you start</span>
              <h2 id="us-faq-title">Common questions</h2>
            </div>
            <details><summary>How many practice questions are available?</summary><p>{operatorCountAnswer(inventory, "en")}</p></details>
            <details><summary>Can I try a course before I buy?</summary><p>Yes. Standard course previews include up to 15 practice questions. Multi-state wastewater passes have free study guides with sample questions for your state. Neither option requires an account or credit card.</p></details>
            <details><summary>Does a course cover my state’s exam?</summary><p>Choose your state, system and grade in the course finder. Check the exam edition with your certifying authority. Shared WPI courses include metric calculations and Canadian examples. State study plans add local guidance and US unit practice.</p></details>
            <details><summary>How does course access work?</summary><p>An Individual Exam Pass gives 12 months of access to one selected course from successful payment. All passes on the US site are billed in US dollars, including shared WPI courses. If two states use the same WPI course, one pass covers that course in both states.</p></details>
            <details><summary>What is included in a course?</summary><p>Practice questions with explanations, timed mock exams, flashcards, formula references and progress tracking, plus 10 free AI Tutor messages per course and a daily allowance with an active course pass. Open a course to check which tools it includes.</p></details>
          </div>
        </section>
      </main>
    </USPageLayout>
  );
}

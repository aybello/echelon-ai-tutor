import { wastewaterStudy } from "@/lib/wastewaterStudy";
import { CoursePracticeCount } from "@/components/CoursePracticeCount";
import { operatorCountAnswer } from "@shared/operatorInventory";
import { FinderInventory, useOperatorInventory } from "@/hooks/useOperatorInventory";
import { US_DOCUMENTS } from "@shared/sitePolicy";
import { ArrowRight, ArrowUpRight, Check, ClipboardCheck, Droplets, MessageSquareText, Network, PencilLine, Recycle, Star, Waves } from "lucide-react";
import type { ReactNode } from "react";
import { Link, useSearch } from "wouter";
import HomepageCourseDiscovery from "@/components/HomepageCourseDiscovery";
import TrainingShowcase from "@/components/TrainingShowcase";
import USPageLayout from "@/components/USPageLayout";
import USProductDemo from "@/components/USProductDemo";
import { usePageMeta } from "@/hooks/usePageMeta";
import { US_STREAMS, sharedUSCourses, usCourseHref, getStateByCode, matchedUSCourses, usCatalogueCourses, selectedUSCatalogueCourse } from "@shared/usExamRouting";
import { usCataloguePassHref, usCatalogueProduct } from "@/lib/usCoursePass";
import { formatProductPrice } from "@shared/products";
import { US_STATE_NAMES, usStateIdentity } from "@shared/usStateNames";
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
  const streamKey = US_STREAMS.find(item => item.key === query.get("stream"))?.key ?? "";
  const state = US_STATE_NAMES.find(item => item.code === stateCode);
  const catalogueHref = (stream: string) => {
    const next = new URLSearchParams();
    if (stateCode) next.set("state", stateCode); else next.delete("state");
    if (stream) next.set("stream", stream); else next.delete("stream");
    return `/us/courses${next.size ? `?${next}` : ""}`;
  };
  const stateDetailsHref = `${state ? `/us/states/${state.slug}` : "/us/states"}${streamKey ? `?stream=${streamKey}` : ""}`;
  const invalidSelection = (query.has("state") && !state) || (query.has("stream") && !streamKey);
  const dedicatedCourses = invalidSelection ? [] : sharedUSCourses(streamKey).filter(course => course.examFamily === "us-wpi");
  const stateConfig = getStateByCode(stateCode);
  const filtered = invalidSelection ? [] : stateConfig ? usCatalogueCourses(stateConfig, streamKey) : dedicatedCourses;
  const example = query.has("usProduct")
    ? selectedUSCatalogueCourse(filtered, query.get("usProduct"))
    : !stateConfig || filtered.length === 1 ? filtered[0] : undefined;
  const formulaHref = example && usCourseHref(example, "formula", stateConfig?.code);
  const practiceHref = example && usCourseHref(example, "practice", stateConfig?.code);
  const mockHref = example && usCourseHref(example, "mock", stateConfig?.code);
  const streamSummary = (stream: string) => {
    if (stateConfig) {
      const count = usCatalogueCourses(stateConfig, stream).length;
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
    <USPageLayout>
      <main className="usl">
        <section className="us-hero" aria-labelledby="us-intro-title">
          <div className="us-main us-landing-hero">
            <div>
              <span className="us-kicker">United States · Water and wastewater</span>
              <h1 id="us-intro-title">Prepare for your operator exam.</h1>
              <p className="us-lead">Practice questions with explanations, worked calculations in US customary units, timed mock exams and flashcards, in one study workspace.</p>
              <div className="us-actions">
                <a className="us-action" href="#find-course">Find your course <ArrowRight size={16} aria-hidden="true" /></a>
                <Link href="/us/courses" className="us-action us-action-secondary">Browse all US courses <ArrowRight size={16} aria-hidden="true" /></Link>
              </div>
              <p className="usl-free"><Check size={17} aria-hidden="true" /> Start free: 15 practice questions per course, no account needed.</p>
            </div>
            <USProductDemo />
          </div>
        </section>

        <section className="us-main" id="find-course" aria-label="Find your certification course">
          <FinderInventory.Provider value={inventory}>
            <HomepageCourseDiscovery defaultCountry="us" />
          </FinderInventory.Provider>
          <p className="usl-note">Exam providers and local grades differ by state. Independent practice banks are listed separately from confirmed exam matches. <Link className="us-text-link" href={stateDetailsHref}>{state ? `View ${state.name} exam details` : "Check state exam details"}</Link></p>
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
                    <CoursePracticeCount inventory={inventory} courseKey={course.courseKey} />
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
            {state ? <p>See which {state.name} streams have confirmed program matches or independent practice. Check your exam and local grade before buying.</p>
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
                <ul><li>Topic practice, course by course</li><li>Explanations for every answer</li><li>15 free questions per course</li></ul>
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

        <TrainingShowcase compact />

        <section className="usl-band" aria-labelledby="us-review-title">
          <div className="us-main usl-review-layout">
            <div className="usl-heading">
              <span className="us-kicker">From Echelon learners</span>
              <h2 id="us-review-title">Learning that fits around the job.</h2>
              <p>Real experiences from learners using Echelon to prepare.</p>
              <a href="https://www.google.com/maps/place/?q=place_id:ChIJ_eBKhGWFK4gRayMFuRSVLys&hl=en" target="_blank" rel="noopener noreferrer" className="us-text-link">Read reviews on Google <ArrowUpRight size={16} aria-hidden="true" /></a>
            </div>
            <figure className="us-card usl-review">
              <div className="usl-stars" role="img" aria-label="5 out of 5 stars">{Array.from({ length: 5 }, (_, index) => <Star key={index} size={20} fill="currentColor" aria-hidden="true" />)}</div>
              <blockquote><p>“I have to retake my OIT certificate because it expired a long time ago. These mok questions are great, they explain if you got a question wrong along with what the correct answer is. I will be studying with this for sure.”</p></blockquote>
              <figcaption><strong>Canadian Veggie</strong><span>Google reviewer · 5 stars</span><small>Public Google review, checked November 20, 2026. Original wording.</small></figcaption>
            </figure>
          </div>
        </section>

        <section className="us-main" aria-labelledby="us-team-title">
          <aside className="us-team usl-team">
            <div><span className="us-kicker">For utilities and employers</span><h2 id="us-team-title">Training a team?</h2><p>Give each operator a structured path to their next exam, and see where they need support.</p></div>
            <Link className="us-action" href="/us/teams">Explore team training <ArrowRight size={16} aria-hidden="true" /></Link>
          </aside>
        </section>

        <section className="usl-band" aria-labelledby="us-faq-title">
          <div className="us-main usl-faq">
            <div className="usl-heading usl-heading-center">
              <span className="us-kicker">Before you start</span>
              <h2 id="us-faq-title">A few useful answers.</h2>
            </div>
            <details><summary>How many practice questions are available?</summary><p>{operatorCountAnswer(inventory, "en")}</p></details>
            <details><summary>Can I try a course before I buy?</summary><p>Yes. Each paid operator course includes 15 free practice questions, with no account or credit card.</p></details>
            <details><summary>Does a course cover my state’s exam?</summary><p>Courses use US customary units. Coverage of state-specific rules varies by course. Use the course finder or your state’s page to see confirmed routes, and confirm the exam and class with your state authority.</p></details>
            <details><summary>How does course access work?</summary><p>An Individual Exam Pass gives 12 months of access to one selected course from successful payment. Employers can assign access through a team licence.</p></details>
            <details><summary>What is included in a course?</summary><p>Practice questions with explanations, timed mock exams, flashcards, formula references and progress tracking, plus 10 free AI Tutor messages per course and a daily allowance with an active course pass. Tools vary by course; open a course to see what it includes.</p></details>
          </div>
        </section>
      </main>
    </USPageLayout>
  );
}

// Echelon Institute — US Landing Page v3
// Rebuilt to mirror the main Landing.tsx: clean homepage layout, course-first.
// Courses are one step away; the state funnel is an optional refinement, not a gate.
import { Link } from "wouter";
import { useState, type ReactNode } from "react";
import {
  ArrowRight,
  BookOpen,
  Calculator,
  ClipboardCheck,
  Layers,
  MapPin,
} from "lucide-react";
import LandingNav from "@/components/LandingNav";
import USCourseFinder from "@/components/USCourseFinder";
import { ECHELON_LOGO_URL } from "@/components/SiteNav";
import { usePageMeta } from "@/hooks/usePageMeta";
import { US_STREAMS, sharedUSCourses, usCourseHref } from "@/lib/stateConfig";
import "./Landing.css";
import "./USLanding.css";

const STREAM_BLURB: Record<string, string> = {
  "water-treatment": "Coagulation, filtration, disinfection, chemical feed and source-water quality.",
  "wastewater-treatment": "Activated sludge, nutrient removal, biosolids, lab analysis and equipment O&M.",
  "water-distribution": "Pipe materials, pressure zones, cross-connection control and system hydraulics.",
  "wastewater-collection": "Gravity sewers, lift stations, infiltration/inflow and confined-space safety.",
};

function ToolCard({ icon, title, description, href }: { icon: ReactNode; title: string; description: string; href: string }) {
  return (
    <Link href={href} className="homepage-tool-card">
      <span className="homepage-tool-icon">{icon}</span>
      <span><strong>{title}</strong><small>{description}</small></span>
      <ArrowRight size={17} aria-hidden="true" />
    </Link>
  );
}

function FaqItem({ question, answer }: { question: string; answer: string }) {
  const [open, setOpen] = useState(false);
  return (
    <article className="homepage-faq-item">
      <h3><button type="button" onClick={() => setOpen(value => !value)} aria-expanded={open}>
        <span>{question}</span><span aria-hidden="true" className={open ? "is-open" : ""}>+</span>
      </button></h3>
      {open && <p>{answer}</p>}
    </article>
  );
}

export default function USLanding() {
  usePageMeta({
    title: "US Water & Wastewater Operator Exam Prep | Echelon Institute",
    description: "Practice questions, worked calculations, timed mock exams and flashcards for US water and wastewater operators. Browse courses by stream, or check your state's exam route.",
    path: "/us",
  });

  // Feature the dedicated US Class I courses directly on the landing so courses
  // are one click away. The full catalogue (all streams and levels) lives on /us/courses.
  const featured = sharedUSCourses().filter(course => course.examFamily === "us-wpi").slice(0, 4);

  return (
    <div className="echelon-homepage">
      <LandingNav currentPath="/us" rightSlot={<Link href="/us/courses" className="homepage-get-started">Browse courses <ArrowRight size={14} aria-hidden="true" /></Link>} />

      <main>
        {/* Hero — course-first */}
        <section className="homepage-hero" aria-labelledby="us-hero-title">
          <div className="homepage-hero-copy">
            <span className="homepage-kicker">Study support for US operators</span>
            <h1 id="us-hero-title">Prepare for your water or wastewater operator exam.</h1>
            <p className="homepage-hero-lede">
              Practice questions, worked calculations, timed mock exams and flashcards — in US customary units.
              Jump straight into a course, or check your state's exam route first.
            </p>
            <div className="homepage-hero-actions">
              <Link className="homepage-primary-button" href="/us/courses">Browse courses <ArrowRight size={18} aria-hidden="true" /></Link>
              <Link href="/us/states" className="homepage-secondary-button">Check your state <ArrowRight size={17} aria-hidden="true" /></Link>
            </div>
            <p className="homepage-hero-note">Try practice questions before you buy. Confirm your exam and eligibility with your state certifying authority.</p>
          </div>
          <div className="homepage-hero-visual">
            <aside className="homepage-workspace" aria-label="Example worked solution from the study tools">
              <div className="homepage-workspace-topbar">
                <div className="homepage-workspace-product"><img className="homepage-workspace-logo" src={ECHELON_LOGO_URL} alt="" /><span>Echelon Institute</span></div>
                <span className="homepage-preview-badge">Example</span>
              </div>
              <div className="homepage-workspace-body">
                <span className="homepage-workspace-eyebrow">Worked calculation · Water Class I (US units)</span>
                <h2>Practice. Learn. Improve.</h2>
                <div className="homepage-example-question">
                  <span>Chlorine dosage</span>
                  <p>A plant treats 2.0 MGD and needs a 2.5 mg/L chlorine dose. How many lbs/day of chlorine are required?</p>
                  <strong>Answer: 41.7 lbs/day</strong>
                </div>
                <Link href="/formulas-us-class1" className="homepage-example-link">Explore the formula sheets <ArrowRight size={15} aria-hidden="true" /></Link>
              </div>
            </aside>
          </div>
        </section>

        {/* Tools — direct links into the study workspace */}
        <section id="tools" className="homepage-section homepage-tools-section" aria-labelledby="us-tools-title">
          <div className="homepage-section-heading homepage-section-heading-left">
            <span className="homepage-kicker">A better way to prep</span>
            <h2 id="us-tools-title">Everything in one study workspace.</h2>
            <p>Work through questions, calculations and timed exam conditions with the same course context in each study mode.</p>
          </div>
          <div className="homepage-tool-grid">
            <ToolCard icon={<BookOpen size={21} aria-hidden="true" />} title="Practice questions" description="Course-specific questions with explanations." href="/us-class1-water" />
            <ToolCard icon={<Calculator size={21} aria-hidden="true" />} title="Formula sheets" description="Flow, dosing and hydraulics in US units." href="/formulas-us-class1" />
            <ToolCard icon={<ClipboardCheck size={21} aria-hidden="true" />} title="Mock exams" description="Build confidence under timed conditions." href="/us-class1-water-mock" />
            <ToolCard icon={<Layers size={21} aria-hidden="true" />} title="Flashcards" description="Reinforce key concepts by topic." href="/us-class1-water-flashcards" />
          </div>
        </section>

        <section className="homepage-proof-strip" aria-label="Echelon US platform facts">
          <div><strong>4 streams</strong><span>treatment, distribution, collection</span></div>
          <div><strong>Class I–IV</strong><span>WPI preparation levels</span></div>
          <div><strong>US units</strong><span>MGD, lbs/day, psi</span></div>
          <div><strong>Practice to mock</strong><span>one study workspace</span></div>
        </section>

        {/* Courses — front and centre */}
        <section id="courses" className="homepage-section homepage-us-courses-section" aria-labelledby="us-courses-title">
          <div className="homepage-section-heading">
            <span className="homepage-kicker">Courses</span>
            <h2 id="us-courses-title">Start a course now.</h2>
            <p>Dedicated US Class I courses in water treatment and distribution, plus shared WPI preparation across four streams at Class I–IV.</p>
          </div>

          <USCourseFinder />

          {featured.length > 0 && (
            <div className="homepage-us-course-grid">
              {featured.map(course => (
                <article key={course.courseKey} className="homepage-us-course-card" data-course-key={course.courseKey}>
                  <span className="homepage-us-course-badge">Dedicated US Class I course</span>
                  <h3>{course.displayName}</h3>
                  <p>Written to the WPI Class 1 Need-to-Know Criteria in US customary units, with cited public sources and worked calculation steps.</p>
                  <div className="homepage-us-course-actions">
                    <Link href={usCourseHref(course, "practice")!} className="homepage-primary-button">Practice <ArrowRight size={16} aria-hidden="true" /></Link>
                    <Link href={usCourseHref(course, "mock")!} className="homepage-secondary-button">Mock exam</Link>
                    {course.flashcardPath && <Link href={usCourseHref(course, "flashcards")!} className="homepage-secondary-button">Flashcards</Link>}
                  </div>
                </article>
              ))}
            </div>
          )}

          <div className="homepage-us-stream-row" role="list" aria-label="Browse courses by stream">
            {US_STREAMS.map(stream => (
              <Link key={stream.key} href={`/us/courses?stream=${stream.key}`} className="homepage-us-stream-chip" role="listitem">
                <span className="homepage-us-stream-dot" style={{ background: stream.color }} aria-hidden="true" />
                <span><strong>{stream.label}</strong><small>{STREAM_BLURB[stream.key]}</small></span>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            ))}
          </div>

          <div className="homepage-us-courses-cta">
            <Link href="/us/courses" className="homepage-text-link">Browse the full course catalogue <ArrowRight size={16} aria-hidden="true" /></Link>
          </div>
        </section>

        {/* State check — demoted to an optional refinement */}
        <section className="homepage-section homepage-us-state-section" aria-labelledby="us-state-title">
          <div className="homepage-us-state-card">
            <span className="homepage-kicker"><MapPin size={14} aria-hidden="true" /> Writing in a specific state?</span>
            <h2 id="us-state-title">Check your state's exam route.</h2>
            <p>Exam providers, classifications and requirements differ by state. See which streams and levels have a confirmed route, and what needs separate state-specific preparation.</p>
            <Link href="/us/states" className="homepage-secondary-button">Find your state <ArrowRight size={17} aria-hidden="true" /></Link>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="homepage-section homepage-faq-section" aria-labelledby="us-faq-title">
          <div className="homepage-section-heading"><span className="homepage-kicker">Before you start</span><h2 id="us-faq-title">A few useful answers.</h2></div>
          <div className="homepage-faq-list">
            <FaqItem question="Can I try a course before I buy?" answer="Yes. Open any course and try practice questions before you decide on course access." />
            <FaqItem question="Do the courses cover my state's exam?" answer="Our courses teach standardized exam content in US customary units — they do not cover any single state's own regulations. Use 'Check your state' to see which streams and levels have a confirmed route, and confirm current requirements with your certifying authority." />
            <FaqItem question="How does course access work?" answer="An Individual Exam Pass provides 12 months of access to one selected course from successful payment. Teams have separate access options for assigned operators." />
            <FaqItem question="What's included in a course?" answer="Practice questions with explanations, timed mock exams, flashcards, formula sheets and AI Tutor study support. Inclusions and question totals are listed on the pricing page before checkout." />
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="homepage-footer">
        <div className="homepage-footer-main">
          <div className="homepage-footer-brand"><img className="homepage-footer-logo" src={ECHELON_LOGO_URL} alt="Echelon Institute logo" /><div><strong>Echelon Institute</strong><p>Operator certification preparation for water and wastewater professionals.</p></div></div>
          <div className="homepage-footer-links">
            <div><strong>Explore</strong><Link href="/us/courses">Browse courses</Link><Link href="/us/states">Find your state</Link><Link href="/formulas-us-class1">Formula sheets</Link></div>
            <div><strong>Teams</strong><Link href="/us/teams">Team training</Link><Link href="/pricing?country=US">Pricing</Link></div>
            <div><strong>Support</strong><Link href="/about">About Echelon</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></div>
          </div>
        </div>
        <div className="homepage-footer-bottom">
          <span>© {new Date().getFullYear()} Echelon Institute. All rights reserved.</span>
          <span>Independent exam preparation. Not affiliated with or endorsed by WPI, ABC or any state certifying authority. Confirm your exam before choosing a course. <Link href="/">Canada site</Link></span>
        </div>
      </footer>
    </div>
  );
}

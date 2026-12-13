import { US_DOCUMENTS } from "@shared/sitePolicy";
import { ArrowRight } from "lucide-react";
import { Link, useSearch } from "wouter";
import HomepageCourseDiscovery from "@/components/HomepageCourseDiscovery";
import USPageLayout from "@/components/USPageLayout";
import { usePageMeta } from "@/hooks/usePageMeta";
import { US_STREAMS } from "@/lib/stateConfig";
import { US_STATE_NAMES, usStateIdentity } from "@shared/usStateNames";

const STUDY_GROUPS = [
  { title: "Learn a topic", tools: [
    ["Topic practice", "Work through practice questions and review the explanations."],
    ["AI Tutor", "With an active course pass, ask for help with a concept or calculation."],
  ] },
  { title: "Review the details", tools: [
    ["Flashcards", "Revisit key terms and processes by topic."],
    ["Formula references", "Review calculations and check which references your exam allows."],
  ] },
  { title: "Check your progress", tools: [
    ["Timed mock exams", "Practice pacing and revisit topics you missed."],
    ["Progress dashboard", "Use practice results and topic accuracy to plan your next session."],
  ] },
] as const;

export default function USLanding() {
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

  return (
    <USPageLayout>
      <main>
        <section className="us-hero" aria-labelledby="us-intro-title">
          <div className="us-main">
            <div>
              <span className="us-kicker">United States · Water and wastewater</span>
              <h1 id="us-intro-title">Prepare for your operator exam.</h1>
              <p className="us-lead">Start with your state. Exam providers and local grades differ, so check which courses match your certification stream. Independent practice banks are listed separately from confirmed exam matches.</p>
              <Link href="/us/courses" className="us-text-link">Browse all US courses <ArrowRight size={16} aria-hidden="true" /></Link>
            </div>

          </div>
        </section>

        <section className="us-main" id="find-course" aria-label="Find your certification course">
          <HomepageCourseDiscovery defaultCountry="us" />
          <Link className="us-text-link" href={stateDetailsHref}>{state ? `View ${state.name} exam details` : "Check state exam details"}</Link>
        </section>

        <section className="us-stream-band" aria-labelledby="us-stream-title">
          <div className="us-main">
            <h2 id="us-stream-title">Browse by stream</h2>
            <p>Dedicated US Class I courses cover water treatment and water distribution in US customary units. Shared WPI preparation spans Classes I–IV across the four streams. Confirm the exam and class with your state authority.</p>
            <div className="us-card-grid us-stream-grid">
              {US_STREAMS.map(item => (
                <Link className="us-card us-stream-tile" key={item.key} href={catalogueHref(item.key)}>
                  <h3>{item.label}</h3>
                  <span>{state ? `View courses for ${state.name}` : "View courses"} <ArrowRight size={16} aria-hidden="true" /></span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className="us-main" aria-labelledby="us-tools-title">
          <h2 id="us-tools-title">Tools for your study plan</h2>
          <p>Study tools vary by course. Open your selected course to see what’s available.</p>
          <div className="us-card-grid us-tools">
            {STUDY_GROUPS.map(group => (
              <section className="us-card" key={group.title}>
                <h3>{group.title}</h3>
                <dl>{group.tools.map(([name, description]) => (
                  <div key={name}><dt>{name}</dt><dd>{description}</dd></div>
                ))}</dl>
              </section>
            ))}
          </div>
          <aside className="us-team" aria-labelledby="us-team-title">
            <div><h2 id="us-team-title">Training a team?</h2><p>Talk to Echelon about your operators’ training needs.</p></div>
            <Link className="us-action us-action-secondary" href="/us/teams">Explore team training <ArrowRight size={16} aria-hidden="true" /></Link>
          </aside>
        </section>
      </main>
    </USPageLayout>
  );
}

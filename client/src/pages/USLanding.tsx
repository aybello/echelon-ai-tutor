import { ArrowRight } from "lucide-react";
import { Link, useLocation, useSearch } from "wouter";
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
    title: "US Water Operator Exam Prep | Echelon Institute",
    description: "Find water and wastewater operator preparation by state and stream. Explore dedicated US Class I courses, shared WPI preparation and independent state practice banks.",
  });

  const [, navigate] = useLocation();
  const search = useSearch();
  const query = new URLSearchParams(search);
  const stateCode = usStateIdentity(query.get("state"))?.code ?? "";
  const streamKey = US_STREAMS.find(item => item.key === query.get("stream"))?.key ?? "";
  const select = (key: "state" | "stream", value: string) => {
    const next = new URLSearchParams();
    const selectedState = key === "state" ? value : stateCode;
    const selectedStream = key === "stream" ? value : streamKey;
    if (selectedState) next.set("state", selectedState);
    if (selectedStream) next.set("stream", selectedStream);
    navigate(`/us${next.size ? `?${next}` : ""}`, { replace: true });
  };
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
          <div className="us-main us-landing-hero">
            <div>
              <span className="us-kicker">United States · Water and wastewater</span>
              <h1 id="us-intro-title">Prepare for your operator exam.</h1>
              <p className="us-lead">Start with your state. Exam providers and local grades differ, so check which courses match your certification stream. Independent practice banks are listed separately from confirmed exam matches.</p>
              <Link href="/us/courses" className="us-text-link">Browse all US courses <ArrowRight size={16} aria-hidden="true" /></Link>
            </div>
            <form className="us-card us-finder" action="/us/courses" method="get" aria-labelledby="us-finder-title" onSubmit={event => {
              event.preventDefault();
              if (state) navigate(catalogueHref(streamKey));
            }}>
              <h2 id="us-finder-title">Find your course</h2>
              <div className="us-filters">
                <label htmlFor="us-finder-state">State
                  <select id="us-finder-state" name="state" required value={stateCode} onChange={event => select("state", event.target.value)}>
                    <option value="">Choose your state</option>
                    {US_STATE_NAMES.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
                  </select>
                </label>
                <label htmlFor="us-finder-stream">Certification stream (optional)
                  <select id="us-finder-stream" name="stream" value={streamKey} onChange={event => select("stream", event.target.value)}>
                    <option value="">All streams</option>
                    {US_STREAMS.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
                  </select>
                </label>
              </div>
              <div className="us-actions">
                <button type="submit" className="us-action">View courses <ArrowRight size={16} aria-hidden="true" /></button>
                <Link className="us-text-link" href={stateDetailsHref}>{state ? `View ${state.name} exam details` : "Check state exam details"}</Link>
              </div>
            </form>
          </div>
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
            <Link className="us-action us-action-secondary" href="/teams">Explore team training <ArrowRight size={16} aria-hidden="true" /></Link>
          </aside>
        </section>
      </main>
    </USPageLayout>
  );
}

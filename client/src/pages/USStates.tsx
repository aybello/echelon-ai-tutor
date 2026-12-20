import { useOperatorInventory } from "@/hooks/useOperatorInventory";
import { listedStreams } from "@/lib/wastewaterOffer";
import { wastewaterStudy } from "@/lib/wastewaterStudy";
import { useState } from "react";
import { Link, useSearch } from "wouter";
import { usePageMeta } from "@/hooks/usePageMeta";
import USPageLayout, { USHero } from "@/components/USPageLayout";
import { US_STATE_CONFIGS, US_STREAMS, isSharedProgram, resolveUSProgram, matchedUSCourses, usCatalogueCourses } from "@shared/usExamRouting";

export default function USStates() {
  const inventory = useOperatorInventory();
  const streamKeys = new URLSearchParams(useSearch()).getAll("stream");
  const stream = US_STREAMS.find(item => item.key === streamKeys[0]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  usePageMeta({ title: "US Operator Exam Routes by State | Echelon Institute", description: "Find your state and certification stream. Check official sources, confirmed shared WPI preparation and state-specific course needs." });
  if (streamKeys.length > 1 || (streamKeys.length === 1 && !stream)) {
    return <USPageLayout>
      <USHero title="Find your state">
        <p role="alert">We couldn’t identify the certification stream in this link.</p>
      </USHero>
      <main className="us-main">
        <Link className="us-action" href="/us/states">Show all streams</Link>
      </main>
    </USPageLayout>;
  }
  const needle = search.trim().toLowerCase();
  const states = Object.values(US_STATE_CONFIGS).filter(state => {
    const programs = state.programs.filter(program => !stream || program.stream === stream.key);
    const hasShared = programs.some(program => isSharedProgram(program));
    const hasDedicated = programs.some(program => ["wpi-customized", "state-specific", "mixed"].includes(resolveUSProgram(program).examSystem));
    const matchesSearch = !needle || [state.name, state.code, ...programs.map(program => program.authorityName)].some(value => value.toLowerCase().includes(needle));
    return matchesSearch && (filter === "all" || (filter === "shared" && hasShared) || (filter === "dedicated" && hasDedicated));
  });
  return <USPageLayout>
    <USHero title="Find your state">
      <span className="us-badge">Exam guides for all 50 states</span>
      <p>Select a state to see its exam requirements and available courses. Confirmed program matches and independent practice banks are listed separately.</p>
      <div className="us-filters">
        <label>Search states or authorities<input type="search" placeholder="State name, abbreviation or authority" value={search} onChange={event => setSearch(event.target.value)} /></label>
        <label>Show states<select value={filter} onChange={event => setFilter(event.target.value)}>
          <option value="all">All states</option><option value="shared">With a confirmed shared WPI route</option><option value="dedicated">With state-specific or customized exams</option>
        </select></label>
      </div>
    </USHero>
    <main className="us-main">
      <p role="status">{states.length} state routes shown. Open a state to check the exact stream, class and available preparation.</p>
      {stream && <p>Showing availability for <strong>{stream.label}</strong>. <Link className="us-text-link" href="/us/states">Show all streams</Link></p>}
      <div className="us-card-grid">{states.map(state => {
        const total = usCatalogueCourses(state, stream?.key).length;
        const matched = matchedUSCourses(state, stream?.key).length;
        const independent = total - matched;
        const option = wastewaterStudy(state.code, stream?.key, total > 0);
        return <Link key={state.code} href={`/us/states/${state.slug}${stream ? `?stream=${stream.key}` : ""}`} className="us-card us-state-card">
          <span className="us-code">{state.code}</span><strong>{state.name}</strong>
          {matched > 0 && <small>{matched} confirmed program {matched === 1 ? "match" : "matches"}</small>}
          {independent > 0 && <small>{independent} independent practice {independent === 1 ? "bank" : "banks"}</small>}
          {listedStreams(inventory, state.code, stream?.key).map(item => <small key={item}>Wastewater {item} study pass</small>)}
          {option && <small>{option.title}</small>}
          {!total && !option && <small>No course listed for this stream. Check the state guide.</small>}
        </Link>;
      })}</div>
      {states.length === 0 && <p className="us-empty">No states match. Clear the search or choose another filter.</p>}
    </main>
  </USPageLayout>;
}

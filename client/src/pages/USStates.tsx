import { useOperatorInventory } from "@/hooks/useOperatorInventory";
import { useUSExamSchedule } from "@/hooks/useUSExamSchedule";
import { listedStreams } from "@/lib/wastewaterOffer";
import { wastewaterStudy } from "@/lib/wastewaterStudy";
import { useState } from "react";
import { Link, useSearch } from "wouter";
import { usePageMeta } from "@/hooks/usePageMeta";
import { US_STATE_DIRECTORY_META } from "@shared/usStateSeo";
import USPageLayout, { USHero } from "@/components/USPageLayout";
import { US_STATE_CONFIGS, US_STREAMS, isSharedProgram, resolveUSProgram, usCatalogueCourses } from "@shared/usExamRouting";

export default function USStates() {
  useUSExamSchedule("*");
  const inventory = useOperatorInventory();
  const streamKeys = new URLSearchParams(useSearch()).getAll("stream");
  const stream = US_STREAMS.find(item => item.key === streamKeys[0]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  usePageMeta(US_STATE_DIRECTORY_META);
  if (streamKeys.length > 1 || (streamKeys.length === 1 && !stream)) {
    return <USPageLayout inventory={inventory}>
      <USHero title={US_STATE_DIRECTORY_META.h1}>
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
    const matchesFilter = filter === "all" || programs.some(program => {
      const current = resolveUSProgram(program);
      if (filter === "shared") return isSharedProgram(current);
      if (filter === "association") return current.examSystem === "association-specific";
      return filter === "dedicated" && ["wpi-customized", "state-specific", "mixed"].includes(current.examSystem);
    });
    const matchesSearch = !needle || [state.name, state.code, ...programs.map(program => program.authorityName)].some(value => value.toLowerCase().includes(needle));
    return matchesSearch && matchesFilter;
  });
  return <USPageLayout inventory={inventory}>
    <USHero title={US_STATE_DIRECTORY_META.h1}>
      <span className="us-badge">Exam guides for all 50 states</span>
      <p>Select your state to see its courses, prices and exam requirements.</p>
      <div className="us-filters">
        <label>Search states or authorities<input type="search" placeholder="State name, abbreviation or authority" value={search} onChange={event => setSearch(event.target.value)} /></label>
        <label>Show states<select value={filter} onChange={event => setFilter(event.target.value)}>
          <option value="all">All states</option>
          <option value="shared">States that use shared WPI exams</option>
          <option value="dedicated">State-specific exam requirements</option>
          <option value="association">Association certifications</option>
        </select></label>
      </div>
    </USHero>
    <main className="us-main">
      <p role="status">{states.length} {states.length === 1 ? "state" : "states"} shown.</p>
      {stream && <p>Showing availability for <strong>{stream.label}</strong>. <Link className="us-text-link" href="/us/states">Show all streams</Link></p>}
      <div className="us-card-grid">{states.map(state => {
        const total = usCatalogueCourses(state, stream?.key).length;
        const option = wastewaterStudy(state.code, stream?.key, total > 0);
        return <Link key={state.code} href={`/us/states/${state.slug}${stream ? `?stream=${stream.key}` : ""}`} className="us-card us-state-card">
          <span className="us-code">{state.code}</span><strong>{state.name}</strong>
          {total > 0 && <small>{total} {total === 1 ? "course" : "courses"}</small>}
          {listedStreams(inventory, state.code, stream?.key).map(item => <small key={item}>Wastewater {item} study pass</small>)}
          {option && <small>{option.title}</small>}
          {!total && !option && <small>No course listed for this stream. Check the state guide.</small>}
        </Link>;
      })}</div>
      {states.length === 0 && <p className="us-empty">No states match. Clear the search or choose another filter.</p>}
    </main>
  </USPageLayout>;
}

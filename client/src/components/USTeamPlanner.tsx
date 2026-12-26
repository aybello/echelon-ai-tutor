import { useState } from "react";
import { useUSExamSchedule } from "@/hooks/useUSExamSchedule";
import { ArrowRight, BookOpenCheck, CalendarDays, ChartNoAxesCombined, UsersRound } from "lucide-react";
import { US_STREAMS } from "@shared/usExamRouting";
import { usStateIdentity } from "@shared/usStateNames";
import { USTeamCredentialNotes } from "@/components/USTeamCredentialNotes";
import { teamCoverage, teamTierForStream } from "@/lib/usTeamCoverage";
import { CoverageCards, OperatorCount, StateSelect, seatSeed, stateSeed, validSeats } from "./TeamPlanControls";

const benefits = [
  [UsersRound, "Assign courses by operator, exam and grade from one manager dashboard."],
  [BookOpenCheck, "Give operators practice questions and explanations they can review between shifts."],
  [ChartNoAxesCombined, "Use practice scores and recent activity to plan your next coaching session."],
  [CalendarDays, "Track license renewal dates from the records your team enters."],
] as const;

export function USTeamBenefits() {
  return <section className="teams-features" aria-labelledby="us-team-benefits">
    <h2 id="us-team-benefits">How your crew can use Echelon</h2>
    <ul className="teams-benefits">
      {benefits.map(([Icon, text]) => <li key={text}><Icon size={19} aria-hidden="true" />{text}</li>)}
    </ul>
  </section>;
}

// Combined water-supply courses count once even when offered in both streams.
function previewGroups(code: string, streams: (typeof US_STREAMS)[number][]) {
  const listed = new Map<string, string>();
  return streams.map(stream => {
    const sharedWith = new Set<string>();
    const courses = teamCoverage(code, stream.key).filter(course => {
      const first = listed.get(course.key);
      if (first) {
        sharedWith.add(first);
        return false;
      }
      listed.set(course.key, stream.label);
      return true;
    });
    return { ...stream, courses, sharedWith: [...sharedWith] };
  });
}

export function USTeamPlanner() {
  const [code, setCode] = useState(stateSeed);
  const [stream, setStream] = useState(() => {
    const streams = new URLSearchParams(window.location.search).getAll("stream");
    if (!streams.length) return US_STREAMS[0];
    return streams.length === 1 ? US_STREAMS.find(item => item.key === streams[0]) : undefined;
  });
  const [all, setAll] = useState(false);
  const [quantity, setQuantity] = useState(() => seatSeed(true));
  const valid = validSeats(quantity, true);
  const state = usStateIdentity(code);
  useUSExamSchedule(state?.code);
  const groups = previewGroups(code, US_STREAMS.filter(item => all || item.key === stream?.key));
  const tier = all ? "all-access" : stream && teamTierForStream[stream.key];
  const coverage = all ? "All Streams" : stream?.label ?? "To be confirmed";
  const location = state?.name ?? "Multiple states or undecided";
  const operators = valid && quantity ? quantity : "To be confirmed";
  const summary = [
    "Please confirm course coverage and pricing for our US operator training plan.",
    "",
    "State: " + location,
    "Stream: " + coverage,
    "Operators: " + operators,
    "Grades or licenses needed: ",
  ].join("\r\n");

  return <section id="coverage" className="us-team-plan" aria-labelledby="ust-title">
    <div className="teams-product-intro">
      <h2 id="ust-title">Choose a plan for your crew</h2>
      <p>Compare coverage and request pricing by email. This planner doesn’t take payments.</p>
    </div>
    <CoverageCards all={all} singleAvailable={true} allAvailable={true} onChoose={setAll} />
    <div className="teams-workspace" tabIndex={-1}>
      <section className="teams-config-panel" aria-labelledby="ust-config">
        <h2 id="ust-config">Plan your training</h2>
        <p>Choose a state to preview courses. Operators can prepare for different grades within the same plan.</p>
        <StateSelect code={code} onChange={setCode} label="Training state" />
        {!all && <fieldset className="us-team-streams">
          <legend>Certification stream</legend>
          {US_STREAMS.map(item => <label key={item.key}>
            <input type="radio" name="training-stream" value={item.key} checked={stream?.key === item.key} onChange={() => setStream(item)} />
            {item.label}
          </label>)}
        </fieldset>}
        <OperatorCount value={quantity} onChange={setQuantity} inquiry />
        <div className="ust-match" aria-live="polite">
          {!tier ? <p>Choose a stream to see courses.</p> : !state ? (
            <p>If your team works across state lines, include all locations in your email.</p>
          ) : <>
            <h3>{state.name} course preview</h3>
            {groups.map(group => <div key={group.key}>
              <h4>{group.label}</h4>
              {!!group.courses.length && <ul>{group.courses.map(course => <li key={course.key}>{course.label}</li>)}</ul>}
              {!!group.sharedWith.length && <p>Shared courses appear under {group.sharedWith.join(" and ")} above.</p>}
              {!group.courses.length && !group.sharedWith.length && <p>Contact us to check course availability for this stream.</p>}
            </div>)}
            <p>These options may include shared WPI material or independent practice. Confirm the local exam and grade with your certification authority.</p>
            <USTeamCredentialNotes code={code} tier={tier} />
          </>}
        </div>
      </section>
      <aside className="teams-invoice" id="contact" aria-labelledby="ust-request">
        <h2 id="ust-request">Your training request</h2>
        <div className="teams-bill" aria-live="polite" aria-atomic="true">
          <div><span>State</span><strong>{location}</strong></div>
          <div><span>Coverage</span><strong>{coverage}</strong></div>
          <div><span>Operators</span><strong>{operators}</strong></div>
        </div>
        <p>Add the grades or licenses your crew needs so we can confirm coverage and pricing.</p>
        <a className="us-team-primary" aria-disabled={!valid || undefined}
          href={valid ? `mailto:abello@echeloninstitute.ca?subject=US%20team%20training&body=${encodeURIComponent(summary)}` : undefined}>
          Request a team plan <ArrowRight size={17} aria-hidden="true" />
        </a>
        <small>Opens a draft in your email app. You can also write to abello@echeloninstitute.ca.</small>
      </aside>
    </div>
  </section>;
}

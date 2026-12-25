import { useState } from "react";
import { useUSExamSchedule } from "@/hooks/useUSExamSchedule";
import { ArrowRight, ChartNoAxesCombined, BookOpenCheck, UsersRound } from "lucide-react";
import { US_STREAMS } from "@shared/usExamRouting";
import { US_STATE_NAMES, usStateIdentity } from "@shared/usStateNames";
import { USTeamCredentialNotes } from "@/components/USTeamCredentialNotes";
import { teamCoverage, teamTierForStream } from "@/lib/usTeamCoverage";
import "./USTeamPlanner.css";

const benefits = [
  [UsersRound, "Assign by operator", "Give each operator the courses they need for their next exam. Manage the roster in one place."],
  [BookOpenCheck, "Practice between shifts", "Operators can work through questions and review explanations on their own schedule."],
  [ChartNoAxesCombined, "Focus your coaching", "Review practice scores and recent activity to see who could use help before exam day."],
] as const;

export function USTeamBenefits() {
  return <section className="us-main ust-benefits" aria-label="What managers and operators can do">
    {benefits.map(([Icon, title, description]) => <div key={title}>
      <Icon aria-hidden="true" size={27} /><h2>{title}</h2><p>{description}</p>
    </div>)}
  </section>;
}

export function USTeamPlanner() {
  const query = new URLSearchParams(window.location.search);
  const [code, setCode] = useState<string>(usStateIdentity(query.get("state"))?.code ?? "");
  const [stream, setStream] = useState(US_STREAMS.find(item => item.key === query.get("stream")) ?? US_STREAMS[0]);
  const [quantity, setQuantity] = useState("");
  const state = usStateIdentity(code);
  useUSExamSchedule(state?.code);
  const courses = teamCoverage(code, stream.key);
  const summary = [
    "I'd like to discuss US operator training.",
    "State: " + (state?.name ?? "Multiple states or undecided"),
    "Stream: " + stream.label,
    "Operators: " + (/^[1-9]\d{0,4}$/.test(quantity) ? quantity : "To be confirmed"),
    "Grades or licenses needed: ",
  ].join("\r\n");

  return <section id="coverage" className="us-main ust-planner" aria-labelledby="ust-title">
    <div className="ust-intro">
      <span>Team training</span>
      <h2 id="ust-title">What does your crew need?</h2>
      <p>Choose a state and a certification stream to see the courses your team could use. You can mix grades within a crew.</p>
      <label>Training state
        <select value={code} onChange={event => setCode(event.target.value)}>
          <option value="">Choose a state</option>
          {US_STATE_NAMES.map(s => <option key={s.code} value={s.code}>{s.name}</option>)}
        </select>
      </label>
      <fieldset>
        <legend>Certification stream</legend>
        {US_STREAMS.map(item => <label key={item.key}>
          <input type="radio" name="training-stream" checked={stream.key === item.key} onChange={() => setStream(item)} />
          {item.label}
        </label>)}
      </fieldset>
    </div>
    <div className="ust-match">
      <div aria-live="polite">
        <span>{state?.name ?? "All 50 states"}</span>
        <h3>{stream.label}</h3>
        {courses.length ? <>
          <ul>{courses.map(item => <li key={item.key}>{item.label}</li>)}</ul>
          <p>These study options may include shared WPI material or independent practice. Confirm the local exam and grade with your certification authority.</p>
        </> : <p>{state ? "Contact us to check course availability for this stream." : "Select a state to see course names. If your team works across state lines, include the locations in your request."}</p>}
        <USTeamCredentialNotes code={code} tier={teamTierForStream[stream.key]} />
      </div>
      <div id="contact">
        <label>Number of operators (optional)
          <input type="number" inputMode="numeric" min="1" max="99999" value={quantity} placeholder="e.g. 7" onChange={event => setQuantity(event.target.value)} />
        </label>
        <a className="us-action" href={`mailto:abello@echeloninstitute.ca?subject=US%20team%20training&body=${encodeURIComponent(summary)}`}>Request a team plan <ArrowRight size={17} aria-hidden="true" /></a>
        <small>Opens your email app. You can also write to abello@echeloninstitute.ca.</small>
      </div>
    </div>
  </section>;
}

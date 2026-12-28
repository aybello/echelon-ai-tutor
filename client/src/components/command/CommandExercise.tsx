import { useId, useRef, useState } from "react";
import {
  Activity, ArrowRight, ArrowRightLeft, Check, ChevronRight, CircleGauge, ClipboardList,
  Droplets, Factory, FlaskConical, Filter, Hospital, House, Radar, ShieldCheck, TriangleAlert, Users, Warehouse, Waves,
} from "lucide-react";
import {
  getScenarioStepAtIndex,
  type Choice, type ScenarioMeta, type ScenarioStep, type Telemetry,
} from "@shared/commandScenarios";
import CommandInspection from "./CommandInspection";
import { inspectionFor } from "./inspection";
import type { DecisionRecord } from "./CommandReview";

type ExerciseProps = {
  scenario: ScenarioMeta;
  step: ScenarioStep;
  choices: Choice[];
  choice: Choice | null;
  decisions: DecisionRecord[];
  plantState: {label: string; value: number}[];
  response: string;
  onResponse: (response: string) => void;
  judgmentPending: boolean;
  judgmentError: boolean;
  judgmentDegraded: boolean;
  onSubmitJudgment: () => void;
  onUseChoices: () => void;
  onChoose: (choice: Choice) => void;
  onContinue: () => void;
  reviewPending: boolean;
  reviewError: boolean;
};

const nodeIcons: Record<string, typeof Waves> = {
  "Raw intake": Waves, "Chemical feed": FlaskConical, Coagulation: FlaskConical, Flocculation: Droplets,
  Sedimentation: Warehouse, Filtration: Filter, Clearwell: Warehouse, Distribution: ArrowRightLeft,
  "Treatment plant": Factory, "Pumping station": Factory, "Pressure zone": CircleGauge,
  "Service area": House, Customers: Users, Storage: Warehouse, "Public health": Hospital,
};

function ProcessFlow({scenario, step}: Pick<ExerciseProps, "scenario" | "step">) {
  return <><ol className="ec-flow" aria-label={scenario.facilityName + " process"}>
    {scenario.processNodes.map((node, i) => {
      const Icon = nodeIcons[node] ?? ArrowRightLeft;
      return <li key={node} aria-current={step.focusNode === i ? "step" : undefined}>
        <span><Icon size={18} aria-hidden /></span>{node}
      </li>;
    })}
  </ol>
  <details className="ec-compact-flow">
    <summary><span>Current area</span> {scenario.processNodes[step.focusNode]}</summary>
    <ol>{scenario.processNodes.map((node, i) =>
      <li key={node} aria-current={step.focusNode === i ? 'step' : undefined}>{node}</li>
    )}</ol>
  </details></>;
}

function Reading({item}: {item: Telemetry}) {
  const id = useId();
  const min = Math.min(...item.trend);
  const range = Math.max(...item.trend) - min;
  const points = item.trend.map((n, i) => [
    3 + 88 * i / Math.max(1, item.trend.length - 1),
    range ? 28 - 22 * (n - min) / range : 17,
  ]);
  const line = points.map(([x,y], i) => (i ? 'L' : 'M') + x + ' ' + y).join(' ');
  const latest = points.at(-1);
  return <div className="ec-reading" data-status={item.status}>
    <dt>{item.label}</dt><dd>
      <b>{item.value} <small>{item.unit}</small></b>
      {latest && <svg viewBox="0 0 96 34" role="img" aria-label={'Recent readings ' + item.trend.join(', ') + ' ' + item.unit}>
        <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".2" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".015" />
        </linearGradient></defs>
        <path d={line + ' L91 34 L3 34 Z'} fill={'url(#' + id + ')'}/>
        <path d={line} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
        <circle cx={latest[0]} cy={latest[1]} r="3.3" fill="currentColor"/>
      </svg>}
      <span>{item.status}</span>
    </dd>
  </div>;
}

function RecordPanel({decisions, scenario, plantState, step}: Pick<ExerciseProps, "decisions" | "scenario" | "plantState" | "step">) {
  const ids = decisions.map(item => item.choiceId);
  const pump = scenario.id === "summit-pump-cavitation";
  const stopped = ids.length > 0;
  const onDuty = ids.includes("changeover") || step.id === "verify-standby" || step.id === "maintenance-handover";
  const lockedOut = ids.includes("secure-handover");
  return <section className="ec-card ec-record">
    {pump ? <>
      <h2><ShieldCheck size={19} aria-hidden />Station status</h2>
      <dl className="ec-station-status">
        <div><dt>P-101</dt><dd>{lockedOut ? "Locked out" : stopped ? "Stopped" : "Vibration alarm"}</dd></div>
        <div><dt>P-102</dt><dd>{onDuty ? "On duty" : "Standby"}</dd></div>
        <div><dt>Zone supply</dt><dd>{onDuty ? "P-102" : stopped ? "Storage tank" : "P-101"}</dd></div>
      </dl>
      <p>Speed trials leave the incident record and score unchanged.</p>
    </> : <>
    <h2><ShieldCheck size={19} aria-hidden /> Simulated plant state</h2>
    {plantState.map(state => <div className="ec-state" key={state.label}>
      {state.label}<b>{state.value}%</b>
      <div><span style={{width: state.value + '%', backgroundColor: state.value < 50 ? "#b43337" : state.value < 75 ? "#c57b08" : "#07826c"}}/></div>
    </div>)}
    <p>These estimates reflect your choices in this exercise.</p>
    </>}
    <details><summary><ClipboardList size={17} aria-hidden />Incident log ({decisions.length})</summary>
      <ol><li><time>{scenario.steps[0].time}</time> {scenario.incidentLabel}</li>
        {decisions.map((decision,i) =>
          <li key={decision.stepId}>
            <time>{getScenarioStepAtIndex(scenario, i, ids)?.time}</time> {decision.choiceLabel}
            <p>{decision.consequence}</p>
          </li>)}
      </ol>
    </details>
  </section>;
}

export default function CommandExercise(props: ExerciseProps) {
  const {step, choice, scenario, decisions, onResponse, response, judgmentPending, judgmentError, judgmentDegraded,
    onSubmitJudgment, reviewPending, reviewError, onContinue, onChoose, choices} = props;
  const previous = decisions.at(-1);
  const last = decisions.length === scenario.steps.length;
  const written = step.judgment && !judgmentDegraded && !choice;
  const station = inspectionFor(scenario.id, step);
  const pumpIndex = station?.pumpIndex;
  // During diagnosis and standby planning the live clock advances, but
  // the alarm instruments still show the original P-101 recording.
  const recordedAt = pumpIndex != null && pumpIndex < 3 ? scenario.steps[0].time : step.time;
  const showResponse = choice && (pumpIndex === 0 || ["isolate-filter", "isolate-zone", "changeover"].includes(choice.id));
  const [paused, setPaused] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const body = useRef<HTMLDivElement>(null);
  function jump(selector: string) {
    const el = body.current?.querySelector<HTMLElement>(selector);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({block: "start"});
  }
  return <div ref={body} className={station ? "ec-exercise ec-with-model" : "ec-exercise"}>
    <div className={station ? "ec-incident-body" : "qs-question-card"}>
    <div className="ec-brief">
      <div className="practice-module"><Radar size={18} aria-hidden />{scenario.facilityName}</div>
      <h2 tabIndex={-1} data-decision-heading>{step.title}</h2>
      <p>{step.briefing}</p>
      {station && <button className="ec-jump" onClick={() => jump(choice ? "[data-consequence]" : ".ec-decision")}>
        {choice ? "View consequence" : "Go to decision"} <ArrowRight size={15} aria-hidden />
      </button>}
      <div className="ec-alarm"><TriangleAlert size={18} aria-hidden />{step.alarm}</div>
    </div>
    {station && <CommandInspection key={step.id} station={station} stepId={step.id}
      choiceId={choice?.id} paused={paused} onPause={() => setPaused(p => !p)} />}
    <section className={station ? "ec-decision qs-question-card" : "ec-decision"} aria-label="Your decision" tabIndex={-1}>
      {!station && <ProcessFlow scenario={scenario} step={step} />}
      {written && step.judgment ? <div className="ec-written">
        <label htmlFor="ec-answer">{step.judgment.prompt}</label>
        <textarea id="ec-answer" value={response} onChange={e => onResponse(e.target.value)}
          maxLength={1200} rows={4} readOnly={judgmentPending} aria-describedby="ec-count" placeholder={step.judgment.placeholder} />
        <p id="ec-count">{response.trim().length}/1200 characters · Minimum {step.judgment.minCharacters}</p>
        {judgmentError && <p className="ec-error" role="alert">We couldn’t assess your response. Your text is still here. Check your connection and try again.</p>}
        <button className="ec-button ec-button--primary" disabled={judgmentPending || response.trim().length < step.judgment.minCharacters}
          onClick={onSubmitJudgment}>{judgmentPending ? "Assessing your response…" : "Commit judgment"}<ArrowRight size={16} aria-hidden /></button>
        {judgmentError && !judgmentPending && <button type="button" className="ec-button" onClick={props.onUseChoices}>Use answer choices</button>}
      </div> : <>
        {judgmentDegraded && !choice && <div role="status" className="ec-notice">
          <b>AI judgment is temporarily unavailable</b>
          <p>Choose the action closest to what you wrote to continue.</p>
        </div>}
        {!(choice && previous?.judgmentRubric) && <div className="practice-choices" role="group" aria-label="Possible actions">
          <h3>What would you do?</h3>
          {choices.map((option,index) => {
            const selected = choice?.id === option.id;
            return <button className="qs-option" key={option.id} onClick={() => onChoose(option)}
              aria-pressed={selected} disabled={Boolean(choice)}
              data-result={!selected ? undefined : option.points === 20 ? "correct" : option.points ? "partial" : "wrong"}>
              <span className="qs-option-letter" aria-hidden>{String.fromCharCode(65 + index)}</span>
              <span className="practice-choice-text">{option.label}</span>
              <span className="practice-choice-mark" aria-hidden>{selected && <Check size={12}/>}</span>
            </button>;
          })}
        </div>}
      </>}
      {choice && <section className="ec-outcome" data-consequence data-points={choice.points === 20 ? "full" : choice.points ? "partial" : "missed"}
        tabIndex={-1} aria-label="Plant consequence">
        <h3><span>Plant consequence</span><b>{choice.points}/20</b></h3>
        <p>{choice.consequence}</p>
        {station && showResponse &&
          <button className="ec-jump" onClick={() => jump(".ec-inspection")}>Inspect response in 3D</button>}
        {previous?.judgmentRubric && <>
          <h4>How your response was assessed</h4>
          <p>{previous.evaluationRationale}</p>
          <ul>{Object.entries(previous.judgmentRubric).map(([key,met]) =>
            <li key={key}><b>{met ? "Met" : "Review"}</b> · {key.replace(/([A-Z])/g," $1").toLowerCase()}</li>
          )}</ul>
        </>}
        {reviewError && <p role="alert" className="ec-error">The review couldn’t load. Your decisions are still here.</p>}
        <button className="ec-button ec-button--primary" disabled={reviewPending} onClick={onContinue}>
          {reviewPending ? "Preparing review…" : reviewError ? "Retry review" : last ? "Generate after-action review" : "Advance incident"}
          <ChevronRight size={17} aria-hidden />
        </button>
      </section>}
    </section>
    </div>
    <aside className="ec-rail">
    <section className="ec-card ec-instruments" aria-label="Simulated readings">
      <h2><Activity size={19} aria-hidden />{station?.pumpIndex != null ? station.title : "Plant readings"} <time>{recordedAt}</time></h2>
      <dl>{step.telemetry.map(item => <Reading key={item.label} item={item} />)}</dl>
    </section>
    <RecordPanel {...props}/>
    </aside>
  </div>;
}

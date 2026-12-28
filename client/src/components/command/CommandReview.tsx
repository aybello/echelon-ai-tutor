import {
  CheckCircle2, ChevronDown, Clock3, ExternalLink, ListPlus, RotateCcw,
  ShieldCheck, Target,
} from "lucide-react";
import {
  getScenarioStepAtIndex,
  type JudgmentRubric,
  type ScenarioMeta,
} from "@shared/commandScenarios";
import { signInHref } from "@shared/funnelNavigation";
import { EmailCapturePanel, FeedbackPanel } from "@/components/CommandFeedback";
import { inspectionFor } from "./inspection";
import "./CommandReview.css";

export type DecisionRecord = {
  stepId: string;
  choiceId: string;
  stepTitle: string;
  choiceLabel: string;
  consequence: string;
  points: number;
  operatorResponse?: string;
  judgmentRubric?: JudgmentRubric;
  evaluationRationale?: string;
};

export type Debrief = {
  summary: string;
  strengths: string[];
  improvements: string[];
  nextDrill: string;
  generatedBy: "ai" | "rules-engine";
  verification: {
    verified: true;
    label: string;
    attempts: number;
  };
  commandScore: number;
  optimalCalls: number;
  totalSteps: number;
  runSaved: boolean;
};

interface ReviewProps {
  scenario: ScenarioMeta;
  decisions: DecisionRecord[];
  debrief: Debrief;
  totalElapsed: number;
  guestId: string;
  isAuthenticated: boolean;
  checkingIdentity: boolean;
  isCurrent: () => boolean;
  drillQueued: boolean;
  queuePending: boolean;
  queueError: boolean;
  onQueue: () => void;
  onReplay: () => void;
  onScenarios: () => void;
}

function DecisionTimeline({ scenario, decisions }: Pick<ReviewProps, "scenario" | "decisions">) {
  const choiceIds = decisions.map(d => d.choiceId);
  // Start on the lowest-scoring call, just as the rule-based debrief does.
  const focus = decisions.reduce((lowest, item, index) =>
    item.points < decisions[lowest].points ? index : lowest, 0);
  return (
    <section className="ec-card ec-review-log">
      <h2>Decision timeline</h2>
      <ol>
        {decisions.map((decision, index) => {
          // The same step number can represent a different incident after an earlier choice.
          const step = getScenarioStepAtIndex(scenario, index, choiceIds);
          const observation = step && inspectionFor(scenario.id, step);
          const alternative = decision.points < 20 && step?.choices.find(choice => choice.points === 20);
          return (
            <li key={decision.stepId}>
              <details open={index === focus}>
                <summary>
                  <span className="ec-review-time">{step?.time}</span>
                  <span>{decision.stepTitle}</span>
                  <span className="ec-review-points" data-full={decision.points === 20}>{decision.points}/20</span>
                  <ChevronDown size={17} aria-hidden />
                </summary>
                <dl>
                  {observation && <>
                    <dt>At the time of the decision</dt>
                    <dd>{observation.pumpIndex != null && observation.title + " · "}{observation.reading.label} · {observation.reading.value} {observation.reading.unit}</dd>
                  </>}
                  <dt>{decision.judgmentRubric
                    ? "Action matched to your response"
                    : "Your action"}</dt>
                  <dd>{decision.choiceLabel}</dd>
                  <dt>Plant consequence</dt>
                  <dd>{decision.consequence}</dd>
                  {alternative && <>
                    <dt>For full credit in this scenario</dt>
                    <dd>{alternative.label}</dd>
                  </>}
                </dl>
              </details>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export default function CommandReview({
  scenario, decisions, debrief, totalElapsed, guestId,
  isAuthenticated, checkingIdentity, isCurrent, drillQueued, queuePending, queueError,
  onQueue, onReplay, onScenarios,
}: ReviewProps) {
  const { commandScore, optimalCalls, totalSteps, verification } = debrief;
  return (
    <div className="ec-review" lang="en">
      <section className="ec-card ec-review-result">
        <div className="ec-review-score">
          <svg aria-hidden viewBox="0 0 100 100" fill="none" strokeWidth="7">
            <circle cx="50" cy="50" r="45" stroke="var(--ec-line)" />
            <circle cx="50" cy="50" r="45" pathLength="100" stroke="var(--ec-blue)"
              strokeDasharray={`${commandScore} 100`} strokeLinecap={commandScore ? "round" : "butt"} transform="rotate(-90 50 50)" />
          </svg>
          <span><strong>{commandScore}</strong>/100</span>
          <span>Score</span>
        </div>
        <div>
          <h2>{scenario.title}</h2>
          <div className="ec-review-stats">
            <span><Target size={16} aria-hidden />{optimalCalls}/{totalSteps} optimal calls</span>
            <span><Clock3 size={16} aria-hidden />{Math.floor(totalElapsed / 60)} min {totalElapsed % 60} s</span>
          </div>
          <p>{debrief.summary}</p>
          <p className="ec-review-source" title={verification.label}>
            <ShieldCheck size={16} aria-hidden />
            {debrief.generatedBy === "ai" ? "AI review checked against your decisions" : "Review based on scenario scoring"}
          </p>
          {!debrief.runSaved && <p className="ec-review-warning" role="status">
            This run could not be saved. You can still review every decision below.
          </p>}
          <div className="ec-review-actions">
            <button type="button" onClick={onReplay} className="ec-button ec-button--primary">
              <RotateCcw size={16} aria-hidden />Run again
            </button>
            <button type="button" onClick={onScenarios} className="ec-button">
              All scenarios
            </button>
          </div>
        </div>
      </section>

      <div className="ec-card ec-review-coaching">
        {debrief.strengths.length > 0 && <section>
          <h2><CheckCircle2 size={20} aria-hidden />What went well</h2>
          <ul>{debrief.strengths.map((item, index) => <li key={index}>{item}</li>)}</ul>
        </section>}
        {debrief.improvements.length > 0 && <section>
          <h2><Target size={20} aria-hidden />What to practise</h2>
          <ul>{debrief.improvements.map((item, index) => <li key={index}>{item}</li>)}</ul>
        </section>}
        <section className="ec-review-next">
          <div>
            <h2>Recommended next drill</h2>
            <p>{debrief.nextDrill}</p>
          </div>
          {checkingIdentity ? <span role="status">Checking your account…</span>
            : !isAuthenticated ? (
              <a className="ec-button" href={signInHref("/command")} target="_blank" rel="noopener noreferrer">
                Sign in to queue <ExternalLink size={16} aria-hidden />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            ) : (
              <button type="button" className="ec-button" onClick={onQueue} disabled={drillQueued || queuePending}>
                {drillQueued ? <CheckCircle2 size={17} aria-hidden /> : <ListPlus size={17} aria-hidden />}
                {drillQueued ? "Drill queued" : queuePending
                  ? "Adding drill…" : "Queue simulation"}
              </button>
            )}
          {queueError && isAuthenticated && <p className="ec-review-warning" role="alert">
            Couldn’t queue this drill. Check your connection and try again.
          </p>}
        </section>
      </div>

      <DecisionTimeline scenario={scenario} decisions={decisions} />
      <div className="ec-review-extras">
        <FeedbackPanel scenarioId={scenario.id} guestId={guestId} isCurrent={isCurrent} />
        <EmailCapturePanel scenarioId={scenario.id} guestId={guestId} isCurrent={isCurrent} />
      </div>
    </div>
  );
}

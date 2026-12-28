import { useState } from "react";
import { hasInspection } from "./inspection";
import { ArrowRight, Box, Clock3, CloudRain, History, ListChecks, Play, Target, Trophy } from "lucide-react";
import { ALL_SCENARIOS, CEDAR_RIDGE_STORM, type ScenarioMeta } from "@shared/commandScenarios";
import { signInHref } from "@shared/funnelNavigation";
import { trpc } from "@/lib/trpc";
import TeamsWaterworks from "@/components/TeamsWaterworks";
import IncidentIllustration from "./IncidentIllustration";

function ScenarioFacts({scenario}: {scenario: ScenarioMeta}) {
  return <span className="ec-facts">
    <span><Clock3 size={15} aria-hidden />{scenario.durationLabel.replace("-minute scenario", " min")}</span>
    <span><ListChecks size={17} aria-hidden />{scenario.steps.length} decisions</span>
    {hasInspection(scenario.id) && <span className="ec-3d-label"><Box size={15} aria-hidden />3D inspection</span>}
  </span>;
}

function Performance({authenticated}: {authenticated: boolean}) {
  const [ranking, setRanking] = useState(false);
  const history = trpc.incidentCommand.getMyHistory.useQuery(undefined, {enabled: authenticated, retry: false});
  const board = trpc.incidentCommand.getLeaderboard.useQuery(undefined, {enabled: authenticated && ranking, retry: false});
  if (!authenticated) return <div className="ec-guest">
    <History size={21} aria-hidden />
    <p><a href={signInHref("/command")}>Sign in to track your runs</a> and compare your best score on the anonymous leaderboard.</p>
  </div>;
  const query = ranking ? board : history;
  return <section className="ec-card ec-history" aria-label="Your performance">
    <div className="ec-switch">
      <button aria-pressed={!ranking} onClick={() => setRanking(false)}><History size={17} aria-hidden />My runs</button>
      <button aria-pressed={ranking} onClick={() => setRanking(true)}><Trophy size={17} aria-hidden />Leaderboard</button>
    </div>
    {query.isPending ? <p role="status">Loading scores…</p>
      : query.isError ? <button className="ec-button" onClick={() => void query.refetch()}>Scores unavailable. Try again</button>
      : ranking ? <>
        <p>Top 20 personal bests. Names stay private.</p>
        {board.data?.length ? <ol>{board.data.map(entry =>
          <li key={entry.rank}><b>Rank {entry.rank}</b>
            <span>{entry.totalRuns} {entry.totalRuns === 1 ? "run" : "runs"}</span>
            <strong>{entry.bestScore}/100</strong>
          </li>)}</ol> : <p>No runs recorded yet.</p>}
      </> : history.data?.length ? <ol>{history.data.map(run =>
        <li key={run.id}>
          <b>{run.scenarioTitle}</b>
          <span>{run.optimalCalls}/{run.totalSteps} optimal · {new Date(run.completedAt).toLocaleDateString()}</span>
          <strong>{run.commandScore}/100</strong>
        </li>)}</ol> : <p>No runs yet. Complete a scenario to see your scores here.</p>}
  </section>;
}

type LibraryProps = {
  onBegin: (scenario: ScenarioMeta) => void;
  checkingIdentity: boolean;
  identityError: boolean;
  authenticated: boolean;
  onRetry: () => void;
  queuedDrill?: string;
};

export default function CommandLibrary({onBegin, checkingIdentity, identityError, authenticated, onRetry, queuedDrill}: LibraryProps) {
  const first = CEDAR_RIDGE_STORM;
  const others = ALL_SCENARIOS.filter(scenario => scenario.id !== first.id);
  return <>
    {queuedDrill && <div className="ec-card ec-queued"><Target size={19} aria-hidden /><b>Queued drill</b><span>{queuedDrill}</span></div>}
    <section className="ec-card ec-feature" aria-labelledby="ec-feature-title">
      <div className="ec-feature-copy">
        <span className="ec-kicker"><CloudRain size={18} aria-hidden /> Featured scenario</span>
        <h2 id="ec-feature-title">{first.title}</h2>
        <p>A storm hits the watershed. Follow the water from intake to clearwell in 3D. Inspect the equipment, check the readings and decide how to respond.</p>
        <div className="ec-start">
          <button className="ec-button ec-button--primary" aria-label={'Start scenario · ' + first.title} onClick={() => onBegin(first)}>
            <Play size={15} fill="currentColor" aria-hidden /> Start scenario
          </button>
          <ScenarioFacts scenario={first}/>
        </div>
      </div>
      <div className="ec-landscape"><TeamsWaterworks /></div>
    </section>
    <div className="ec-more"><h2 id="ec-more-title">More scenarios</h2><p>Each run ends with a review of your decisions.</p></div>
    <div className="ec-scenarios" role="group" aria-labelledby="ec-more-title">
      {others.map(scenario =>
        <button className="ec-card ec-scenario" key={scenario.id} onClick={() => onBegin(scenario)}>
          <IncidentIllustration id={scenario.id}/>
          <span className="ec-scenario-copy">
            <strong>{scenario.title}</strong>
            <span>{scenario.subtitle}</span>
            <span className="ec-scenario-footer"><ScenarioFacts scenario={scenario}/><ArrowRight aria-hidden size={19}/></span>
          </span>
        </button>)}
    </div>
    <div className="ec-perf">
      {checkingIdentity ? <p role="status">Checking your Command account…</p>
        : identityError ? <button className="ec-button" onClick={onRetry}>Account unavailable. Try again</button>
        : <Performance authenticated={authenticated}/>}
    </div>
  </>;
}

import { useEffect, useReducer, useRef, useState } from "react";
import { Link } from "wouter";
import {
  ArrowRight,
  Calculator,
  ChartLine,
  CheckCircle2,
  ClipboardCheck,
  FileClock,
  ListChecks,
  Play,
  RotateCcw,
} from "lucide-react";
import {
  assess,
  caseNames,
  initialOxygen,
  oxygenCases,
  oxygenReducer,
  reading,
  type Day,
  type OxygenDecision,
} from "@shared/oxygen";
import OxygenBench from "./OxygenBench";
import "./Oxygen.css";

export function useOxygen(active: boolean) {
  const [state, send] = useReducer(oxygenReducer, undefined, () =>
    initialOxygen()
  );
  const [playing, setPlaying] = useState<Day | null>(null);
  const [progress, animate] = useState(0);
  useEffect(() => {
    if (playing === null) return;
    if (!active) {
      setPlaying(null);
      animate(0);
      return;
    }
    const origin = performance.now();
    let frame = 0;
    const tick = (t: number) => {
      const pct = (t - origin) / 1500;
      if (pct >= 1) {
        send({ type: "review", day: playing });
        animate(0);
        setPlaying(null);
      } else {
        animate(Math.max(0.001, pct));
        frame = requestAnimationFrame(tick);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, playing]);
  return {
    state,
    send,
    playing,
    progress,
    review(day: Day) {
      if (playing !== null || !active) return;
      if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
        send({ type: "review", day });
        return;
      }
      setPlaying(day);
      animate(0.001);
    },
    restart() {
      setPlaying(null);
      animate(0);
      send({ type: "case", name: state.name });
    },
  };
}
type Session = ReturnType<typeof useOxygen>;
function Decision({
  question,
  answer,
  onAnswer,
  disabled = false,
}: {
  question: OxygenDecision;
  answer: number | null;
  onAnswer: (i: number) => void;
  disabled?: boolean;
}) {
  const correct = answer === question.answer;
  return (
    <>
      {question.choices.map((choice, i) => (
        <button
          key={i}
          className="ox-choice"
          disabled={disabled}
          aria-pressed={i === answer}
          onClick={() => onAnswer(i)}
        >
          <b aria-hidden="true">{"ABC"[i]}</b>
          {choice}
        </button>
      ))}
      {answer !== null && (
        <div role="status" className="ox-note" data-flag={!correct}>
          {correct && <CheckCircle2 />}
          <span>
            <strong>{correct ? "Correct. " : "Try again. "}</strong>
            {correct ? question.why : question.hint}
          </span>
        </div>
      )}
    </>
  );
}

const times = ["06:00", "08:00", "10:00", "12:00", "14:00", "16:00"];
function Trends({ session: { state, send } }: { session: Session }) {
  const { trend, diagnosis } = oxygenCases[state.name];
  const x = (i: number) => 50 + 82 * i,
    y = (value: number) => 178 - value * 4;
  const index = state.trendIndex;
  const [online, portable] = trend[index];
  const colour = ["#125bc2", "#007f74"];
  return (
    <section className="pl-card ox-panel ox-trend">
      <h2>
        <ChartLine /> Basin DO trend
      </h2>
      <p>
        Separate shift log from the aeration basin. Compare dissolved oxygen at
        the same location and time.
      </p>
      <div className="ox-legend">
        <span>Online</span>
        <span>Handheld</span>
        <b>mg/L</b>
      </div>
      <svg
        viewBox="0 0 507 214"
        role="img"
        aria-label="Dissolved oxygen from 06:00 to 16:00. Use the time slider to compare each pair."
      >
        {[0, 10, 20, 30, 40].map(n => (
          <g key={n}>
            <text x={36} y={y(n) + 5} textAnchor="end">
              {n / 10}
            </text>
            <path d={"M50 " + y(n) + "H460"} stroke="#dce8f4" />
          </g>
        ))}
        {times.map((t, i) => (
          <text key={i} x={x(i)} y="204" textAnchor="middle">
            {t}
          </text>
        ))}
        <path
          d={"M" + x(index) + " 18v160"}
          stroke="#8ca6c3"
          strokeDasharray="4 4"
        />
        {colour.map((c, j) => (
          <g key={j}>
            <polyline
              stroke={c}
              fill="none"
              style={{ strokeWidth: 3 }}
              strokeDasharray={j ? "7 6" : undefined}
              points={trend
                .map(([a, b], i) => x(i) + "," + y(j ? b : a))
                .join(" ")}
            />
            {trend.map(([a, b], i) => (
              <circle
                key={i}
                cx={x(i)}
                cy={y(j ? b : a)}
                r={(i === index ? 8 : 5) - (j ? 2 : 0)}
                stroke={j ? "white" : c}
                fill={j ? c : "white"}
              />
            ))}
          </g>
        ))}
      </svg>
      <input
        type="range"
        aria-label="Basin DO trend"
        min={0}
        max={trend.length - 1}
        step={1}
        value={index}
        aria-valuetext={
          times[index] +
          ", online " +
          reading(online) +
          " and handheld " +
          reading(portable) +
          " mg/L"
        }
        onChange={e =>
          send({ type: "time", index: Number(e.currentTarget.value) })
        }
      />
      <div className="ox-values">
        <span>
          {times[index]}
          <strong>mg/L</strong>
        </span>
        <span>
          Online<strong>{reading(online)}</strong>
        </span>
        <span>
          Handheld<strong>{reading(portable)}</strong>
        </span>
        <span>
          Gap<strong>{reading(Math.abs(online - portable))}</strong>
        </span>
      </div>
      <h3>What does the shift log support?</h3>
      <Decision
        question={diagnosis}
        answer={state.trendChoice}
        onAnswer={index => send({ type: "trendAnswer", index })}
      />
    </section>
  );
}

export default function OxygenLab({
  session,
  quiz,
  related,
}: {
  session: Session;
  quiz: string;
  related: string;
}) {
  const { state, send, progress, playing } = session;
  const { name, reviewed, selected, choice, showMath } = state;
  const scenario = oxygenCases[name],
    record = scenario.record;
  const { factor, initial, final } = record;
  const correction = "correction" in record ? record.correction : undefined;
  const { loss, seed, bod, enoughLoss, enoughLeft } = assess(record);
  const decision = useRef<HTMLElement>(null);
  const busy = playing !== null;
  const day = playing ?? selected;
  const value = (d: Day) => reading(d === 0 ? initial : final);
  const complete = reviewed.length === 2;
  const nextDay = reviewed.includes(selected)
    ? selected === 0
      ? 5
      : 0
    : selected;
  const detail = complete
    ? "Compare the measured drop and the oxygen remaining with the exercise criteria."
    : reviewed.length
      ? "Review the other endpoint to unlock the quality checks."
      : "Replay the two archived dissolved oxygen readings to assess five-day biochemical oxygen demand (BOD₅).";
  function select(day: Day) {
    if (!busy) send({ type: "select", day });
  }
  return (
    <div className="ox-lab">
      <div className="jt-samples">
        <div role="group" aria-label="Oxygen scenario">
          {caseNames.map(key => (
            <button
              key={key}
              aria-pressed={key === name}
              disabled={busy}
              onClick={() => send({ type: "case", name: key })}
            >
              {oxygenCases[key].title}
            </button>
          ))}
        </div>
        <button className="pl-text" onClick={session.restart}>
          <RotateCcw />
          Restart case
        </button>
      </div>
      <div className="pl-grid ox-main">
        <section
          className="pl-card ox-station"
          aria-label="Dissolved oxygen instrument"
        >
          <OxygenBench
            key={name}
            day={day}
            progress={progress}
            value={reviewed.includes(day) ? value(day) : undefined}
            select={select}
          />
          <div className="ox-panel">
            <div
              className="ox-pick"
              role="group"
              aria-label="Archived readings"
            >
              {([0, 5] as const).map(d => (
                <button
                  key={d}
                  aria-pressed={day === d}
                  disabled={busy}
                  onClick={() => select(d)}
                >
                  <b>D{d}</b>
                  <span>
                    Day {d}
                    <small>
                      {reviewed.includes(d)
                        ? value(d) + " mg/L"
                        : d === 0
                          ? "Initial DO"
                          : "Final DO"}
                    </small>
                  </span>
                  {reviewed.includes(d) && <CheckCircle2 />}
                </button>
              ))}
            </div>
            <div className="ox-actions">
              <div className="ox-display" role="status">
                Day {day} DO
                <strong>
                  {busy ? "···" : reviewed.includes(day) ? value(day) : "—"}{" "}
                  <small>mg/L</small>
                </strong>
              </div>
              {complete ? (
                <button
                  className="pl-primary"
                  onClick={() => {
                    decision.current?.focus({ preventScroll: true });
                    decision.current?.scrollIntoView({ block: "center" });
                  }}
                >
                  Review result <ArrowRight />
                </button>
              ) : (
                <button
                  className="pl-primary"
                  disabled={busy}
                  onClick={() => session.review(nextDay)}
                >
                  <Play />
                  {busy ? "Replaying…" : "Review day " + nextDay}
                </button>
              )}
            </div>
            <p>{busy ? "Replaying a recorded meter reading." : detail}</p>
          </div>
        </section>
        <aside className="pl-card">
          <div className="jt-source">
            <span>
              <FileClock /> BOD₅ archive · {scenario.id}
            </span>
            <div>{scenario.title}</div>
            <p>{scenario.brief}</p>
          </div>
          <div className="ox-panel">
            <h2>
              <ListChecks /> Record checks
            </h2>
            <dl className="ox-log">
              <div>
                <dt>Dilution factor</dt>
                <dd>× {factor}</dd>
              </div>
              {correction && (
                <div>
                  <dt>Seed control drop × ratio</dt>
                  <dd>
                    {reading(correction.drop)} × {correction.ratio.toFixed(2)}
                  </dd>
                </div>
              )}
              <div>
                <dt>
                  DO drop<small>Minimum 2.0 mg/L</small>
                </dt>
                <dd>{complete ? reading(loss) + " mg/L" : "Pending"}</dd>
              </div>
              <div>
                <dt>
                  Final DO<small>Minimum 1.0 mg/L</small>
                </dt>
                <dd>{reviewed.includes(5) ? value(5) + " mg/L" : "Pending"}</dd>
              </div>
            </dl>
            <div
              className="ox-summary"
              role="status"
              data-flag={complete && bod === null}
            >
              <strong>
                {complete
                  ? bod === null
                    ? "Review needed"
                    : "Both checks passed"
                  : "Review both readings"}
              </strong>
              <p>
                {!complete
                  ? "Both minimums apply to the measured values."
                  : !enoughLeft
                    ? "Final DO falls below the minimum."
                    : !enoughLoss
                      ? "The measured drop is below the minimum."
                      : "Continue to the demand calculation."}
              </p>
            </div>
            <p>These case criteria assume all other quality checks passed.</p>
          </div>
        </aside>
      </div>
      <div className="ox-bottom">
        <section className="pl-card ox-panel" ref={decision} tabIndex={-1}>
          <h2>
            <ClipboardCheck /> BOD₅ decision
          </h2>
          <p>
            DO tells you how much dissolved oxygen was present. BOD₅ measures
            oxygen demand over the five-day interval.
          </p>
          <div className="ox-formula">
            <strong>DO drop = initial DO − final DO</strong>
            <span>
              BOD₅ = {correction ? "(DO drop − seed correction)" : "DO drop"} ×
              dilution factor
            </span>
            {correction && (
              <span>
                The seed correction is the control drop times the supplied
                ratio.
              </span>
            )}
            {complete && (
              <>
                <button
                  className="pl-text"
                  aria-expanded={showMath}
                  onClick={() => send({ type: "math" })}
                >
                  <Calculator />
                  {showMath ? "Hide calculation" : "Show calculation"}
                </button>
                {showMath && (
                  <div className="ox-steps">
                    <span>
                      {value(0)} − {value(5)} = {reading(loss)} mg/L
                    </span>
                    {correction && (
                      <span>
                        Seed correction = {reading(correction.drop)} ×{" "}
                        {correction.ratio.toFixed(2)} = {reading(seed)} mg/L
                      </span>
                    )}
                    {bod === null ? (
                      <strong>
                        Hold the result. A measured value fails the case
                        criteria.
                      </strong>
                    ) : (
                      <strong>
                        {correction
                          ? "(" + reading(loss) + " − " + reading(seed) + ")"
                          : reading(loss)}{" "}
                        × {factor} = {bod.toFixed(1)} mg/L
                      </strong>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
          <h3>How would you assess this record?</h3>
          {!complete && <p>Review both days to unlock your decision.</p>}
          <Decision
            question={scenario.finding}
            answer={choice}
            disabled={!complete}
            onAnswer={index => send({ type: "answer", index })}
          />
          <div className="ox-links">
            <Link href={related}>
              Explore settling <ArrowRight />
            </Link>
            <Link href={quiz} className="pl-primary">
              Practice quiz <ArrowRight />
            </Link>
          </div>
        </section>
        <Trends session={session} />
      </div>
      <p className="ox-foot">
        These simulated records are for interpretation practice. Refer to the
        approved method, quality plan and site procedures for reporting.
      </p>
    </div>
  );
}

import { useEffect, useReducer, useRef, useState } from "react";
import { Link } from "wouter";
import {
  ArrowRight,
  ChartLine,
  CheckCircle2,
  ClipboardCheck,
  FlaskConical,
  ListChecks,
  Play,
  RotateCcw,
  ScanLine,
} from "lucide-react";
import {
  initial,
  labels,
  marks,
  names,
  ntu,
  passes,
  status,
  trials,
  tubes,
  update,
  type Tube,
} from "@shared/turbidity";
import { calculateRpd, formatLabPercent } from "@/lib/labCalculation";
import MeterBench from "./MeterBench";
import "./Turbidity.css";

export function useTurbidity() {
  return useReducer(update, undefined, () => initial("spike", true));
}
const actionLabel = (t: Tube) =>
  t === "standard" ? "standard" : t === "sample" ? "sample A" : "duplicate B";
const times = ["08:00", "08:05", "08:10", "08:15", "08:20", "08:25"];
const series = ["Filter 1", "Filter 2", "Combined"];
const colors = ["#077d77", "#175fbd", "#955117"];
function Trends({ trends }: { trends: number[][] }) {
  const [spot, show] = useState(5);
  const high = Math.max(...trends.flat());
  const top = high > 50 ? 80 : high > 20 ? 50 : 20;
  const x = (i: number) => 65 + 95 * i,
    y = (v: number) => 194 - (v * 168) / top;
  return (
    <section className="pl-card tb-card tb-trends">
      <h2>
        <ChartLine />
        Online filter readings
      </h2>
      <p>
        Compare the individual filters with the combined outlet at the same
        time. All readings are in NTU.
      </p>
      <svg
        viewBox="0 0 578 240"
        role="img"
        aria-label="Turbidity trend. Select a time below for exact values."
      >
        {[0, 0.25, 0.5, 0.75, 1].map(v => (
          <g key={v}>
            <text x="51" y={y(v * top) + 5} textAnchor="end">
              {((v * top) / 100).toFixed(3).replace(/0$/, "")}
            </text>
            <line
              x1="65"
              x2="540"
              y1={y(v * top)}
              y2={y(v * top)}
              stroke="#d7e4ef"
            />
          </g>
        ))}
        <line
          x1={x(spot)}
          x2={x(spot)}
          y1="20"
          y2="198"
          stroke="#84a1bd"
          strokeDasharray="4 4"
        />
        {trends.map((row, i) => (
          <g key={i}>
            <polyline
              points={row.map((v, n) => x(n) + "," + y(v)).join(" ")}
              fill="none"
              stroke={colors[i]}
              strokeWidth="3.5"
              strokeDasharray={["", "9 4", "2 5"][i]}
              strokeLinecap="round"
            />
            {row.map((v, n) => (
              <circle
                key={n}
                cx={x(n)}
                cy={y(v)}
                r={spot === n ? 6 : 3.8}
                stroke={colors[i]}
                fill={spot === n ? colors[i] : "#fff"}
                strokeWidth="2.5"
              />
            ))}
          </g>
        ))}
        {times.map((time, i) => (
          <g key={time}>
            <text x={x(i)} y="223" textAnchor="middle">
              {time}
            </text>
            <rect
              x={x(i) - 37}
              y="10"
              width="74"
              height="220"
              fill="transparent"
              style={{ cursor: "pointer" }}
              onClick={() => show(i)}
            />
          </g>
        ))}
      </svg>
      <input
        aria-label="Trend time"
        aria-valuetext={times[spot]}
        type="range"
        min="0"
        max="5"
        step="1"
        value={spot}
        onChange={e => show(+e.target.value)}
      />
      <div className="tb-values" aria-live="polite">
        {series.map((name, i) => (
          <div key={name} style={{ color: colors[i] }}>
            <span>{name}</span>
            <strong>{ntu(trends[i][spot])}</strong>
          </div>
        ))}
      </div>
      <p>At {times[spot]} · Drag the time marker to review the shift.</p>
    </section>
  );
}
export default function TurbidityLab({
  session,
  quiz,
  filterLink,
}: {
  session: ReturnType<typeof useTurbidity>;
  quiz: string;
  filterLink: string;
}) {
  const [s, send] = session;
  const {
    trial,
    defect,
    std,
    a,
    b,
    ready,
    canPrepare,
    allowed,
    complete,
    failed,
  } = status(s);
  const [progress, animate] = useState(0);
  const busy = progress > 0;
  const panel = useRef<HTMLElement>(null);
  const chosen = s.selected;
  const entry = s.entries.find(
    row => row.tube === chosen && (!row.issue || !s.prepared)
  );
  const rpd =
    a && b
      ? calculateRpd({ sample: ntu(a.value), duplicate: ntu(b.value) })
      : null;
  const next: Tube = !std ? "standard" : !a ? "sample" : "duplicate";
  const prep = canPrepare && chosen === "sample";
  const result = s.choice === trial.correct;
  function start() {
    if (!allowed || busy) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
      send({ type: "read" });
    else animate(0.001);
  }
  useEffect(() => {
    if (!busy) return;
    let frame = 0;
    const origin = performance.now();
    const tick = (t: number) => {
      const pct = (t - origin) / 2000;
      if (pct >= 1) {
        send({ type: "read" });
        animate(0);
      } else {
        animate(Math.max(0.001, pct));
        frame = requestAnimationFrame(tick);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [busy, send]);
  function select(tube: Tube) {
    if (!busy) send({ type: "choose", tube });
  }
  const detail = failed
    ? "The meter check is outside the exercise range. Hold both samples."
    : complete
      ? "All checks are recorded. Review the results and make a decision."
      : !std
        ? "Verify the meter with the 1.00 NTU check standard first."
        : prep
          ? defect?.issue === "print"
            ? "There is a fingerprint across the optical face. Clean the outside as directed and recheck."
            : "Bubbles cling to the wall. Compare a fresh portion without visible bubbles."
          : !a
            ? "Check sample A from Filter 2. Record the result even if it looks unusual."
            : "Read the independent field duplicate from the same point and time.";
  return (
    <div className="tb-lab">
      <div className="jt-samples">
        <div role="group" aria-label="Turbidity scenario">
          {names.map(id => (
            <button
              key={id}
              aria-pressed={s.trial === id}
              disabled={busy}
              onClick={() => send({ type: "start", trial: id })}
            >
              {trials[id].title}
            </button>
          ))}
        </div>
        <button
          className="pl-text"
          onClick={() => {
            animate(0);
            send({ type: "start", trial: s.trial });
          }}
        >
          <RotateCcw />
          Restart case
        </button>
      </div>
      <div className="pl-grid tb-main">
        <section
          className="pl-card tb-station"
          aria-label="Turbidity instrument"
        >
          <MeterBench
            key={s.trial}
            selected={chosen}
            value={entry?.value}
            progress={progress}
            issue={defect?.issue}
            onPick={select}
          />
          <div className="tb-pad">
            <div className="tb-picker" role="group" aria-label="Select a vial">
              {tubes.map((tube, i) => {
                const row = s.entries.find(r => r.tube === tube && !r.issue);
                return (
                  <button
                    key={tube}
                    aria-pressed={tube === chosen}
                    disabled={busy}
                    aria-label={labels[tube]}
                    onClick={() => select(tube)}
                  >
                    <b>{marks[tube]}</b>
                    <span>
                      {["Standard", "Sample", "Duplicate"][i]}
                      <small>
                        {row
                          ? ntu(row.value) + " NTU"
                          : tube === "standard"
                            ? "1.00 NTU target"
                            : "Filter 2"}
                      </small>
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="tb-action">
              <div className="tb-display" role="status">
                <span>{labels[chosen]}</span>
                <strong>
                  {busy ? "···" : entry ? ntu(entry.value) : "—"}{" "}
                  <small>NTU</small>
                </strong>
              </div>
              {complete ? (
                <button
                  className="pl-primary"
                  onClick={() => {
                    panel.current?.focus({ preventScroll: true });
                    panel.current?.scrollIntoView({ block: "center" });
                  }}
                >
                  Make a decision <ArrowRight />
                </button>
              ) : prep ? (
                <button
                  className="pl-primary"
                  onClick={() => send({ type: "prepare" })}
                >
                  <ScanLine />
                  {defect?.issue === "print"
                    ? "Clean vial"
                    : "Use fresh portion"}
                </button>
              ) : allowed ? (
                <button className="pl-primary" onClick={start} disabled={busy}>
                  <Play />
                  {busy
                    ? "Reading…"
                    : chosen === "standard"
                      ? "Verify meter"
                      : s.prepared && chosen === "sample"
                        ? "Read again"
                        : "Read " + actionLabel(chosen)}
                </button>
              ) : (
                <button className="pl-primary" onClick={() => select(next)}>
                  Select {actionLabel(next)} <ArrowRight />
                </button>
              )}
            </div>
            <p className="tb-help">
              {busy ? "The covered cell is being measured." : detail}
            </p>
          </div>
        </section>
        <aside className="pl-card">
          <div className="jt-source">
            <span>
              <FlaskConical />
              Turbidity · 08:25
            </span>
            <div>{trial.title}</div>
            <p>{trial.brief}</p>
          </div>
          <div className="tb-card">
            <h2>
              <ListChecks />
              Reading log
            </h2>
            <p>Filter 2 outlet · Field duplicates A and B</p>
            <ol className="tb-log" aria-live="polite">
              {s.entries.map((r, i) => (
                <li key={i}>
                  <span>
                    {r.issue
                      ? "Sample A"
                      : r.tube === "sample" && s.prepared
                        ? "A · Repeat"
                        : labels[r.tube]}
                    <small>
                      {r.issue
                        ? r.issue === "air"
                          ? "Visible bubbles"
                          : "Marked glass"
                        : r.tube === "standard"
                          ? passes(r.value)
                            ? "Within range"
                            : "Check failed"
                          : "Recorded"}
                    </small>
                  </span>
                  <b>{ntu(r.value)} NTU</b>
                </li>
              ))}
              {!complete && (
                <li className="tb-pending">
                  <span>{canPrepare ? "Inspect sample A" : labels[next]}</span>
                  <small>Pending</small>
                </li>
              )}
            </ol>
            <div className="tb-qc" data-flag={failed || !!(rpd && !rpd.passes)}>
              <strong>
                {failed
                  ? "Hold samples"
                  : ready
                    ? "Meter verified"
                    : "Verify before use"}
              </strong>
              <p>Check range 0.95–1.05 NTU</p>
              <strong>
                {rpd
                  ? formatLabPercent(rpd) +
                    "% RPD · " +
                    (rpd.passes ? "Within range" : "Review pair")
                  : "Duplicate check"}
              </strong>
              <p>Relative percent difference ≤ 20%</p>
            </div>
            <p>These limits apply only to this exercise.</p>
          </div>
        </aside>
      </div>
      <div className="tb-bottom">
        <Trends trends={trial.trends} key={s.trial} />
        <section
          className="pl-card tb-card tb-decision"
          ref={panel}
          tabIndex={-1}
        >
          <h2>
            <ClipboardCheck />
            Operator decision
          </h2>
          {rpd && a && b && (
            <p className="tb-math">
              RPD = |{ntu(a.value)} − {ntu(b.value)}| ÷{" "}
              {((a.value + b.value) / 200).toFixed(3)} × 100 ={" "}
              <b>{formatLabPercent(rpd)}%</b>
            </p>
          )}
          <h3>What would you record or investigate?</h3>
          {!complete && (
            <p>
              Finish the meter check and any sample readings to unlock the
              decision.
            </p>
          )}
          {trial.choices.map((text, i) => (
            <button
              className="tb-choice"
              key={i}
              aria-pressed={s.choice === i}
              disabled={!complete}
              onClick={() => send({ type: "answer", index: i })}
            >
              <b>{"ABC"[i]}</b>
              {text}
            </button>
          ))}
          {s.choice !== null && (
            <div role="status" className="tb-note" data-flag={!result}>
              {result && <CheckCircle2 />}
              <span>
                <strong>{result ? "Correct. " : "Try again. "}</strong>
                {result ? trial.why : trial.hint}
              </span>
            </div>
          )}
          <div className="tb-links">
            <Link href={filterLink}>
              Inspect the filter <ArrowRight />
            </Link>
            <Link href={quiz} className="pl-primary">
              Practice quiz <ArrowRight />
            </Link>
          </div>
        </section>
      </div>
      <p className="tb-foot">
        Simulated training records. Follow your approved method, instrument
        manual and site procedures for actual sampling and reporting.
      </p>
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import {
  ArrowRight,
  Bookmark,
  ChartLine,
  ClipboardCheck,
  FlaskConical,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Timer,
  Waves,
} from "lucide-react";
import { cases, minutes, reading, svi, type CaseId } from "@shared/settling";
import type { Sample } from "./vessels";
import SettlingBench from "./SettlingBench";
import "./Settling.css";

const standard: Sample = { id: "normal", mlss: 3000 };
const initial: Sample = { id: "bulking", mlss: 3000 };
const presets: CaseId[] = ["normal", "bulking", "pin", "rising"];
const marks = [0, 5, 15, 30, 45, 60];
function at(sample: Sample, minute: number) {
  return reading(sample.id, sample.mlss, minute);
}
function index(sample: Sample) {
  return svi(at(sample, 30).volume, sample.mlss);
}
function shown(value: number) {
  return value.toLocaleString("en-CA", { maximumFractionDigits: 1 });
}
function clock(minute: number) {
  const t = Math.floor(minute * 60);
  return (
    String(Math.floor(t / 60)).padStart(2, "0") +
    ":" +
    String(t % 60).padStart(2, "0")
  );
}

// Keep both cylinders and the operator's work while the shared quiz is open.
// The transient comparison contains no learner identity and writes no records.
export function useSettling(active: boolean) {
  const [reference, setReference] = useState(standard);
  const [sample, setSample] = useState(initial);
  const [minute, setMinute] = useState(30);
  const [stop, run] = useState<30 | 60 | null>(null);
  const [speed, setSpeed] = useState(2);
  const [answer, choose] = useState<number | null>(null);
  const [hidden, hide] = useState(false);
  const [attempt, write] = useState("");
  const [checked, check] = useState(false);
  const playing = stop !== null && minute < stop && active;
  useEffect(() => {
    if (!playing) {
      run(null);
      return;
    }
    const onHide = () => {
      if (document.hidden) run(null);
    };
    document.addEventListener("visibilitychange", onHide);
    onHide();
    let last = performance.now(),
      frame = 0;
    const tick = (now: number) => {
      const delta = (now - last) / 1000;
      if (delta >= 1 / 24) {
        last = now;
        setMinute(value =>
          Math.min(stop!, value + Math.min(delta, 0.35) * speed)
        );
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [playing, stop, speed]);
  function seek(time: number) {
    run(null);
    setMinute(time);
  }
  function select(next: Sample, time = minute) {
    seek(time);
    setSample(next);
    choose(null);
    write("");
    check(false);
  }
  function reset() {
    select(initial, 30);
    setReference(standard);
    setSpeed(2);
    hide(false);
  }
  function toggle() {
    if (playing) run(null);
    else {
      if (minute > 30 && minute < 60) return run(60);
      if (minute >= 30) setMinute(0);
      run(30);
    }
  }
  function extend() {
    if (minute < 30 || minute === 60) setMinute(30);
    run(60);
  }
  return {
    hidden,
    hide,
    reference,
    setReference,
    sample,
    select,
    minute,
    playing,
    speed,
    setSpeed,
    seek,
    reset,
    toggle,
    extend,
    answer,
    choose,
    attempt,
    write,
    checked,
    check,
  };
}

function Chart({
  samples,
  minute,
  seek,
}: {
  samples: [Sample, Sample];
  minute: number;
  seek: (v: number) => void;
}) {
  const x = (v: number) => 56 + v * 9,
    y = (volume: number) => 22 + (1000 - volume) * 0.176;
  const pos = (s: Sample, t: number) => x(t) + "," + y(at(s, t).volume);
  const follow = minute > 30;
  return (
    <section className="pl-card sl-chart">
      <div className="sl-line">
        <h2>
          <ChartLine />
          Settling curves
        </h2>
        <span className="sl-key">
          <b>A</b> <b>B</b>
        </span>
      </div>
      <p>Bottom interface in mL/L. A steeper drop means faster settling.</p>
      <svg
        viewBox="0 0 616 232"
        className="sl-plot"
        role="img"
        aria-label="Comparison of bottom blanket levels over 60 minutes. Detailed readings follow."
      >
        <rect x={x(30)} y={y(1000)} width="270" height="176" fill="#edf5ff" />
        {[0, 250, 500, 750, 1000].map(v => (
          <g key={v}>
            <line x1="56" x2="596" y1={y(v)} y2={y(v)} stroke="#d7e5f5" />
            <text x="46" y={y(v) + 5} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        {[0, 10, 20, 30, 40, 50, 60].map(t => (
          <g key={t}>
            <text x={x(t)} y="222" textAnchor="middle">
              {t}
            </text>
            <line
              x1={x(t)}
              x2={x(t)}
              y1="22"
              y2="198"
              stroke={t === 30 ? "#35679d" : "#e3ecf8"}
              strokeDasharray="4 4"
            />
          </g>
        ))}
        <text x="335" y="40">
          Follow-up
        </text>
        {samples.map((s, i) => (
          <g
            key={i}
            color={i ? "#155dcb" : "#00847c"}
            fill="none"
            stroke="currentColor"
          >
            <polyline
              opacity=".23"
              points={minutes.map(t => pos(s, t)).join(" ")}
              strokeWidth="3"
              strokeDasharray={i ? "5 4" : undefined}
            />
            <polyline
              points={[...minutes.filter(t => t < minute), minute]
                .map(t => pos(s, t))
                .join(" ")}
              strokeWidth={i ? 3 : 4}
              strokeDasharray={i ? "7 4" : undefined}
            />
            {minutes
              .filter(t => t <= minute)
              .map(t => (
                <circle
                  key={t}
                  cx={x(t)}
                  cy={y(at(s, t).volume)}
                  r={i ? 3 : 4}
                  fill="white"
                  strokeWidth="2"
                />
              ))}
          </g>
        ))}
        <line
          x1={x(minute)}
          x2={x(minute)}
          y1="18"
          y2="198"
          stroke="#132e53"
          strokeWidth="1.6"
        />
        {samples.map((s, i) => (
          <circle
            key={i}
            cx={x(minute)}
            cy={y(at(s, minute).volume)}
            r={i ? 5 : 8}
            fill={i ? "#155dcb" : "#00847c"}
            stroke="white"
            strokeWidth="1.5"
          />
        ))}
      </svg>
      <div className="sl-caption">
        Elapsed minutes ·{" "}
        {follow
          ? "The 30-minute reading stays fixed."
          : "The pale lines show the rest of the trial."}
      </div>
      <details>
        <summary>Reading log · jump to a time</summary>
        <table>
          <thead>
            <tr>
              <th>Time</th>
              <th>A · bottom</th>
              <th>B · bottom</th>
              <th>B · float</th>
            </tr>
          </thead>
          <tbody>
            {minutes.map(t => (
              <tr key={t}>
                <th>
                  <button onClick={() => seek(t)}>{t} min</button>
                </th>
                <td>{at(samples[0], t).volume}</td>
                <td>{at(samples[1], t).volume}</td>
                <td>{at(samples[1], t).float}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <small>Volumes in mL/L. Float is the separate surface layer.</small>
      </details>
    </section>
  );
}

export default function SettlingLab({
  session,
  clarifier,
  quiz,
}: {
  session: ReturnType<typeof useSettling>;
  clarifier: string;
  quiz: string;
}) {
  const {
    hidden,
    hide,
    sample,
    reference,
    setReference,
    select,
    minute,
    seek,
    playing,
    toggle,
    extend,
    speed,
    setSpeed,
    answer,
    choose,
    attempt,
    write,
    check,
    checked,
  } = session;
  const samples: [Sample, Sample] = [reference, sample];
  const card = cases[sample.id],
    done = minute >= 30,
    later = minute > 30;
  const volume = at(sample, 30).volume,
    value = index(sample);
  const correct =
    /^\d+(?:\.\d+)?$/.test(attempt.trim()) &&
    (Number(attempt) === Math.round(value) ||
      Math.abs(Number(attempt) - value) < 0.051);
  const test = useRef<HTMLDivElement>(null);
  const controls = useRef<HTMLElement>(null);
  const again = () => {
    if (test.current && test.current.getBoundingClientRect().top < 0)
      test.current.scrollIntoView({ block: "start" });
  };
  useEffect(() => {
    if (!playing || !test.current || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) toggle();
    });
    observer.observe(test.current);
    return () => observer.disconnect();
  }, [playing]);
  const isStandard = reference.id === "normal" && reference.mlss === 3000;
  const equal = volume === at(reference, 30).volume;
  function match() {
    hide(true);
    setReference(standard);
    select({ id: "bulking", mlss: 1500 }, 30);
    again();
  }
  return (
    <div className="sl-lab">
      <div className="jt-samples">
        <div role="group" aria-label="Sample B settling pattern">
          {presets.map(id => (
            <button
              key={id}
              aria-pressed={sample.id === id}
              onClick={() =>
                select({ id, mlss: cases[id].mlss }, id === "rising" ? 60 : 30)
              }
            >
              {cases[id].name}
            </button>
          ))}
        </div>
        <button
          className="pl-text jt-jump"
          onClick={() => controls.current?.scrollIntoView({ block: "start" })}
        >
          <SlidersHorizontal />
          Adjust sample
        </button>
        <button className="pl-text" onClick={session.reset}>
          <RotateCcw />
          Reset lab
        </button>
      </div>
      <div className="pl-grid sl-main">
        <section
          ref={test}
          className="pl-card sl-work"
          aria-label="Activated sludge settling test"
        >
          <SettlingBench samples={samples} minute={minute} />
          <div className="sl-transport">
            <div className="sl-line">
              <button className="pl-primary" onClick={toggle}>
                {playing ? <Pause /> : <Play />}
                {playing
                  ? "Pause"
                  : minute === 30 || minute === 60
                    ? "Replay test"
                    : minute
                      ? "Resume"
                      : "Run test"}
              </button>
              <output className="sl-time" aria-live="off">
                <Timer />
                {clock(minute)}
              </output>
              <label className="sl-speed">
                <select
                  aria-label="Playback speed"
                  value={speed}
                  onChange={e => setSpeed(Number(e.target.value))}
                >
                  {[1, 2, 5].map(n => (
                    <option value={n} key={n}>
                      {n} min/sec
                    </option>
                  ))}
                </select>
              </label>
              <button className="pl-text sl-late" onClick={extend}>
                Watch 30–60 min <ArrowRight />
              </button>
            </div>
            <input
              aria-label="Elapsed minutes"
              aria-valuetext={clock(minute) + " elapsed"}
              type="range"
              min={0}
              max={60}
              step={0.5}
              value={minute}
              onChange={e => seek(Number(e.target.value))}
            />
            <div className="sl-marks">
              {marks.map(t => (
                <button
                  key={t}
                  aria-pressed={minute === t}
                  onClick={() => seek(t)}
                >
                  {t} min
                </button>
              ))}
            </div>
            <div className="sl-pair">
              {samples.map((s, i) => {
                const data = at(s, minute);
                return (
                  <div key={i}>
                    <div>
                      <b>{i ? "B" : "A"}</b>
                      <strong>{cases[s.id].name}</strong>
                    </div>
                    <div className="sl-num">
                      {data.volume} <small>mL/L</small>
                    </div>
                    <span>
                      {data.clarity}
                      {data.float > 0
                        ? " · " + data.float + " mL/L afloat"
                        : ""}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
        <aside className="pl-card sl-panel" ref={controls}>
          <div className="jt-source">
            <span>
              <FlaskConical /> Activated sludge · Sample B
            </span>
            <div>{card.name}</div>
            <p>{card.brief}</p>
          </div>
          <div className="sl-pad">
            <h2>
              <SlidersHorizontal />
              Test conditions
            </h2>
            <label className="sl-condition">
              <span className="sl-line">
                Sample B · MLSS <strong>{shown(sample.mlss)} mg/L</strong>
              </span>
              <input
                type="range"
                aria-label="Sample B MLSS"
                min={1500}
                max={4500}
                step={100}
                value={sample.mlss}
                onChange={e =>
                  select({ ...sample, mlss: Number(e.target.value) })
                }
              />
            </label>
            <p>
              Mixed liquor suspended solids. Each setting represents a different
              simulated sample.
            </p>
            <div className="sl-ref">
              <div className="sl-line">
                <strong>A · {cases[reference.id].name}</strong>
                <span>{shown(reference.mlss)} mg/L</span>
              </div>
              <button
                className="pl-text"
                onClick={() => {
                  seek(minute);
                  setReference(sample);
                }}
              >
                <Bookmark />
                Use B as reference
              </button>
              {!isStandard && (
                <button
                  className="pl-text"
                  onClick={() => setReference(standard)}
                >
                  Restore A
                </button>
              )}
            </div>
            <div className="sl-line">
              <h2>
                <Waves />
                Sludge volume index
              </h2>
              <button className="pl-text sl-hide" onClick={() => hide(!hidden)}>
                {hidden ? "Show answers" : "Hide answers"}
              </button>
            </div>
            <p>
              {done
                ? "Calculate SVI from the settled volume at minute 30 and the solids concentration."
                : "Run to minute 30 to compare the volume occupied by each gram of solids."}
            </p>
            <div className="sl-indices">
              {samples.map((s, i) => (
                <div key={i}>
                  <span>
                    {i ? "B" : "A"} · SV₃₀ {done ? at(s, 30).volume : "–"} mL/L
                  </span>
                  <strong>
                    {done ? (hidden ? "?" : shown(index(s))) : "–"}{" "}
                    <small>mL/g</small>
                  </strong>
                </div>
              ))}
            </div>
            {later && (
              <p role="note">
                Current volumes can change after 30 minutes. SVI uses the
                original reading.
              </p>
            )}
            <button className="pl-text sl-match" onClick={match}>
              Try equal settled volumes <ArrowRight />
            </button>
            <button className="pl-text jt-jump" onClick={again}>
              View cylinders ↑
            </button>
          </div>
        </aside>
      </div>
      <div className="sl-notes">
        <Chart samples={samples} minute={minute} seek={seek} />
        <section className="pl-card sl-solve">
          <h2>
            <FlaskConical />
            Work out the SVI
          </h2>
          <p>
            Both cylinders contain one liter of undiluted sample. Convert MLSS
            from mg/L to g/L before dividing. Round to the nearest whole number.
          </p>
          {done ? (
            <>
              <div className="sl-equation">
                <span>Sample B</span>
                <strong>
                  {volume} mL/L ÷ {shown(sample.mlss / 1000)} g/L
                </strong>
              </div>
              <label htmlFor="sl-result">Your answer in mL/g</label>
              <div className="sl-enter">
                <input
                  id="sl-result"
                  inputMode="decimal"
                  autoComplete="off"
                  maxLength={10}
                  value={attempt}
                  onChange={e => {
                    write(e.target.value);
                    check(false);
                  }}
                  onKeyDown={e => {
                    if (e.key === "Enter") check(true);
                  }}
                />
                <button className="pl-primary" onClick={() => check(true)}>
                  Check
                </button>
              </div>
              {checked && (
                <div className="sl-feedback" role="status" data-pass={correct}>
                  {correct
                    ? "Correct. The index is " + shown(value) + " mL/g."
                    : "Try again. Divide the 30-minute volume by " +
                      shown(sample.mlss / 1000) +
                      " g/L. Round to the nearest whole number."}
                </div>
              )}
              <p>
                {equal && reference.mlss !== sample.mlss
                  ? "The settled volumes match. The sample with less solids mass occupies more volume per gram."
                  : card.interpretation}
              </p>
            </>
          ) : (
            <button className="pl-text" onClick={() => seek(30)}>
              Show the 30-minute reading <ArrowRight />
            </button>
          )}
        </section>
      </div>
      <section className="pl-card sl-case">
        <div>
          <h2>
            <ClipboardCheck />
            Operator decision
          </h2>
          <h3>{card.question}</h3>
          <div className="sl-options">
            {card.options.map((option, i) => (
              <button
                key={i}
                aria-pressed={answer === i}
                onClick={() => choose(i)}
              >
                <b>{"ABC"[i]}</b>
                {option}
              </button>
            ))}
          </div>
          {answer !== null && (
            <div
              className="sl-feedback"
              role="status"
              data-pass={answer === card.correct}
            >
              <strong>
                {answer === card.correct ? "Correct. " : "Take another look. "}
              </strong>
              {answer === card.correct ? card.why : card.evidence}
            </div>
          )}
        </div>
        <div className="sl-bridge">
          <h3>At the secondary clarifier</h3>
          <p>{card.next}</p>
          <Link href={clarifier}>
            Inspect the clarifier <ArrowRight />
          </Link>
          <Link className="pl-primary" href={quiz}>
            Practice quiz <ArrowRight />
          </Link>
        </div>
      </section>
      <p className="sl-foot">
        These simulated observations illustrate settling patterns. A cylinder
        alone cannot diagnose a plant fault or establish operating settings.
      </p>
    </div>
  );
}

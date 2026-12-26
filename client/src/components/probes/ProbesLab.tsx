import { Fragment, useEffect, useReducer, useState, useRef } from "react";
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
  Wrench,
} from "lucide-react";
import {
  cases,
  caseIds,
  start,
  step,
  update,
  status,
  temperatureFactor,
  atReference,
  percentSlope,
  validSlope,
  type CaseId,
} from "@shared/probes";
import ProbeBench from "./ProbeBench";
import "./Probes.css";

// Keep the operator's record when switching activities or taking the quiz.
// Only the visible component runs the brief animation for a reading.
export function useProbes(_active: boolean) {
  return useReducer(update, undefined, () => start());
}
function MeterResponse({
  id,
  complete,
  setting,
  adjust,
}: {
  id: CaseId;
  complete: boolean;
  setting: number;
  adjust: (value: number) => void;
}) {
  const ph = cases[id].channel === "pH";
  const sample = cases[id];
  const reference =
    complete && !ph ? atReference(sample.sample, sample.temp) : 500;
  const end = ph
    ? percentSlope(setting)
    : reference * temperatureFactor(setting);
  const x = ph ? 407 : 62 + (345 * (setting - 5)) / 40;
  const y = ph ? 36 + setting * 0.72 : 110 - (end / reference - 1) * 166;
  return (
    <section className="pl-card pb-box">
      <h2>
        <ChartLine />
        {ph ? "Electrode response" : "Temperature compensation"}
      </h2>
      <p>
        {ph
          ? "Use the slider to explore the change in millivolts between pH 7.00 and 10.00 at 25 °C. The dashed line shows the ideal response."
          : "Explore the same water at different temperatures. This exercise assumes a linear 2% change per °C relative to 25 °C."}
      </p>
      <svg
        viewBox="0 0 460 214"
        className="pb-chart"
        role="img"
        aria-label={
          ph
            ? "Potential falls with increasing pH"
            : "Measured conductivity increases with temperature"
        }
      >
        <g stroke="#d9e5f0" fill="none">
          {[36, 73, 110, 147, 184].map((v) => (
            <path key={v} d={"M62 " + v + " H407"} />
          ))}
        </g>
        <path d="M62 26V184H407" fill="none" stroke="#829dbc" />
        {ph ? (
          <>
            <path
              d="M62 36 L407 163.79"
              stroke="#6f7c8d"
              strokeDasharray="6 5"
              strokeWidth="2.5"
              fill="none"
            />
            <path
              d={"M62 36 L407 " + y}
              stroke="#175ebe"
              strokeWidth="3"
              fill="none"
            />
            <circle cx="62" cy="36" fill="#175ebe" r="5" />
            <text x="62" y="18">
              mV from first buffer
            </text>
            <text x="51" y="42" textAnchor="end">
              0
            </text>
            <text x="51" y="170" textAnchor="end">
              −177
            </text>
            <text x="62" y="207" textAnchor="middle">
              pH 7
            </text>
            <text x="407" y="207" textAnchor="middle">
              pH 10
            </text>
          </>
        ) : (
          <>
            <path
              d="M62 110 H407"
              stroke="#697d99"
              strokeDasharray="6 4"
              strokeWidth="2.5"
              fill="none"
            />
            <path
              d="M62 176.4 L407 43.6"
              stroke="#175ebe"
              strokeWidth="3"
              fill="none"
            />
            <path
              d={"M" + x + " " + y + " V184"}
              stroke="#078575"
              strokeWidth="1.5"
              strokeDasharray="3 3"
              fill="none"
            />
            <text x="62" y="18">
              µS/cm
            </text>
            <text x="51" y="49" textAnchor="end">
              {Math.round(reference * 1.4)}
            </text>
            <text x="51" y="116" textAnchor="end">
              {Math.round(reference)}
            </text>
            <text x="51" y="182" textAnchor="end">
              {Math.round(reference * 0.6)}
            </text>
            {[5, 15, 25, 35, 45].map((v, i) => (
              <text key={v} x={62 + i * 86.25} y="207" textAnchor="middle">
                {v} °C
              </text>
            ))}
          </>
        )}
        <circle
          cx={x}
          cy={y}
          r="7"
          fill="#038574"
          stroke="#fff"
          strokeWidth="2"
        />
      </svg>
      <label className="pb-slider">
        {ph ? "Signal drop" : "Sample temperature"}{" "}
        <strong>
          {setting} {ph ? "mV" : "°C"}
        </strong>
        <input
          type="range"
          min={ph ? 120 : 5}
          max={ph ? 195 : 45}
          value={setting}
          aria-label={
            ph
              ? "Signal drop in millivolts"
              : "Sample temperature in degrees Celsius"
          }
          onChange={(e) => adjust(Number(e.target.value))}
        />
      </label>
      <div
        className="pb-qc"
        data-failed={ph && !validSlope(end)}
        aria-live="polite"
      >
        <strong>
          {ph
            ? (setting / 3).toFixed(2) +
              " mV/pH · " +
              end.toFixed(1) +
              "% of ideal"
            : Number(end.toFixed(1)) + " µS/cm at " + setting + " °C"}
        </strong>
        <p>
          {ph
            ? (validSlope(end) ? "Within" : "Outside") +
              " the exercise range of 95–105%."
            : Number(end.toFixed(1)) +
              " ÷ " +
              temperatureFactor(setting).toFixed(2) +
              " = " +
              reference.toFixed(0) +
              " µS/cm at 25 °C"}
        </p>
      </div>
      <p>
        {ph
          ? "Divide the signal drop by 3 pH units, then compare to 59.16 mV/pH. This slider leaves the meter calibration unchanged."
          : complete
            ? "The example uses your recorded sample. Changing temperature here leaves the field record unchanged."
            : "This example uses 500 µS/cm at 25 °C. Your own sample will appear after the run."}
      </p>
    </section>
  );
}
export default function ProbesLab({
  session,
  quiz,
  related,
}: {
  session: ReturnType<typeof useProbes>;
  quiz: string;
  related: string;
}) {
  const [s, send] = session;
  const {
    trial,
    chartSetting,
    ph,
    rack,
    expected,
    complete,
    failure,
    selectable,
    canRead,
    last,
  } = status(s);
  const [progress, animate] = useState(0);
  const panel = useRef<HTMLElement>(null);
  const busy = progress > 0;
  const current = step(s.id, s.picked);
  const next = expected && step(s.id, expected);
  const servicePending = s.serviced && s.stage === 0;
  const previous = servicePending ? undefined : last;
  const value = previous?.reading ?? "—";
  const temp = complete ? trial.temp : 25;
  const ref = atReference(trial.sample, trial.temp).toFixed(0);
  const result = s.answer === trial.correct;
  const advice = failure
    ? ph
      ? "The slope is outside the exercise range. The simulated service report calls for a replacement electrode and a full recalibration."
      : "The independent standard failed. A service check found a fouled cell. Use a serviced cell, recalibrate and verify again."
    : complete
      ? ph
        ? "Record the temperature with the sample pH. Temperature compensation corrects electrode response. The sample pH itself can still vary."
        : "Keep the raw reading and temperature with the reference value. Confirm the units before comparing with the online record."
      : canRead
        ? current.tip
        : "You selected " +
          current.name.toLowerCase() +
          ". Return to " +
          next?.name.toLowerCase() +
          " first. " +
          next?.tip;
  useEffect(() => {
    if (!busy) return;
    const begin = performance.now();
    let frame = 0;
    function tick(time: number) {
      const n = (time - begin) / 1650;
      if (n >= 1) {
        send({ type: "read" });
        animate(0);
        return;
      }
      animate(Math.max(n, 0.001));
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [busy, send]);
  function act() {
    if (busy) return;
    if (complete) {
      panel.current?.focus({ preventScroll: true });
      panel.current?.scrollIntoView({ block: "center" });
      return;
    }
    if (failure) {
      send({ type: "service" });
      return;
    }
    if (expected && !canRead) {
      send({ type: "pick", vessel: expected });
      return;
    }
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
      send({ type: "read" });
    else animate(0.001);
  }
  return (
    <div className="pb-lab">
      <div className="jt-samples">
        <div role="group" aria-label="Probe scenario">
          {caseIds.map((id) => (
            <button
              key={id}
              aria-pressed={id === s.id}
              disabled={busy}
              onClick={() => send({ type: "restart", id })}
            >
              {cases[id].title}
            </button>
          ))}
        </div>
        <button
          className="pl-text"
          onClick={() => {
            animate(0);
            send({ type: "restart", id: s.id });
          }}
        >
          <RotateCcw />
          Restart case
        </button>
      </div>
      <div className="pl-grid pb-main">
        <section className="pl-card pb-station" aria-label="Bench meter">
          <ProbeBench
            key={s.id}
            id={s.id}
            value={previous ? value : "25.0 °C"}
            picked={s.picked}
            sub={
              previous
                ? (failure ? "CHECK FAILED" : previous.name) +
                  "   /   " +
                  temp +
                  " °C"
                : "READY   /   " + (ph ? "BUFFER 7.00" : "1413 µS/cm")
            }
            progress={progress}
            failed={failure}
            onPick={(vessel) => send({ type: "pick", vessel })}
          />
          <div className="pb-box">
            <div
              className="pb-vessels"
              role="group"
              aria-label="Select a solution"
              style={{
                gridTemplateColumns:
                  "repeat(" + rack.length + ",minmax(0,1fr))",
              }}
            >
              {rack.map((v, i) => {
                const m = step(s.id, v);
                return (
                  <button
                    key={v}
                    disabled={busy || !selectable}
                    aria-pressed={s.picked === v}
                    onClick={() => send({ type: "pick", vessel: v })}
                  >
                    <span style={{ background: m.color }}>{m.mark}</span>
                    {m.name}
                    {s.stage > i && <CheckCircle2 aria-label="Recorded" />}
                  </button>
                );
              })}
            </div>
            <div className="pb-act">
              <div className="pb-result" role="status">
                <span>
                  {busy
                    ? "Measuring"
                    : previous
                      ? previous.name + " · " + temp + " °C"
                      : "Ready · 25 °C"}
                </span>
                {(busy || previous) && <strong>{busy ? "···" : value}</strong>}
                {!ph && complete && <span>{ref} µS/cm at 25 °C</span>}
              </div>
              <button className="pl-primary" disabled={busy} onClick={act}>
                {failure ? <Wrench /> : canRead ? <Play /> : null}
                {busy
                  ? "Stabilizing…"
                  : complete
                    ? "Make a decision"
                    : failure
                      ? ph
                        ? "Replace electrode"
                        : "Use serviced cell"
                      : canRead
                        ? current.action
                        : "Select " + next?.name.toLowerCase()}
                {!canRead && !failure && <ArrowRight />}
              </button>
            </div>
            <p aria-live="polite">
              {busy ? "Wait for the simulated reading to stabilize." : advice}
            </p>
          </div>
        </section>
        <aside className="pl-card">
          <div className="jt-source">
            <span>
              <FlaskConical />
              {ph ? "pH" : "Conductivity"} · {trial.time}
            </span>
            <div>{trial.point}</div>
            <p>{trial.brief}</p>
          </div>
          <div className="pb-box">
            <h2>
              <ListChecks />
              Calibration log
            </h2>
            <p>Reference solutions at 25 °C</p>
            <ol className="pb-log">
              {s.observations.map((row, i) => (
                <Fragment key={i}>
                  <li data-failed={row.failed}>
                    <span>
                      {row.name}
                      <small>
                        {row.result}
                        {row.failed && row.vessel === "alkaline"
                          ? " · Failed"
                          : ""}
                      </small>
                    </span>
                    <b>{row.reading}</b>
                  </li>
                  {s.serviced && row.failed && (
                    <li>
                      <span>
                        {ph ? "Replacement electrode" : "Serviced cell"}
                        <small>
                          {s.stage} of {rack.length} steps recorded on repeat
                        </small>
                      </span>
                    </li>
                  )}
                </Fragment>
              ))}
              {next && !failure && (
                <li>
                  <span>{next.name}</span>
                  <small>Pending</small>
                </li>
              )}
            </ol>
            <div className="pb-qc" data-failed={failure}>
              <strong>
                {failure
                  ? "Run on hold"
                  : complete
                    ? "Sample recorded"
                    : expected === "sample"
                      ? "Check passed"
                      : "Exercise limits"}
              </strong>
              <p>
                {ph
                  ? "Slope 95–105% · Check pH 7.95–8.05"
                  : "Independent check 980–1,020 µS/cm"}
              </p>
              {s.id === "outlet" && (
                <p>Review a difference over 0.20 pH units.</p>
              )}
              {!ph && complete && (
                <p>
                  {trial.sample} ÷ {temperatureFactor(trial.temp).toFixed(2)} ={" "}
                  {ref} µS/cm at 25 °C
                </p>
              )}
            </div>
          </div>
        </aside>
      </div>
      <div className="pb-bottom">
        <MeterResponse
          id={s.id}
          complete={complete}
          setting={chartSetting}
          adjust={(value) => send({ type: "chart", value })}
        />
        <section
          ref={panel}
          tabIndex={-1}
          className="pl-card pb-box pb-decision"
        >
          <h2>
            <ClipboardCheck />
            Operator decision
          </h2>
          <h3>What belongs in your shift record?</h3>
          <p>
            {complete
              ? trial.brief
              : "Complete the checks and read the sample to unlock the decision."}
          </p>
          {trial.choices.map((text, i) => (
            <button
              key={i}
              data-probe-choice={i}
              aria-pressed={s.answer === i}
              disabled={!complete}
              onClick={() => send({ type: "answer", index: i })}
            >
              <b>{"ABC"[i]}</b>
              {text}
            </button>
          ))}
          {s.answer !== null && (
            <div className="pb-qc" role="status" data-failed={!result}>
              <strong>{result ? "Correct. " : "Try again. "}</strong>
              {result ? trial.why : trial.hint}
            </div>
          )}
          <div className="pb-links">
            <Link href={related}>
              Open instrumentation <ArrowRight />
            </Link>
            <Link className="pl-primary" href={quiz}>
              Practice quiz <ArrowRight />
            </Link>
          </div>
        </section>
      </div>
      <p className="pb-footer">
        Simulated readings and exercise limits. The model assumes fresh
        solutions and appropriate probe care between readings. Follow the
        approved method and instrument instructions for field work.
      </p>
    </div>
  );
}

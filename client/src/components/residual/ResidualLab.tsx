import { useEffect, useId, useReducer, useRef, useState } from "react";
import { Link } from "wouter";
import {
  ArrowRight,
  ChartNoAxesColumn,
  CheckCircle2,
  ClipboardCheck,
  FlaskConical,
  Play,
  RotateCcw,
  TriangleAlert,
} from "lucide-react";
import {
  cases,
  caseIds,
  cells,
  cellNames,
  marks,
  evaluate,
  checkTolerance,
  formatResidual as mg,
  start,
  residualReducer,
  type Cell,
} from "@shared/residual";
import ResidualBench from "./ResidualBench";
import "./Residual.css";

export function useResidual(active: boolean) {
  const [state, send] = useReducer(residualReducer, "mismatch", start);
  return { state, send, active };
}
type Session = ReturnType<typeof useResidual>;
const labels = {
  blank: "Zero meter",
  free: "Read free chlorine",
  total: "Read total chlorine",
};
const instructions = {
  blank:
    "Zero the meter with a portion of the sample containing no added reagent. The blank sets the optical reference even if the water contains chlorine.",
  free: "The free DPD portion is ready. Read within the method’s free chlorine window. A late reading can include interference from combined chlorine.",
  total:
    "A separate portion received total DPD reagent. Its prescribed development time has elapsed. Read the total residual.",
};
const pink = (val: number) =>
  "hsl(332, 85%, " + Math.max(44, 96 - val * 0.26) + "%)";
const unit = "mg/L as Cl₂";

function Comparison({ session }: { session: Session }) {
  const { state: s, send } = session;
  const { trial, ready, free, total, online, delta, reversed } = evaluate(s);
  const reading = trial.channel === "free" ? free : total;
  return (
    <section className="pl-card cl-card cl-compare">
      <h2>
        <ChartNoAxesColumn />
        Compare with SCADA
      </h2>
      <p>
        The online analyzer measures <b>{trial.channel} chlorine</b>. Compare
        the same fraction at the same sample point and time.
      </p>
      <div className="cl-time" role="group" aria-label="Analyzer sample delay">
        <span>Grab at 09:20</span>
        {trial.delay ? (
          <button
            className="pl-text"
            aria-pressed={s.aligned}
            onClick={() => send({ type: "align" })}
          >
            {s.aligned ? (
              <>
                <CheckCircle2 />
                Time matched at 09:22
              </>
            ) : (
              "Apply 2 min delay"
            )}
          </button>
        ) : (
          <span>No line delay</span>
        )}
      </div>
      <div className="cl-bars">
        {(
          [
            [
              "Online · " + (trial.delay && s.aligned ? "09:22" : "09:20"),
              online,
            ],
            ["Field · 09:20", reading],
          ] as const
        ).map(([title, value]) => (
          <div key={title}>
            <span>{title}</span>
            <div>
              <i style={{ width: (value ?? 0) / 2 + "%" }} />
            </div>
            <b>{value === null ? "—" : mg(value)}</b>
          </div>
        ))}
        <small>0–2.00 {unit}</small>
      </div>
      <div
        className="cl-feedback"
        data-warn={reversed || (delta !== null && delta > checkTolerance)}
      >
        {reversed ? (
          "Hold the field results. An inconsistent pair cannot complete this comparison."
        ) : delta !== null ? (
          <>
            <b>{mg(delta)} mg/L absolute difference</b> ·{" "}
            {delta <= checkTolerance
              ? "Within the exercise tolerance"
              : "Investigate the mismatch"}
          </>
        ) : ready ? (
          "Account for the sample line delay to match the two readings."
        ) : (
          "Complete both field readings to check agreement."
        )}
      </div>
      <p>
        For this exercise, a matched difference of {mg(checkTolerance)} mg/L or
        less passes the comparison. This is a training tolerance only.
      </p>
    </section>
  );
}

export default function ResidualLab({
  session,
  quiz,
  related,
}: {
  session: Session;
  quiz: string;
  related: string;
}) {
  const { state: s, send, active } = session;
  const {
    trial,
    free,
    total,
    next,
    ready,
    reversed,
    combined,
    valid,
    solved,
    unlocked,
  } = evaluate(s);
  const [progress, animate] = useState(0);
  const busy = progress > 0;
  const result = useRef<HTMLElement>(null),
    feedback = useId();
  const recorded = {
    blank: s.count ? "Zero set" : "No reagent",
    free: free !== null ? mg(free) + " mg/L" : "Free DPD",
    total: total !== null ? mg(total) + " mg/L" : "Total DPD",
  };
  const reading =
    s.selected === "blank"
      ? s.count
        ? "0.00"
        : "– –"
      : s.selected === "free"
        ? free !== null
          ? mg(free)
          : "– –"
        : total !== null
          ? mg(total)
          : "– –";
  const tint = {
    blank: "#92cee8",
    free: pink(trial.free),
    total: pink(trial.total),
  };
  const canRead = !!next && s.selected === next;
  const success = s.choice === trial.correct;
  function read() {
    if (!canRead || busy) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
      send({ type: "read", cell: s.selected });
    else animate(0.001);
  }
  useEffect(() => {
    if (!active || !busy) return;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const pct = (now - start) / 2000;
      if (pct >= 1) {
        send({ type: "read", cell: s.selected });
        animate(0);
      } else {
        animate(Math.max(0.001, pct));
        frame = requestAnimationFrame(tick);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [busy, active, send, s.selected]);
  function pick(cell: Cell) {
    if (!busy) send({ type: "select", cell });
  }
  return (
    <div className="cl-lab">
      <div className="jt-samples">
        <div role="group" aria-label="Chlorine scenario">
          {caseIds.map((id) => (
            <button
              key={id}
              aria-pressed={s.trial === id}
              disabled={busy}
              onClick={() => send({ type: "restart", trial: id })}
            >
              {cases[id].title}
            </button>
          ))}
        </div>
        <button
          className="pl-text"
          onClick={() => {
            animate(0);
            send({ type: "restart", trial: s.trial });
          }}
        >
          <RotateCcw />
          Restart case
        </button>
      </div>
      <div className="pl-grid cl-main">
        <section
          className="pl-card cl-station"
          aria-label="Chlorine instrument"
        >
          <ResidualBench
            key={s.trial}
            selected={s.selected}
            reading={reading}
            colours={tint}
            progress={progress}
            onPick={pick}
          />
          <div className="cl-pad">
            <div className="cl-cells" role="group" aria-label="Select a cell">
              {cells.map((cell) => (
                <button
                  key={cell}
                  aria-label={cellNames[cell]}
                  aria-pressed={cell === s.selected}
                  disabled={busy}
                  onClick={() => pick(cell)}
                >
                  <b>{marks[cell]}</b>
                  <span>
                    {cellNames[cell]}
                    <small>{recorded[cell]}</small>
                  </span>
                </button>
              ))}
            </div>
            <div className="cl-row">
              <div className="cl-screen" role="status">
                <span>{cellNames[s.selected]}</span>
                <strong>
                  {busy ? "···" : reading} <small>{unit}</small>
                </strong>
              </div>
              {!next ? (
                <button
                  className="pl-primary"
                  onClick={() => {
                    result.current?.focus({ preventScroll: true });
                    result.current?.scrollIntoView({ block: "center" });
                  }}
                >
                  Review results <ArrowRight />
                </button>
              ) : canRead ? (
                <button className="pl-primary" onClick={read} disabled={busy}>
                  <Play />
                  {busy ? "Reading…" : labels[next]}
                </button>
              ) : (
                <button className="pl-primary" onClick={() => pick(next)}>
                  Select {cellNames[next].toLowerCase()} <ArrowRight />
                </button>
              )}
            </div>
            <p className="cl-tip">
              {next
                ? instructions[next]
                : reversed
                  ? "The total reading is below the free reading. Review the pair before recording a result."
                  : "Both portions are recorded. Estimate the combined residual and compare the matching channel."}
            </p>
          </div>
        </section>
        <aside className="pl-card cl-summary" ref={result} tabIndex={-1}>
          <div className="jt-source">
            <span>
              <FlaskConical /> Chlorine residual · 09:20
            </span>
            <div>{trial.location}</div>
            <p>{trial.brief}</p>
          </div>
          <div className="cl-card">
            <div className="cl-strip">
              <span>Matched portions</span>
              <span>{unit}</span>
            </div>
            <dl className="cl-log" aria-live="polite">
              <div>
                <dt>Total chlorine</dt>
                <dd>{total !== null ? mg(total) : "—"}</dd>
              </div>
              <div>
                <dt>Free chlorine</dt>
                <dd>{free !== null ? mg(free) : "—"}</dd>
              </div>
              <div>
                <dt>Combined</dt>
                <dd>{reversed ? "Hold" : solved ? mg(combined!) : "—"}</dd>
              </div>
            </dl>
            {reversed ? (
              <div className="cl-feedback" data-warn="true" role="status">
                <TriangleAlert />
                <b>Inconsistent pair</b>
                <p>
                  Total is below free. Do not report a negative combined
                  residual or replace it with zero.
                </p>
              </div>
            ) : solved ? (
              <div className="cl-feedback" role="status">
                <CheckCircle2 />
                <b>Difference confirmed</b>
                <p>
                  {mg(trial.total)} − {mg(trial.free)} = {mg(combined!)} {unit}
                </p>
              </div>
            ) : (
              <form
                className="cl-math"
                onSubmit={(e) => {
                  e.preventDefault();
                  send({ type: "check" });
                }}
              >
                <label>
                  Combined residual ({unit})
                  <input
                    inputMode="decimal"
                    autoComplete="off"
                    disabled={!ready}
                    aria-describedby={feedback}
                    aria-invalid={s.checked && !solved}
                    placeholder="0.00"
                    value={s.input}
                    onChange={(e) =>
                      send({ type: "input", value: e.currentTarget.value })
                    }
                  />
                </label>
                <button className="pl-primary" disabled={!ready}>
                  Check difference
                </button>
                <p role="status" id={feedback} data-warn={s.checked}>
                  {!ready
                    ? "Read both portions to unlock the calculation."
                    : !s.checked
                      ? "Subtract free chlorine from total chlorine."
                      : !valid
                        ? "Enter a nonnegative number with up to two decimal places."
                        : "Try again. Subtract " +
                          mg(trial.free) +
                          " from " +
                          mg(trial.total) +
                          "."}
                </p>
              </form>
            )}
            <details className="cl-notes">
              <summary>How the DPD test works</summary>
              <p>
                The DPD indicator forms a pink dye. The colorimeter compares
                light through the reacted sample with a blank. Stronger colour
                generally means higher chlorine within the method range.
              </p>
              <p>
                These ready-to-read cells represent separate portions of one
                grab. The total reagent includes iodide to account for combined
                chlorine. Timing, reagent selection and interferences matter.
              </p>
              <p>
                Zeroing sets the reference. It does not verify accuracy. For
                this exercise, the instrument and reagent checks have already
                passed. Colours are illustrative.
              </p>
            </details>
          </div>
        </aside>
      </div>
      <div className="cl-bottom">
        <Comparison session={session} />
        <section className="pl-card cl-card cl-decision">
          <h2>
            <ClipboardCheck />
            Operator decision
          </h2>
          <p>
            {unlocked
              ? "What would you record or investigate next?"
              : !ready
                ? "Complete the field measurements to start the review."
                : !solved && !reversed
                  ? "Check your combined residual to continue."
                  : "Match the sample to the analyzer time to continue."}
          </p>
          {trial.actions.map((text, i) => (
            <button
              className="cl-answer"
              key={text}
              aria-pressed={s.choice === i}
              disabled={!unlocked || success}
              onClick={() => send({ type: "answer", index: i })}
            >
              <b aria-hidden="true">{"ABC"[i]}</b>
              {text}
            </button>
          ))}
          {s.choice !== null && (
            <div role="status" className="cl-feedback" data-warn={!success}>
              {success && <CheckCircle2 />}
              <strong>{success ? "Correct." : "Try again."}</strong>{" "}
              {success ? trial.why : trial.hint}
            </div>
          )}
          <div className="cl-links">
            <Link href={related}>
              Chemical feed <ArrowRight />
            </Link>
            <Link href={quiz} className="pl-primary">
              Practice quiz <ArrowRight />
            </Link>
          </div>
        </section>
      </div>
      <p className="cl-foot">
        Simulated readings. Follow the approved method, instrument instructions
        and site procedures for sampling, reporting and any control changes.
      </p>
    </div>
  );
}

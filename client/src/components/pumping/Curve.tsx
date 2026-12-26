import { useId, useState } from "react";
import {
  performanceAt,
  pumpHead,
  solve,
  systemHead,
  type Settings,
} from "@shared/pumpHydraulics";
import { measures } from "@shared/pumpLessons";
import "./Curve.css";

const modes = ["Head", "Efficiency", "NPSH"] as const;
type Mode = (typeof modes)[number];
type Props = { s: Settings; us: boolean };
const blue = "#125fc9",
  green = "#087e72";
const divisions = [0, 0.25, 0.5, 0.75, 1];

export default function Curve({ s, us }: Props) {
  const [mode, select] = useState<Mode>("Head");
  return (
    <section className="rig-curve" aria-label="Pump curves">
      <div role="group" aria-label="Choose a curve" className="rig-curve-tabs">
        {modes.map(name => (
          <button
            type="button"
            key={name}
            onClick={() => select(name)}
            aria-pressed={mode === name}
          >
            {name}
          </button>
        ))}
      </div>
      <Plot
        key={[s.mode, s.fault, s.staticHead, s.speed, us].join("/")}
        s={s}
        us={us}
        mode={mode}
      />
    </section>
  );
}

// The purely local cursor probes the model without changing station demand.
// Discard the probe when the actual installation or the units change.
function Plot({ s, us, mode }: Props & { mode: Mode }) {
  const [cursor, set] = useState<number>();
  const noteId = useId(),
    fillId = useId();
  const u = measures(us),
    p = solve(s);
  const trip = p.status === "tripped",
    stopped = p.flow === 0;
  const efficiency = mode === "Efficiency",
    net = mode === "NPSH";
  const verticalUnit = efficiency ? "%" : u.hu;
  const step = us ? 5 : 0.5;
  const parallel = s.mode === "parallel";
  const command = trip ? 1 : s.speed / 100;
  // Stop before zero pump head. A flat extension would imply an attainable flow.
  const maxFlow =
    Math.floor(((parallel ? 180 : 105) * command * u.f) / (us ? 40 : 4)) *
    (us ? 40 : 4);
  const axisFlow = maxFlow / u.f;
  const inspecting = cursor !== undefined && !trip;
  const probe = inspecting ? cursor / u.f : p.flow;
  const pump = (q: number) => {
    const values = performanceAt(s, q);
    return efficiency
      ? values.efficiency
      : net
        ? values.npsha * u.h
        : pumpHead(s, q) * u.h;
  };
  const system = (q: number) =>
    net ? performanceAt(s, q).npshr * u.h : systemHead(s, q) * u.h;
  const unitStep = efficiency ? 25 : net ? (us ? 2 : 1) : us ? 10 : 5;
  const min =
    net && !trip
      ? Math.min(0, Math.floor(pump(axisFlow) / unitStep) * unitStep)
      : 0;
  const top = efficiency ? 100 : Math.max(pump(0), system(axisFlow), 1);
  const spacing = Math.ceil((top - min) / 4 / unitStep) * unitStep;
  const max = min + 4 * spacing;
  const horizontal = (q: number) => (q / axisFlow) * 100;
  const vertical = (v: number) => 100 - ((v - min) / (max - min)) * 100;
  const pct = (v: number) => v.toFixed(3) + "%";
  const xy = (q: number, v: number) =>
    horizontal(q).toFixed(3) + "," + vertical(v).toFixed(3);
  const trace = (fn: (q: number) => number) => {
    // Include exact duty and best-efficiency coordinates between grid samples.
    const values = Array.from({ length: 91 }, (_, i) => (axisFlow * i) / 90);
    values.push(p.flow, p.bepFlow, probe);
    return values
      .sort((a, b) => a - b)
      .map(q => xy(q, fn(q)))
      .join(" ");
  };
  const primary = trace(pump);
  const one = net ? "Available" : efficiency ? "Efficiency" : "Pump";
  const two = net ? "Required" : "System";
  const fmt = (v: number) =>
    v.toFixed(net ? 2 : 1) + (efficiency ? "%" : " " + u.hu);
  const first = fmt(pump(probe)),
    second = fmt(system(probe));
  const unitValue = u.flow(probe);
  const point = inspecting
    ? "Inspecting"
    : stopped
      ? "No delivery"
      : "Duty point";
  const detail = trip
    ? "The station is stopped. The system still has static head."
    : stopped
      ? "Pump head cannot overcome static lift. The check valve stays closed."
      : efficiency
        ? "Best efficiency at " +
          u.flow(p.bepFlow) +
          ". Compare with the duty point."
        : net
          ? p.cavitating
            ? "NPSH shortfall at duty. Cavitation is possible."
            : "The gap at duty is " +
              u.head(p.margin, 2) +
              ". Check the required reserve."
          : "The two curves meet at the duty point. Drag to inspect another flow.";
  const reading =
    unitValue +
    ", " +
    one +
    " " +
    first +
    (efficiency ? "" : ", " + two + " " + second);
  if (trip && mode !== "Head")
    return (
      <div className="rig-curve-off" role="status">
        <strong>Pumps stopped</strong>
        <span>
          {efficiency
            ? "Efficiency has no operating point at zero delivery."
            : "There is no operating flow for an NPSH comparison."}
        </span>
        <span>Clear the trip to resume.</span>
      </div>
    );
  return (
    <>
      <div className="rig-curve-key">
        <span>
          {mode} ({verticalUnit})
        </span>
        {!trip && <b>{one}</b>}
        {efficiency ? (
          <em>Best efficiency</em>
        ) : (
          <b className="rig-curve-alt">{two}</b>
        )}
      </div>
      <div className="rig-curve-plot">
        <svg
          aria-hidden="true"
          className="rig-curve-lines"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          fill="none"
        >
          <defs>
            <linearGradient id={fillId} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop stopColor={blue} stopOpacity=".14" />
              <stop offset="1" stopColor={blue} stopOpacity=".012" />
            </linearGradient>
          </defs>
          {divisions.map(t => (
            <g key={t} stroke="#dbe7f7" strokeWidth="1">
              <path
                vectorEffect="non-scaling-stroke"
                d={`M0 ${t * 100}H100 M${t * 100} 0 V100`}
              />
            </g>
          ))}
          {min < 0 && (
            <path
              d={`M0 ${vertical(0)}H100`}
              stroke="#829bb8"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          )}
          {!trip && (
            <>
              <polygon
                points={`0,100 ${primary} 100,100`}
                fill={`url(#${fillId})`}
              />
              <polyline
                points={primary}
                stroke={blue}
                strokeWidth="2.6"
                vectorEffect="non-scaling-stroke"
              />
            </>
          )}
          {!efficiency && (
            <polyline
              points={trace(system)}
              stroke={green}
              strokeDasharray="6 4"
              strokeWidth="2.4"
              vectorEffect="non-scaling-stroke"
            />
          )}
          {!stopped && (
            <path
              d={`M${horizontal(p.flow)} 0 V100`}
              stroke="#82a5d7"
              strokeDasharray="3 3"
              strokeWidth="1.4"
              vectorEffect="non-scaling-stroke"
            />
          )}
          {inspecting && (
            <path
              d={`M${horizontal(probe)} 0 V100`}
              stroke="#24486c"
              strokeWidth="1.25"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>
        <div aria-hidden="true">
          {divisions.map(t => (
            <span key={t}>
              <span className="rig-curve-y" style={{ bottom: pct(100 * t) }}>
                {min + 4 * t * spacing}
              </span>
              <span className="rig-curve-x" style={{ left: pct(100 * t) }}>
                {maxFlow * t}
              </span>
            </span>
          ))}
          {efficiency && (
            <i
              className="rig-curve-best"
              style={{
                left: pct(horizontal(p.bepFlow)),
                top: pct(vertical(pump(p.bepFlow))),
              }}
            />
          )}
          {!stopped && (
            <>
              <i
                className="rig-curve-mark"
                style={{
                  left: pct(horizontal(p.flow)),
                  top: pct(vertical(pump(p.flow))),
                }}
              />
              {net && (
                <i
                  className="rig-curve-mark is-secondary"
                  style={{
                    left: pct(horizontal(p.flow)),
                    top: pct(vertical(system(p.flow))),
                  }}
                />
              )}
            </>
          )}
          {inspecting && (
            <>
              <i
                className="rig-curve-probe"
                style={{
                  left: pct(horizontal(probe)),
                  top: pct(vertical(pump(probe))),
                }}
              />
              {!efficiency && (
                <i
                  className="rig-curve-probe is-secondary"
                  style={{
                    left: pct(horizontal(probe)),
                    top: pct(vertical(system(probe))),
                  }}
                />
              )}
            </>
          )}
        </div>
        {!trip && (
          <input
            type="range"
            aria-label={"Inspect " + mode + " by total station flow in " + u.fu}
            aria-valuetext={reading}
            aria-describedby={noteId}
            min={0}
            max={maxFlow}
            step={step}
            value={Math.round((probe * u.f) / step) * step}
            onChange={e => set(e.currentTarget.valueAsNumber)}
            onKeyDown={e => {
              if (e.key === "Escape") set(undefined);
            }}
          />
        )}
      </div>
      <div className="rig-curve-horizontal">Total flow ({u.fu})</div>
      <div className="rig-curve-readings">
        <div>
          <span>{point}</span>
          <strong>{unitValue}</strong>
        </div>
        <div>
          <span>{one}</span>
          <strong>{first}</strong>
        </div>
        <div>
          <span>{efficiency ? "BEP flow" : two}</span>
          <strong>{efficiency ? u.flow(p.bepFlow) : second}</strong>
        </div>
      </div>
      <div className="rig-curve-hint" id={noteId}>
        {inspecting ? (
          <>
            <button type="button" onClick={() => set(undefined)}>
              Reset cursor
            </button>
            <span>Station stays at {u.flow(p.flow)}.</span>
          </>
        ) : (
          detail
        )}
      </div>
    </>
  );
}

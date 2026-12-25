import { RotateCcw, Gauge, TriangleAlert, Check, Power } from "lucide-react";
import { solve, defaults, type Settings } from "@shared/pumpHydraulics";
import { measures } from "@shared/pumpLessons";

export const layouts = ["single", "parallel", "series"] as const;
export const titles = {
  single: "Single",
  parallel: "Parallel",
  series: "Series",
};
export const faults = {
  none: "Normal",
  suction: "Restricted inlet",
  throttle: "Throttled outlet",
  trip: "Drive trip",
};
type Props = { s: Settings; us: boolean; update: (next: Settings) => void };
export function Controls({ s, us, update }: Props) {
  const u = measures(us),
    d = solve(s);
  const stopped = d.status === "tripped";
  const alert = d.cavitating || !d.flow;
  const status = stopped
    ? "Drive tripped"
    : !d.flow
      ? "No delivery"
      : d.cavitating
        ? "Cavitation risk"
        : "Delivering water";
  return (
    <section className="pl-card rig-control" aria-label="Station controls">
      <div className="pl-row">
        <h2>
          <Gauge /> Station controls
        </h2>
        <button className="pl-text" onClick={() => update(defaults)}>
          <RotateCcw />
          Reset
        </button>
      </div>
      <div
        className="pl-switch rig-modes"
        role="group"
        aria-label="Pump arrangement"
      >
        {layouts.map(mode => (
          <button
            key={mode}
            aria-pressed={s.mode === mode}
            onClick={() => update({ ...s, mode })}
          >
            {titles[mode]}
          </button>
        ))}
      </div>
      <p className="rig-mini">
        {stopped
          ? "Drives off. Speed is the last command."
          : s.mode === "single"
            ? "A runs alone. B is on standby."
            : s.mode === "series"
              ? "A feeds B. Both carry the same flow."
              : "A and B share the flow at equal head."}
      </p>
      <label>
        Speed command <b>{s.speed}%</b>
        <input
          aria-label="Speed command"
          type="range"
          min={60}
          max={110}
          value={s.speed}
          aria-valuetext={s.speed + " percent"}
          onChange={e => update({ ...s, speed: e.target.valueAsNumber })}
        />
      </label>
      <label>
        Static lift <b>{u.head(s.staticHead, us ? 1 : 0)}</b>
        <input
          type="range"
          aria-label="Static lift"
          min={0}
          max={40}
          value={s.staticHead}
          aria-valuetext={u.head(s.staticHead)}
          onChange={e => update({ ...s, staticHead: e.target.valueAsNumber })}
        />
      </label>
      <fieldset>
        <legend>Simulate a condition</legend>
        <div className="rig-options">
          {(Object.keys(faults) as Settings["fault"][]).map(fault => (
            <button
              key={fault}
              aria-pressed={s.fault === fault}
              onClick={() => update({ ...s, fault })}
            >
              {fault === "trip" ? <Power /> : s.fault === fault && <Check />}
              {faults[fault]}
            </button>
          ))}
        </div>
      </fieldset>
      <div role="status" className={"rig-signal" + (alert ? " warn" : "")}>
        <strong>
          {alert ? <TriangleAlert /> : <span />}
          {status}
        </strong>
        <p>
          {stopped
            ? "Both drives have stopped. The discharge line can still hold pressure."
            : !d.flow
              ? "Pump head cannot overcome lift. The check valve stays closed. Avoid sustained shutoff."
              : d.cavitating
                ? "Inlet head falls short of the pump requirement. The trial shows nominal flow before performance loss."
                : s.fault === "suction"
                  ? "Extra inlet losses reduce the available suction head. Compare the net positive suction head curves."
                  : s.fault === "throttle"
                    ? "The control valve adds resistance. Compare the flow with normal conditions."
                    : s.mode === "parallel"
                      ? "Friction increases with total flow. A second pump usually delivers less than twice the single-pump flow."
                      : s.mode === "series"
                        ? "Each pump adds head at the same flow. Watch the suction margin on the first stage."
                        : "Change the lift or speed and watch the operating point move."}
        </p>
      </div>
    </section>
  );
}
export function Readings({ s, us }: { s: Settings; us: boolean }) {
  const u = measures(us),
    d = solve(s);
  const values = [
    ["Station flow", u.flow(d.flow)],
    ["Pump head", u.head(d.head)],
    [
      "Shaft power",
      d.flow ? u.power(d.power) : d.status === "tripped" ? u.power(0) : "—",
    ],
    ["Efficiency", d.flow ? d.efficiency.toFixed(1) + "%" : "—"],
    [
      "NPSH margin",
      d.flow ? (d.margin > 0 ? "+" : "") + u.head(d.margin, 2) : "—",
    ],
  ];
  return (
    <div className="pl-card rig-meters" aria-label="Simulated readings">
      {values.map(([k, v]) => (
        <div
          key={k}
          className={k === "NPSH margin" && d.cavitating ? "warn" : ""}
        >
          <span>{k}</span>
          <strong>{v}</strong>
        </div>
      ))}
    </div>
  );
}
export function Compare({ s, update, us }: Props) {
  const u = measures(us),
    base = solve({ ...s, mode: "single" });
  return (
    <div className="pl-card rig-compare">
      <div className="pl-row">
        <h2>Same system, three arrangements</h2>
        <span className="pl-count">
          {s.fault === "trip" ? "Drives stopped" : "At " + s.speed + "%"} ·{" "}
          {u.head(s.staticHead)} lift
        </span>
      </div>
      <p>
        Pick a row to connect the pumps that way. All three trials use the same
        speed, static lift and line resistance.
      </p>
      <div className="rig-table">
        {layouts.map(mode => {
          const v = solve({ ...s, mode }),
            change = base.flow > 0 ? 100 * (v.flow / base.flow - 1) : null;
          return (
            <button
              key={mode}
              onClick={() => update({ ...s, mode })}
              aria-pressed={mode === s.mode}
            >
              <b>
                {titles[mode]}
                <small>
                  {mode === "single"
                    ? "A only"
                    : mode === "parallel"
                      ? "Common headers"
                      : "A into B"}
                </small>
              </b>
              <span>
                <small>Station flow</small>
                {u.flow(v.flow)}
                <i style={{ width: (100 * v.flow) / 140 + "%" }} />
              </span>
              <span>
                <small>Head rise</small>
                {u.head(v.head)}
              </span>
              <span>
                <small>Each active pump</small>
                {v.flow ? u.flow(v.perPumpFlow) : "—"}
              </span>
              <span>
                <small>vs single flow</small>
                {change === null
                  ? "—"
                  : mode === "single"
                    ? "Baseline"
                    : (change > 0 ? "+" : "") + change.toFixed(1) + "%"}
              </span>
              <span>
                <small>Inlet check</small>
                {v.cavitating
                  ? "Shortfall"
                  : !v.flow
                    ? "No flow"
                    : u.head(v.margin, 2)}
              </span>
            </button>
          );
        })}
      </div>
      <p>
        Series adds heads at a common flow. Parallel adds flows at a common
        head. The installed duty point depends on the system curve. A positive
        suction margin alone cannot establish safe operation.
      </p>
    </div>
  );
}

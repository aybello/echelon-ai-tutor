import { useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  CircleCheck,
  Droplets,
  Gauge,
  SlidersHorizontal,
  Waves,
} from "lucide-react";
import { calculate, products, type Settings, type Fault } from "@shared/dosing";
import { conditions } from "@shared/dosingLesson";
import { inventory, num, units } from "@shared/dosingUnits";

export type Controls = {
  s: Settings;
  us: boolean;
  change: (patch: Partial<Settings>) => void;
};
export function status(s: Settings) {
  const { delivered, limited, speed } = calculate(s);
  if (!s.flow) return "No flow";
  if (!inventory(s)) return "Empty";
  if (!speed) return "Stopped";
  if (s.fault === "block") return "High pressure";
  if (s.fault === "air") return "Low delivery";
  if (s.fault === "weak") return "Weak stock";
  if (limited) return "At capacity";
  return Math.abs(delivered - s.dose) > 0.005 ? "Off target" : "On target";
}
export function Panel({
  s,
  us,
  change,
  calibrate,
}: Controls & { calibrate: () => void }) {
  const r = calculate(s),
    p = products[s.chemical],
    u = units(us);
  const precision = s.chemical === "lime" || s.chemical === "fluoride" ? 3 : 2;
  const label = status(s),
    auto = s.mode === "auto";
  return (
    <aside className="pl-card dose-panel" aria-label="Station controls">
      <div className="feed-display">
        <div className="feed-row">
          <b>
            <Activity /> P-201
          </b>
          <span
            className={"feed-state " + (label === "On target" ? "ok" : "")}
            role="status"
          >
            {label === "On target" ? <CircleCheck /> : <AlertTriangle />}
            {label}
          </span>
        </div>
        <div className="feed-output">
          <div>
            <small>Delivered dose</small>
            <strong>
              {num(r.delivered, precision)} <span>mg/L</span>
            </strong>
          </div>
          <div>
            <small>Solution feed</small>
            <b>{u.feed(r.feed)}</b>
          </div>
        </div>
        <div className="feed-meter">
          <i style={{ width: r.speed + "%" }} />
        </div>
        <div className="feed-row">
          <span>Pump command</span>
          <b>{num(r.speed, 1)}%</b>
        </div>
      </div>
      <div className="feed-inputs">
        <div className="ic-modes" role="group" aria-label="Pump mode">
          <button aria-pressed={auto} onClick={() => change({ mode: "auto" })}>
            <Waves />
            Flow paced
          </button>
          <button
            aria-pressed={!auto}
            onClick={() =>
              change({ mode: "manual", manual: auto ? r.speed : s.manual })
            }
          >
            <SlidersHorizontal />
            Manual
          </button>
        </div>
        <Range
          title="Water flow"
          display={u.water(s.flow)}
          value={s.flow}
          max={24000}
          step={100}
          change={flow => change({ flow })}
        />
        <Range
          title="Dose target"
          display={num(s.dose, precision) + " mg/L"}
          value={s.dose}
          max={p.dose * 3}
          step={p.dose / 50}
          change={dose => change({ dose })}
        />
        {!auto && (
          <Range
            title="Manual command"
            display={num(s.manual, 1) + "%"}
            value={s.manual}
            max={100}
            step={0.1}
            change={manual => change({ manual })}
          />
        )}
        <label className="feed-select">
          Simulate a condition
          <span>
            <select
              value={s.fault}
              aria-label="Simulate a condition"
              onChange={e => change({ fault: e.target.value as Fault })}
            >
              {Object.entries(conditions).map(([key, [name]]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </select>
            <ChevronDown />
          </span>
        </label>
        <button className="pl-text" onClick={calibrate}>
          <Gauge /> Check pump calibration <ArrowRight />
        </button>
      </div>
    </aside>
  );
}
function Range({
  title,
  value,
  max,
  min = 0,
  step,
  display,
  change,
}: {
  title: string;
  value: number;
  max: number;
  min?: number;
  step: number;
  display: string;
  change: (value: number) => void;
}) {
  return (
    <label className="feed-range">
      <span className="feed-row">
        {title}
        <b>{display}</b>
      </span>
      <input
        type="range"
        aria-label={title}
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={display}
        onChange={e => change(+e.target.value)}
      />
    </label>
  );
}

export function Basis({ s, change, us }: Controls) {
  const r = calculate(s),
    u = units(us),
    p = products[s.chemical];
  const [show, setShow] = useState(false);
  return (
    <section className="pl-card dose-basis">
      <div className="feed-row">
        <h2>
          <Droplets /> {p.solution}
        </h2>
        <button
          className="pl-text"
          aria-expanded={show}
          onClick={() => setShow(!show)}
        >
          <SlidersHorizontal />
          {show ? "Hide settings" : "Adjust stock"}
        </button>
      </div>
      {show && (
        <div className="dose-stock">
          <Range
            title="Strength by mass"
            value={s.strength}
            min={p.strength * 0.25}
            max={p.strength * 1.5}
            step={p.strength / 100}
            display={num(s.strength, 3) + "%"}
            change={strength => change({ strength })}
          />
          <Range
            title="Stock density"
            value={s.density}
            min={1}
            max={1.6}
            step={0.01}
            display={u.density(s.density)}
            change={density => change({ density })}
          />
          <Range
            title="Tank inventory"
            value={s.fill}
            min={0}
            max={100}
            step={1}
            display={u.stock(s.fill * 10)}
            change={fill => change({ fill })}
          />
          <p>
            Adjust one input at a time to explore the arithmetic. These are
            independent example values, not product specifications. The empty
            tank fault overrides inventory.
          </p>
        </div>
      )}
      <p>{p.lesson}</p>
      <div className="dose-math">
        <div>
          <small>01 · Target mass</small>
          <b>{u.mass(r.active)}</b>
          <span>
            {num(s.flow, 0)} m³/day × {num(s.dose, 3)} mg/L ÷ 1,000
          </span>
        </div>
        <div>
          <small>02 · Nominal strength</small>
          <b>{num(r.concentration, 2)} g/L</b>
          <span>
            {num(s.strength, 3)}% × {num(s.density)} kg/L × 10
          </span>
        </div>
        <div>
          <small>03 · Required feed</small>
          <b>{u.feed(r.required)}</b>
          <span>
            {num(r.active * 1000, 1)} g/day ÷ {num(r.concentration, 2)} g/L ÷ 24
            h/day
          </span>
        </div>
        <div>
          <small>04 · Delivered dose</small>
          <b>{num(r.delivered, 3)} mg/L</b>
          <span>
            {s.flow
              ? num(r.feed, 3) +
                " L/h × 24 × " +
                num(r.concentration * (s.fault === "weak" ? 0.75 : 1), 2) +
                " g/L ÷ " +
                num(s.flow, 0) +
                " m³/day"
              : "No flow · no addition"}
          </span>
        </div>
      </div>
      {us && (
        <p>
          Calculations use metric units internally. One US gallon is 3.785411784
          L. MGD means million US gallons per day.
        </p>
      )}
      <p className="feed-tip">
        <b>{status(s)}. </b>
        {!s.flow
          ? "No water is moving through the main. Both modes inhibit the pump."
          : !inventory(s)
            ? conditions.empty[1]
            : !r.speed
              ? "The pump command is zero. A stopped pump cannot verify a fault or stock strength."
              : s.fault !== "normal"
                ? conditions[s.fault][1]
                : r.limited
                  ? "The calculated feed exceeds this pump’s capacity of " +
                    u.feed(p.capacity) +
                    ". A full command still leaves a gap between the target and delivered dose."
                  : s.mode === "manual"
                    ? "Manual holds the selected pump command. The target is for comparison only. Double the water flow and the same mass is distributed through twice the water volume."
                    : conditions.normal[1]}
      </p>
    </section>
  );
}

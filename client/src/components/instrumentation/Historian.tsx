import { useEffect, useState } from "react";
import { ChartNoAxesCombined, RotateCcw } from "lucide-react";
import type { Loop } from "@shared/levelControl";
import "./Historian.css";

type Channel = "level" | "measured" | "setpoint" | "speed" | "flow" | "demand";
type Trace = { key: Channel; label: string; color: string; dash?: string };

const levels: Trace[] = [
  { key: "level", label: "Actual", color: "#047e74" },
  { key: "measured", label: "Indicated", color: "#185dda", dash: "7 4" },
  { key: "setpoint", label: "Target", color: "#7345be", dash: "2 5" },
  { key: "speed", label: "Speed", color: "#ae6006" },
];
const flows: Trace[] = [
  { key: "flow", label: "Inlet", color: "#185dda" },
  { key: "demand", label: "Outlet", color: "#047e74", dash: "7 4" },
];

function stamp(second: number) {
  return Math.floor(second / 60) + ":" + String(second % 60).padStart(2, "0");
}

// The cursor is tied to elapsed simulation time, never an array index. The
// historian keeps recording while the learner inspects a particular second.
export default function Historian({
  samples,
  us,
}: {
  samples: Loop[];
  us: boolean;
}) {
  const [flow, showFlow] = useState(false);
  const [hidden, hide] = useState<Channel[]>([]);
  const [cursor, seek] = useState<number | null>(null);
  const latest = samples.at(-1);
  const pinned = cursor !== null && samples.find(s => s.seconds === cursor);
  useEffect(() => {
    if (cursor !== null && !pinned) seek(null);
  }, [cursor, pinned]);
  if (!latest) return null;

  const selected = pinned || latest;
  const start = samples[0].seconds;
  const end = latest.seconds;
  const duration = Math.max(1, end - start);
  const scale = flow && us ? 15.85032314 : 1;
  const ceiling = flow && us ? 1600 : 100;
  const unit = flow ? (us ? "gpm" : "L/s") : "%";
  const traces = flow ? flows : levels;
  const active = traces.filter(t => !hidden.includes(t.key));
  const gap =
    !flow &&
    !hidden.includes("measured") &&
    samples.some(s => s.measured === null);
  const x = (t: number) => (100 * (t - start)) / duration;
  const y = (v: number) => 100 - (100 * v * scale) / ceiling;
  const ticks = Array.from(
    new Set(
      [0, 1, 2, 3, 4].map(i => start + Math.round((i * (end - start)) / 4))
    )
  );
  function path(key: Channel) {
    // A missing reading breaks the polyline. Never interpolate across a
    // transmitter outage or substitute a zero level for missing telemetry.
    return samples
      .map((s, i) => {
        const v = s[key];
        if (v === null) return "";
        return (
          (i && samples[i - 1][key] !== null ? "L" : "M") +
          (x(s.seconds) * 10).toFixed(2) +
          " " +
          (y(v) * 2).toFixed(2)
        );
      })
      .join(" ");
  }
  const value = (n: number | null) =>
    n === null
      ? "Lost"
      : (scale * n).toFixed(flow && us ? 0 : 1) + (flow ? " " : "") + unit;
  const mark = (position: number, box: DOMRect) => {
    const t = Math.round(
      start + ((position - box.left) / box.width) * duration
    );
    seek(Math.min(end, Math.max(start, t)));
  };
  return (
    <section className="pl-card inst-history" aria-label="Process historian">
      <div className="ih-head">
        <h2>
          <ChartNoAxesCombined aria-hidden />
          Historian
        </h2>
        <div className="ih-tabs" role="group" aria-label="Trend group">
          <button
            type="button"
            aria-pressed={!flow}
            onClick={() => showFlow(false)}
          >
            Level
          </button>
          <button
            type="button"
            aria-pressed={flow}
            onClick={() => showFlow(true)}
          >
            Flow
          </button>
        </div>
      </div>
      <div className="ih-legend" role="group" aria-label="Visible traces">
        {traces.map(t => {
          const on = !hidden.includes(t.key);
          return (
            <button
              key={t.key}
              type="button"
              aria-pressed={on}
              aria-label={t.label + " trace"}
              disabled={on && active.length === 1}
              onClick={() =>
                hide(on ? [...hidden, t.key] : hidden.filter(k => k !== t.key))
              }
            >
              <span style={{ backgroundColor: t.color }} />
              {t.label}
              <strong>{on ? value(selected[t.key]) : "Off"}</strong>
            </button>
          );
        })}
      </div>
      <div
        className="ih-area"
        role="slider"
        tabIndex={0}
        aria-label="Inspect simulation time"
        aria-valuemin={start}
        aria-valuemax={end}
        aria-valuenow={selected.seconds}
        aria-valuetext={
          stamp(selected.seconds) +
          " · " +
          active.map(t => t.label + " " + value(selected[t.key])).join(", ")
        }
        onPointerDown={e => {
          if (!e.isPrimary || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          mark(e.clientX, e.currentTarget.getBoundingClientRect());
        }}
        onPointerMove={e => {
          if (e.currentTarget.hasPointerCapture(e.pointerId))
            mark(e.clientX, e.currentTarget.getBoundingClientRect());
        }}
        onKeyDown={e => {
          const keys: Record<string, number | null> = {
            ArrowLeft: selected.seconds - 1,
            ArrowRight: selected.seconds + 1,
            ArrowUp: selected.seconds + 1,
            ArrowDown: selected.seconds - 1,
            Home: start,
            End: null,
            Escape: null,
            PageDown: selected.seconds - 10,
            PageUp: selected.seconds + 10,
          };
          if (!Object.hasOwn(keys, e.key)) return;
          e.preventDefault();
          const key = keys[e.key];
          seek(key === null ? null : Math.min(end, Math.max(start, key)));
        }}
      >
        {[0, 25, 50, 75, 100].map(i => (
          <div className="ih-y" key={i} style={{ bottom: i + "%" }}>
            <span>
              {(i * ceiling) / 100}
              {!flow && "%"}
            </span>
          </div>
        ))}
        {ticks.map((t, i) => (
          <div className="ih-x" key={t} style={{ left: x(t) + "%" }}>
            <span
              style={{
                transform:
                  i === 0
                    ? "none"
                    : t === end
                      ? "translateX(-100%)"
                      : "translateX(-50%)",
              }}
            >
              {stamp(t)}
            </span>
          </div>
        ))}
        <svg aria-hidden viewBox="0 0 1000 200" preserveAspectRatio="none">
          {active.map(t => (
            <path
              key={t.key}
              fill="none"
              d={path(t.key)}
              stroke={t.color}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={t.dash}
              vectorEffect="non-scaling-stroke"
              strokeWidth={t.key === "level" ? 3.5 : 2.2}
            />
          ))}
        </svg>
        <div
          className="ih-cursor"
          style={{ left: x(selected.seconds) + "%" }}
        />
        {active.map(t => {
          const v = selected[t.key];
          return v === null ? null : (
            <i
              key={t.key}
              style={{
                left: x(selected.seconds) + "%",
                top: y(v) + "%",
                backgroundColor: t.color,
              }}
            />
          );
        })}
      </div>
      <div className="ih-footer">
        {pinned ? (
          <button type="button" onClick={() => seek(null)}>
            <RotateCcw aria-hidden />
            Latest
          </button>
        ) : (
          <span>Latest</span>
        )}
        <b>{stamp(selected.seconds)}</b>
        <span>
          {gap
            ? "Indicated gaps mean signal loss."
            : pinned
              ? "Inspecting · Esc to release"
              : "Drag or use arrow keys to inspect."}
        </span>
      </div>
    </section>
  );
}

import { useEffect, useId, useRef, useState } from "react";
import { Box, RotateCcw, RotateCw, ScanSearch } from "lucide-react";
import { cases, step, vessels, type Vessel } from "@shared/probes";
import { supportsWebGL2 } from "@/lib/webglSupport";
import type { Reading, View, mountProbeBench } from "./bench";

function Drawing({ view: v }: { view: View }) {
  const id = useId(),
    rack = vessels(v.id),
    ph = cases[v.id].channel === "pH";
  const centre = (i: number) =>
    590 + (i - (rack.length - 1) / 2) * (rack.length === 4 ? 91 : 109);
  const x = centre(v.carriage);
  const dip = Math.min(1, v.progress * 4, (1 - v.progress) * 4);
  return (
    <svg
      viewBox={v.inspect ? "240 0 320 343" : "0 0 800 343"}
      role="img"
      aria-label={
        v.inspect
          ? "Probe tip and contact surfaces"
          : "Dual meter, electrode and labelled solutions"
      }
    >
      <defs>
        <linearGradient id={id}>
          <stop stopColor="#a2cde3" />
          <stop offset=".28" stopColor="#fcffff" />
          <stop offset="1" stopColor="#88bbd4" />
        </linearGradient>
      </defs>
      {!v.inspect && (
        <>
          <rect x="36" y="95" width="349" height="218" rx="23" fill="#163659" />
          <rect x="30" y="85" width="359" height="190" rx="22" fill="#d8e6f5" />
          <rect x="47" y="98" width="323" height="115" rx="11" fill="#042f42" />
          <g fontFamily="monospace" fontWeight="bold">
            <text x="64" y="127" fontSize="20" fill="#b0dfef">
              PX-04 / {cases[v.id].channel} · ATC
            </text>
            <text
              x="64"
              y="172"
              fontSize="32"
              fill={v.failed ? "#ffb862" : "#72ffd9"}
            >
              {v.progress ? "···" : v.value}
            </text>
            <text x="64" y="199" fontSize="19" fill="#c1f2fa">
              {v.progress ? "Stabilizing" : v.sub}
            </text>
            <rect
              x="255"
              y="223"
              width="104"
              height="40"
              rx="9"
              fill="#0e7683"
            />
            <text
              x="306"
              y="250"
              fontSize="20"
              fill="white"
              textAnchor="middle"
            >
              READ
            </text>
            {[0, 1, 2].map((n) => (
              <circle key={n} cx={76 + n * 50} cy="243" r="18" fill="#214b7d" />
            ))}
            <text
              x="125"
              y="249"
              fontSize="16"
              fill="white"
              textAnchor="middle"
            >
              CAL
            </text>
            <text x="75" y="301" fontSize="17" letterSpacing="4" fill="white">
              ECHELON / PX-04
            </text>
          </g>
          <rect x="402" y="287" width="376" height="23" rx="7" fill="#1a4168" />
          <path
            d={"M 321 86 C 325 6 " + x + " -12 " + x + " " + (54 + dip * 95)}
            fill="none"
            stroke="#142e50"
            strokeWidth="8"
          />
          <path
            d="M417 288 V101 H764 V288"
            fill="none"
            stroke="#6e98bb"
            strokeWidth="7"
          />
        </>
      )}
      <g
        transform={
          v.inspect
            ? "translate(400 24) scale(2.35)"
            : "translate(" + x + " " + (44 + 95 * dip) + ")"
        }
      >
        <rect x="-10" y="3" width="20" height="84" fill={"url(#" + id + ")"} />
        <rect x="-15" y="7" width="30" height="45" fill="#113c6b" rx="7" />
        <rect x="-15" y="46" width="30" height="5" fill="#17aca7" />
        {ph ? (
          <>
            <rect
              x="-8"
              y="82"
              width="16"
              height="26"
              fill="#93d1dc"
              stroke="#2d7284"
            />
            <rect x="-9" y="93" width="18" height="5" fill="#dfbe95" />
            <ellipse cy="111" rx="9" ry="12" fill="#72cdb6" stroke="#236778" />
          </>
        ) : (
          <>
            <rect x="-10" y="80" width="20" height="42" rx="5" fill="#16365b" />
            {[87, 104].map((y) => (
              <rect
                key={y}
                x="-10"
                width="20"
                y={y}
                height="8"
                fill={"url(#" + id + ")"}
              />
            ))}
          </>
        )}
      </g>
      {!v.inspect &&
        rack.map((vessel, i) => {
          const m = step(v.id, vessel);
          return (
            <g key={vessel} transform={"translate(" + centre(i) + " 172)"}>
              <rect
                x="-38"
                width="76"
                height="115"
                rx="8"
                fill={"url(#" + id + ")"}
                fillOpacity=".45"
                stroke="#759db6"
                strokeWidth="2"
              />
              <rect
                x="-35"
                width="70"
                y="27"
                height="84"
                rx="4"
                fill={vessel === "sample" ? "#81cef0" : m.color}
                opacity=".31"
              />
              <rect
                x="-37"
                y="68"
                width="74"
                height="34"
                rx="5"
                fill={m.color}
              />
              <text
                y="92"
                fontSize="20"
                fontWeight="bold"
                fill="#fff"
                textAnchor="middle"
              >
                {m.mark}
              </text>
              {vessel === v.picked && (
                <path d="M-10 139H10L0 125Z" fill="#44e2d1" />
              )}
            </g>
          );
        })}
    </svg>
  );
}
export default function ProbeBench({
  onPick,
  ...reading
}: Reading & { onPick: (v: Vessel) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null),
    model = useRef<ReturnType<typeof mountProbeBench> | null>(null);
  const [mode, setMode] = useState<"loading" | "3D" | "diagram">("loading");
  const [inspect, zoom] = useState(false),
    [yaw, turn] = useState(-0.12),
    [pitch, tilt] = useState(0.22);
  const drag = useRef<{
    x: number;
    y: number;
    yaw: number;
    pitch: number;
  } | null>(null);
  // Travel only while the sensor is clear of the glass. A fast second
  // command completes the transfer before starting the downward stroke.
  const destination = vessels(reading.id).indexOf(reading.picked);
  const [position, setPosition] = useState(destination);
  const previous = useRef(destination);
  const measuring = !!reading.progress;
  useEffect(() => {
    const from = previous.current;
    if (from === destination) return;
    function move(pos: number) {
      previous.current = pos;
      setPosition(pos);
    }
    if (
      measuring ||
      inspect ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      move(destination);
      return;
    }
    const start = performance.now(),
      duration = 220 + 100 * Math.abs(destination - from);
    let frame = 0;
    function glide(now: number) {
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      move(
        t === 1
          ? destination
          : from + (destination - from) * t * t * (3 - 2 * t),
      );
      if (t < 1) frame = requestAnimationFrame(glide);
    }
    frame = requestAnimationFrame(glide);
    return () => cancelAnimationFrame(frame);
  }, [destination, measuring, inspect]);
  const view = {
    carriage: measuring ? destination : position,
    ...reading,
    inspect: inspect && !reading.progress,
    pitch,
    yaw,
  };
  const current = useRef<View>(view);
  useEffect(() => {
    current.current = view;
    model.current?.render(view);
  });
  useEffect(() => {
    const c = canvas.current!;
    if (!supportsWebGL2()) {
      setMode("diagram");
      return;
    }
    let alive = true;
    const watcher = new ResizeObserver(() =>
      model.current?.render(current.current),
    );
    function release() {
      watcher.disconnect();
      model.current?.dispose();
      model.current = null;
      c.removeEventListener("webglcontextlost", lost);
      alive = false;
    }
    function lost() {
      if (alive) {
        release();
        setMode("diagram");
      }
    }
    c.addEventListener("webglcontextlost", lost);
    import("./bench")
      .then(({ mountProbeBench }) => {
        if (!alive) return;
        model.current = mountProbeBench(c, reading.id);
        model.current.render(current.current);
        watcher.observe(c);
        setMode("3D");
      })
      .catch(lost);
    return release;
  }, [reading.id]);
  function focus() {
    zoom(!inspect);
    turn(inspect ? -0.12 : 0);
    tilt(inspect ? 0.22 : 0.035);
  }
  const clamp = (v: number) => Math.max(-0.78, Math.min(0.78, v));
  const ph = cases[reading.id].channel === "pH";
  // Orthographic projection of each contact, including vertical orbit.
  const heightAt = (y: number, diagramY: number) =>
    mode === "3D"
      ? 50 + (100 * (1.08 - y) * Math.cos(pitch)) / 2.46 + "%"
      : (100 * (24 + 2.35 * diagramY)) / 343 + "%";
  return (
    <div className="jt-visual pb-visual" data-view={mode}>
      <div className="jt-toolbar">
        <span>
          <Box />{" "}
          {view.inspect
            ? ph
              ? "pH electrode"
              : "Conductivity cell"
            : "Dual meter · PX-04"}
        </span>
        <div>
          {mode === "3D" && (
            <>
              <button
                className="pl-icon"
                aria-label="Rotate bench left"
                onClick={() => turn((x) => clamp(x - 0.22))}
              >
                <RotateCcw />
              </button>
              <button
                className="pl-icon"
                aria-label="Rotate bench right"
                onClick={() => turn((x) => clamp(x + 0.22))}
              >
                <RotateCw />
              </button>
            </>
          )}
          <button
            className="pl-icon"
            aria-label="Magnify sensor"
            disabled={!!reading.progress}
            aria-pressed={view.inspect}
            onClick={focus}
          >
            <ScanSearch />
          </button>
        </div>
      </div>
      <div className="jt-stage">
        {mode !== "3D" && <Drawing view={view} />}
        {view.inspect && (
          <div className="pb-annotations" aria-hidden="true">
            <span
              style={{ top: ph ? heightAt(0.377, 95.5) : heightAt(0.526, 91) }}
            >
              {ph ? "Reference junction" : "Upper electrode"}
            </span>
            <span
              style={{ top: ph ? heightAt(0.14, 111) : heightAt(0.235, 108) }}
            >
              {ph ? "Glass bulb" : "Lower electrode"}
            </span>
          </div>
        )}
        <canvas
          ref={canvas}
          style={{ visibility: mode === "3D" ? "visible" : "hidden" }}
          tabIndex={mode === "3D" ? 0 : -1}
          aria-label="Probe bench. Use left and right arrows to rotate."
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              e.preventDefault();
              turn((x) => clamp(x + (e.key === "ArrowLeft" ? -0.2 : 0.2)));
            }
          }}
          onPointerDown={(e) => {
            if (!e.isPrimary) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX, y: e.clientY, yaw, pitch };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d || !e.isPrimary) return;
            turn(clamp(d.yaw + (d.x - e.clientX) * 0.006));
            tilt(
              Math.max(
                0.01,
                Math.min(0.58, d.pitch + (e.clientY - d.y) * 0.005),
              ),
            );
          }}
          onPointerCancel={() => (drag.current = null)}
          onPointerUp={(e) => {
            const d = drag.current;
            if (!d || !e.isPrimary) return;
            drag.current = null;
            if (
              !reading.progress &&
              Math.hypot(d.x - e.clientX, d.y - e.clientY) < 5
            ) {
              const part = model.current?.pick(e.clientX, e.clientY);
              if (view.inspect || part === "probe") focus();
              else if (part) onPick(part);
            }
          }}
        />
      </div>
      <div className="pb-bar">
        <button
          className="pl-text"
          disabled={!!reading.progress}
          onClick={focus}
        >
          <ScanSearch />
          {view.inspect ? "Show full bench" : "Inspect probe"}
        </button>
        {view.inspect ? (
          <small>
            {ph
              ? "The glass bulb senses pH. The pale band is the reference junction."
              : "The two metal bands are electrodes. Trapped air changes the current path."}
          </small>
        ) : mode === "3D" ? (
          <small>Drag to rotate</small>
        ) : (
          <small>Diagram view</small>
        )}
      </div>
    </div>
  );
}

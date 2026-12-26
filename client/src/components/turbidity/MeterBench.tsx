import { useEffect, useId, useRef, useState } from "react";
import { Box, RotateCcw, RotateCw, ScanSearch } from "lucide-react";
import { supportsWebGL2 } from "@/lib/webglSupport";
import { marks, tubes, ntu, type Tube } from "@shared/turbidity";
import type { mountMeter, View } from "./meter";

function Elevation({ view: v }: { view: View }) {
  const id = useId();
  return (
    <svg
      viewBox={v.inspect ? "0 0 220 320" : "0 0 800 345"}
      className="tb-diagram"
      aria-label="Turbidity meter and labelled vials"
      role="img"
    >
      <defs>
        <linearGradient id={id}>
          <stop stopColor="#badeef" />
          <stop offset=".25" stopColor="#fff" />
          <stop offset=".7" stopColor="#addef3" />
          <stop offset="1" stopColor="#7dbed9" />
        </linearGradient>
      </defs>
      {!v.inspect && (
        <g>
          <rect x="478" y="266" width="304" height="27" rx="8" fill="#1c4363" />
          <rect x="32" y="98" width="405" height="195" rx="24" fill="#153965" />
          <rect
            x="37"
            y="102"
            width="395"
            height="148"
            rx="19"
            fill="#e1edf6"
          />
          <rect x="79" y="64" width="160" height="42" rx="12" fill="#43617f" />
          <rect
            x="55"
            y="120"
            width="261"
            height="112"
            rx="12"
            fill="#063244"
          />
          <text x="74" y="153" fill="#c7fbfc" fontSize="22">
            TM-02 · {marks[v.selected]}
          </text>
          <text x="74" y="209" fill="#68f6d2" fontSize="49" fontWeight="700">
            {v.progress ? "···" : v.value == null ? "–" : ntu(v.value)}{" "}
            <tspan fontSize="24">NTU</tspan>
          </text>
          <rect x="328" y="173" width="92" height="52" rx="11" fill="#047d78" />
          <text x="374" y="206" textAnchor="middle" fill="white" fontSize="20">
            READ
          </text>
          <text x="64" y="280" fill="white" fontSize="18" letterSpacing="3">
            TURBIDIMETER
          </text>
        </g>
      )}
      {tubes.map((t, i) =>
        v.inspect && t !== v.selected ? null : (
          <g
            key={t}
            transform={
              v.inspect
                ? "translate(110 39) scale(1.2)"
                : "translate(" + (530 + 100 * i) + " 66)"
            }
          >
            <rect
              x="-37"
              width="74"
              y="21"
              height="178"
              rx="14"
              fill={"url(#" + id + ")"}
              stroke="#6191b0"
              strokeWidth="2"
            />
            <rect
              x="-33"
              y="60"
              width="66"
              height="134"
              rx="10"
              fill="#5cc2e6"
              opacity=".5"
            />
            <rect
              x="-41"
              y="2"
              width="82"
              height="42"
              rx="7"
              fill={["#007774", "#1355ad", "#615499"][i]}
            />
            <text
              y="32"
              fill="#fff"
              textAnchor="middle"
              fontWeight="700"
              fontSize="24"
            >
              {marks[t]}
            </text>
            {t === "sample" &&
              v.issue === "print" &&
              [8, 14, 20, 26].map(r => (
                <ellipse
                  key={r}
                  cy="110"
                  rx={r * 0.79}
                  ry={r}
                  fill="none"
                  stroke="#9a6335"
                  strokeWidth="2"
                />
              ))}
            {t === "sample" &&
              v.issue === "air" &&
              Array.from({ length: 15 }, (_, n) => (
                <circle
                  key={n}
                  cx={((n * 19) % 48) - 24}
                  cy={77 + ((n * 23) % 103)}
                  r="4"
                  fill="white"
                  stroke="#438ea9"
                />
              ))}
            {v.selected === t && <path d="M-11 -17H11L0 -5Z" fill="#0850ab" />}
          </g>
        )
      )}
    </svg>
  );
}
type Props = Pick<View, "selected" | "issue" | "value" | "progress"> & {
  onPick: (t: Tube) => void;
};
export default function MeterBench({ onPick, ...props }: Props) {
  const ref = useRef<HTMLCanvasElement>(null),
    model = useRef<ReturnType<typeof mountMeter> | null>(null);
  const [mode, setMode] = useState<"3D" | "diagram" | "loading">("loading");
  const [yaw, rotate] = useState(-0.16),
    [pitch, tilt] = useState(0.37),
    [inspect, focus] = useState(false);
  const drag = useRef<{
    x: number;
    y: number;
    angle: number;
    pitch: number;
  } | null>(null);
  const view = { ...props, yaw, pitch, inspect: !props.progress && inspect };
  const current = useRef<View>(view);
  const dispatch = useRef<() => boolean>(() => false);
  useEffect(() => {
    current.current = view;
    dispatch.current();
  });
  useEffect(() => {
    const canvas = ref.current!;
    let alive = true;
    let stopped = false;
    let observer: ResizeObserver | undefined;
    function fallback() {
      if (stopped) return;
      stopped = true;
      // Retire the renderer before disposal, which can itself lose context.
      const mounted = model.current;
      model.current = null;
      dispatch.current = () => false;
      canvas.removeEventListener("webglcontextlost", fallback);
      try {
        observer?.disconnect();
      } catch {
        // A failed observer must not prevent renderer disposal or the diagram.
      }
      try {
        mounted?.dispose();
      } catch {
        // Cleanup is best-effort; the labelled diagram remains usable.
      } finally {
        if (alive) setMode("diagram");
      }
    }
    dispatch.current = () => {
      if (!alive || stopped || !model.current) return false;
      try {
        model.current.render(current.current);
        return true;
      } catch {
        fallback();
        return false;
      }
    };
    if (!supportsWebGL2()) {
      fallback();
      return;
    }
    observer = new ResizeObserver(() => dispatch.current());
    canvas.addEventListener("webglcontextlost", fallback);
    import("./meter")
      .then(({ mountMeter }) => {
        if (!alive || stopped) return;
        model.current = mountMeter(canvas);
        observer!.observe(canvas);
        if (dispatch.current()) setMode("3D");
      })
      .catch(fallback);
    return () => {
      alive = false;
      fallback();
    };
  }, []);
  const limit = (a: number) => Math.max(-0.78, Math.min(0.78, a));
  function zoom(next: boolean) {
    focus(next);
    rotate(next ? 0 : -0.16);
    tilt(next ? 0.06 : 0.37);
  }
  return (
    <div className="jt-visual tb-visual" data-view={mode}>
      <div className="jt-toolbar">
        <span>
          <Box />{" "}
          {view.inspect
            ? "Vial " + marks[props.selected]
            : "Turbidity meter · TM-02"}
        </span>
        <div>
          {mode === "3D" && (
            <>
              <button
                className="pl-icon"
                aria-label="Rotate meter left"
                onClick={() => rotate(a => limit(a - 0.22))}
              >
                <RotateCcw />
              </button>
              <button
                className="pl-icon"
                aria-label="Rotate meter right"
                onClick={() => rotate(a => limit(a + 0.22))}
              >
                <RotateCw />
              </button>
            </>
          )}
          <button
            className="pl-icon"
            disabled={!!props.progress}
            aria-label="Inspect selected vial"
            aria-pressed={inspect}
            onClick={() => zoom(!inspect)}
          >
            <ScanSearch />
          </button>
        </div>
      </div>
      <div className="jt-stage">
        {mode !== "3D" && <Elevation view={view} />}
        <canvas
          ref={ref}
          tabIndex={mode === "3D" ? 0 : -1}
          aria-label="Turbidity bench. Use left and right arrows to rotate."
          style={{ visibility: mode === "3D" ? "visible" : "hidden" }}
          onKeyDown={e => {
            if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
              e.preventDefault();
              rotate(a => limit(a + (e.key === "ArrowRight" ? 0.2 : -0.2)));
            }
          }}
          onPointerDown={e => {
            if (!e.isPrimary) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX, y: e.clientY, angle: yaw, pitch };
          }}
          onPointerMove={e => {
            const s = drag.current;
            if (!s || !e.isPrimary) return;
            rotate(limit(s.angle + (s.x - e.clientX) * 0.006));
            tilt(
              Math.max(0.02, Math.min(0.7, s.pitch + (e.clientY - s.y) * 0.005))
            );
          }}
          onPointerUp={e => {
            const s = drag.current;
            if (!s || !e.isPrimary) return;
            drag.current = null;
            if (
              !props.progress &&
              Math.hypot(e.clientX - s.x, e.clientY - s.y) < 5
            ) {
              const tube = model.current?.pick(e.clientX, e.clientY);
              if (tube) {
                if (inspect || props.selected === tube) zoom(!inspect);
                else onPick(tube);
              }
            }
          }}
          onPointerCancel={() => (drag.current = null)}
        />
      </div>
      <div className="tb-tools">
        <button
          className="pl-text"
          disabled={!!props.progress}
          onClick={() => zoom(!inspect)}
        >
          <ScanSearch />
          {inspect ? "Show full bench" : "Inspect vial"}
        </button>
        {mode === "3D" && <span>Drag to rotate</span>}
      </div>
    </div>
  );
}

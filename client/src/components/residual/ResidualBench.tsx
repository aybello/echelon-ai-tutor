import { useEffect, useId, useRef, useState } from "react";
import { Box, RotateCcw, RotateCw, ScanSearch } from "lucide-react";
import { supportsWebGL2 } from "@/lib/webglSupport";
import { cells, cellNames, marks, type Cell } from "@shared/residual";
import type { ResidualView, mountColorimeter } from "./colorimeter";

function Diagram({ view: v }: { view: ResidualView }) {
  const id = useId();
  return (
    <svg
      role="img"
      aria-label={
        v.inspect
          ? cellNames[v.selected] + " cell"
          : "DPD colorimeter and three labelled cells"
      }
      viewBox={v.inspect ? "0 0 180 280" : "0 0 820 380"}
    >
      <defs>
        <linearGradient id={id}>
          <stop stopColor="#5284a2" stopOpacity=".6" />
          <stop offset=".23" stopColor="#fff" stopOpacity=".92" />
          <stop offset=".65" stopColor="#d1ebf5" stopOpacity=".03" />
          <stop offset="1" stopColor="#5791b2" stopOpacity=".65" />
        </linearGradient>
        <linearGradient id={id + "case"} x2="0" y2="1">
          <stop stopColor="white" />
          <stop offset="1" stopColor="#c7dfee" />
        </linearGradient>
      </defs>
      {!v.inspect && (
        <g>
          <rect
            x="21"
            y="107"
            width="419"
            height="214"
            fill="#132e4d"
            rx="30"
          />
          <rect
            x="22"
            y="88"
            width="417"
            height="187"
            fill={"url(#" + id + "case)"}
            stroke="#bcd4e4"
            rx="26"
          />
          <rect x="43" y="25" width="108" height="100" fill="#123250" rx="20" />
          <circle
            cx="97"
            cy="73"
            r="38"
            fill="#040e1f"
            stroke="#46627d"
            strokeWidth="5"
          />
          <ellipse
            cx="97"
            cy="158"
            rx="62"
            ry="35"
            fill="#192c46"
            stroke="#819bb2"
            strokeWidth="4"
          />
          <ellipse cx="97" cy="156" rx="46" ry="25" fill="#08162c" />
          <g textAnchor="middle" fontSize="17" fontWeight="700">
            <text x="97" y="234" fill="#21416b">
              SAMPLE
            </text>
            <rect
              x="172"
              y="101"
              width="249"
              height="105"
              fill="#053046"
              rx="10"
              stroke="#102a48"
              strokeWidth="6"
            />
            <text x="296" y="132" fill="#8ee9fb">
              DPD / {v.selected.toUpperCase()}
            </text>
            <text x="297" y="185" fill="#c6fff4" fontSize="51">
              {v.progress ? "···" : v.reading} <tspan fontSize="20">mg/L</tspan>
            </text>
            <rect
              x="182"
              y="219"
              width="106"
              height="39"
              fill="#145baf"
              rx="11"
            />
            <rect
              x="304"
              y="219"
              width="106"
              height="39"
              fill="#077365"
              rx="11"
            />
            <text x="235" y="245" fill="white">
              ZERO
            </text>
            <text x="357" y="245" fill="white">
              READ
            </text>
            <text x="229" y="304" fill="white" letterSpacing="3">
              ECHELON / CL-04
            </text>
          </g>
          <rect
            x="467"
            y="280"
            width="339"
            height="41"
            rx="12"
            fill="#19395b"
          />
        </g>
      )}
      {cells.map((t, i) =>
        v.inspect && t !== v.selected ? null : (
          <g
            key={t}
            transform={
              v.inspect
                ? "translate(90,21) scale(1.05)"
                : "translate(" + (527 + 109 * i) + ",50)"
            }
          >
            <rect
              x="-39"
              y="37"
              width="78"
              height="185"
              rx="10"
              fill="#ecf8ff"
              stroke="#7098b1"
              strokeWidth="2"
            />
            <rect
              x="-36"
              y="72"
              width="72"
              height="145"
              rx="8"
              fill={v.colours[t]}
            />
            <rect
              x="-39"
              y="37"
              width="78"
              height="185"
              rx="10"
              fill={"url(#" + id + ")"}
            />
            {[0, 1, 2, 3, 4, 5].map((j) => (
              <path
                key={j}
                stroke="#365875"
                strokeWidth="2"
                d={"M32 " + (75 + j * 22) + " h-" + (j % 2 ? 8 : 12)}
              />
            ))}
            <rect
              x="-44"
              width="88"
              height="47"
              rx="7"
              fill={["#007679", "#185bae", "#a32564"][i]}
            />
            <text
              x="0"
              y="33"
              fill="white"
              textAnchor="middle"
              fontSize="26"
              fontWeight="bold"
            >
              {marks[t]}
            </text>
            {!v.inspect && (
              <text
                x="0"
                y="258"
                fill="white"
                textAnchor="middle"
                fontSize="18"
                fontWeight="bold"
              >
                {t.toUpperCase()}
              </text>
            )}
            {t === v.selected && !v.inspect && (
              <path fill="#1162ae" d="M-11 -22h22L0 -7Z" />
            )}
          </g>
        ),
      )}
    </svg>
  );
}

type Props = Pick<
  ResidualView,
  "selected" | "reading" | "colours" | "progress"
> & { onPick: (cell: Cell) => void };
export default function ResidualBench({ onPick, ...state }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null),
    model = useRef<ReturnType<typeof mountColorimeter> | null>(null);
  const [mode, setMode] = useState<"3D" | "diagram" | "loading">("loading");
  const [inspect, focus] = useState(false),
    [yaw, rotate] = useState(-0.16),
    [pitch, tilt] = useState(0.36);
  const drag = useRef<{
    x: number;
    y: number;
    yaw: number;
    pitch: number;
  } | null>(null);
  const view = { ...state, yaw, pitch, inspect: inspect && !state.progress };
  const current = useRef(view);
  useEffect(() => {
    current.current = view;
    model.current?.render(view);
  });
  useEffect(() => {
    const el = canvas.current!;
    if (!supportsWebGL2()) {
      setMode("diagram");
      return;
    }
    let alive = true;
    const resize = new ResizeObserver(() =>
      model.current?.render(current.current),
    );
    function stop() {
      alive = false;
      resize.disconnect();
      model.current?.dispose();
      model.current = null;
      el.removeEventListener("webglcontextlost", fallback);
    }
    function fallback() {
      if (alive) {
        stop();
        setMode("diagram");
      }
    }
    el.addEventListener("webglcontextlost", fallback);
    import("./colorimeter")
      .then(({ mountColorimeter }) => {
        if (!alive) return;
        model.current = mountColorimeter(el);
        resize.observe(el);
        model.current.render(current.current);
        setMode("3D");
      })
      .catch(fallback);
    return stop;
  }, []);
  const zoom = (on: boolean) => {
    focus(on);
    rotate(on ? 0 : -0.16);
    tilt(on ? 0.14 : 0.36);
  };
  useEffect(() => {
    if (state.progress && inspect) zoom(false);
  }, [!!state.progress, inspect]);
  const clamp = (a: number) => Math.min(0.7, Math.max(-0.7, a));
  return (
    <div className="jt-visual cl-visual" data-view={mode}>
      <div className="jt-toolbar">
        <span>
          <Box />
          {view.inspect
            ? cellNames[state.selected] + " cell"
            : "DPD colorimeter · CL-04"}
        </span>
        <div>
          {mode === "3D" && (
            <>
              <button
                className="pl-icon"
                aria-label="Rotate colorimeter left"
                onClick={() => rotate((a) => clamp(a - 0.22))}
              >
                <RotateCcw />
              </button>
              <button
                className="pl-icon"
                aria-label="Rotate colorimeter right"
                onClick={() => rotate((a) => clamp(a + 0.22))}
              >
                <RotateCw />
              </button>
            </>
          )}
          <button
            className="pl-icon"
            aria-label="Inspect selected cell"
            aria-pressed={inspect}
            disabled={!!state.progress}
            onClick={() => zoom(!inspect)}
          >
            <ScanSearch />
          </button>
        </div>
      </div>
      <div className="jt-stage">
        {mode !== "3D" && <Diagram view={view} />}
        <canvas
          ref={canvas}
          tabIndex={mode === "3D" ? 0 : -1}
          aria-label="Chlorine colorimeter. Rotate with the arrow keys or select a cell below."
          style={{ visibility: mode === "3D" ? "visible" : "hidden" }}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              e.preventDefault();
              rotate((a) => clamp(a + (e.key === "ArrowRight" ? 0.2 : -0.2)));
            }
          }}
          onPointerDown={(e) => {
            if (!e.isPrimary) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX, y: e.clientY, yaw, pitch };
          }}
          onPointerMove={(e) => {
            const p = drag.current;
            if (!p || !e.isPrimary) return;
            rotate(clamp(p.yaw + (p.x - e.clientX) * 0.006));
            tilt(
              Math.min(
                0.73,
                Math.max(0.04, p.pitch + (e.clientY - p.y) * 0.005),
              ),
            );
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
          onPointerUp={(e) => {
            const p = drag.current;
            if (!p || !e.isPrimary) return;
            drag.current = null;
            if (
              state.progress ||
              Math.hypot(p.x - e.clientX, p.y - e.clientY) > 5
            )
              return;
            const cell = model.current?.pick(e.clientX, e.clientY);
            if (cell) {
              if (cell === state.selected) zoom(!inspect);
              else onPick(cell);
            }
          }}
        />
      </div>
      <div className="cl-tools">
        <button
          className="pl-text"
          disabled={!!state.progress}
          onClick={() => zoom(!inspect)}
        >
          <ScanSearch />
          {inspect ? "Show full bench" : "Inspect cell"}
        </button>
        <span>
          {view.inspect
            ? {
                blank: "Unreacted sample · optical reference",
                free: "Free DPD · check the reading window",
                total: "Total DPD · includes the combined fraction",
              }[state.selected]
            : mode === "3D"
              ? "Drag to rotate"
              : "Instrument diagram"}
        </span>
      </div>
    </div>
  );
}

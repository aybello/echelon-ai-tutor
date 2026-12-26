import { useEffect, useId, useRef, useState } from "react";
import { Box, RotateCcw, RotateCw, ScanLine } from "lucide-react";
import { supportsWebGL2 } from "@/lib/webglSupport";
import { reading } from "@shared/settling";
import type { mountVessels, View } from "./vessels";

type Props = Pick<View, "samples" | "minute">;
function Elevation({
  samples,
  minute,
  focus,
}: Props & { focus: number | null }) {
  const id = useId();
  return (
    <svg
      className="sl-elevation"
      role="img"
      aria-label="Graduated cylinders showing the two current settled volumes"
      viewBox={
        focus === null
          ? "0 0 720 346"
          : focus === 0
            ? "48 4 280 342"
            : "392 4 280 342"
      }
    >
      <defs>
        <linearGradient id={id + "s"}>
          <stop stopColor="#6a391e" />
          <stop offset=".5" stopColor="#bf8241" />
          <stop offset="1" stopColor="#74421f" />
        </linearGradient>
        <linearGradient id={id + "g"}>
          <stop stopColor="#78b2cf" />
          <stop offset=".15" stopColor="#d9f6ff" />
          <stop offset=".6" stopColor="#ebfdff" />
          <stop offset="1" stopColor="#9fcedf" />
        </linearGradient>
        <pattern
          id={id + "p"}
          patternUnits="userSpaceOnUse"
          width="34"
          height="41"
        >
          <path
            d="M3 5h3m13 21h2M10 32h2m19-21h1"
            stroke="#7c4c25"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </pattern>
      </defs>
      <rect x="32" width="656" height="34" y="298" rx="9" fill="#173862" />
      <rect x="35" width="650" height="9" y="299" rx="4" fill="#9cc1dc" />
      {samples.map(({ id: key, mlss }, i) => {
        const v = reading(key, mlss, minute),
          h = v.volume * 0.233,
          f = v.float * 0.233;
        const brown = "url(#" + id + "s)",
          dots = "url(#" + id + "p)";
        return (
          <g key={i} transform={"translate(" + (i ? 532 : 188) + " 0)"}>
            <rect
              x="-109"
              y="31"
              width="218"
              height="268"
              rx="12"
              fill={"url(#" + id + "g)"}
              stroke="#678da7"
              strokeWidth="3"
            />
            <rect
              x="-105"
              y="60"
              width="210"
              height="231"
              fill={key === "pin" ? "#d8bc90" : "#99d8e9"}
              opacity=".6"
            />
            <ellipse
              cy="59"
              rx="105"
              ry="12"
              fill={f ? brown : key === "pin" ? "#d8bc90" : "#a6dcec"}
            />
            <rect x="-105" y="59" width="210" height={f} fill={brown} />
            {key === "pin" && (
              <rect x="-105" y="60" width="210" height="230" fill={dots} />
            )}
            <rect x="-105" y={292 - h} width="210" height={h} fill={brown} />
            <rect x="-105" y={292 - h} width="210" height={h} fill={dots} />
            <ellipse cy={292 - h} rx="105" ry="11" fill="#c38a4a" />
            <path d="M78 55V286" stroke="#fffa" strokeWidth="11" />
            <ellipse
              cy="33"
              rx="110"
              ry="14"
              fill="#e8f9ff"
              opacity=".85"
              stroke="#7aafca"
              strokeWidth="4"
            />
            <rect
              x="-82"
              y="49"
              width="58"
              height="249"
              fill="white"
              opacity=".82"
              rx="6"
            />
            {Array.from({ length: 21 }, (_, j) => (
              <g key={j} transform={"translate(0 " + (292 - j * 11.65) + ")"}>
                <path
                  d={j % 2 ? "M-29 0h7" : "M-40 0h18"}
                  stroke="#133b5f"
                  strokeWidth="1.7"
                />
                {j % 2 === 0 && (
                  <text
                    x="-44"
                    y="5"
                    fontSize="14"
                    fontWeight="600"
                    textAnchor="end"
                    fill="#173862"
                  >
                    {50 * j}
                  </text>
                )}
              </g>
            ))}
            <circle
              cx="22"
              cy="73"
              r="17"
              fill={i ? "#155bbc" : "#037873"}
              stroke="white"
              strokeWidth="2"
            />
            <text
              x="22"
              y="80"
              fontWeight="700"
              fontSize="21"
              textAnchor="middle"
              fill="white"
            >
              {i ? "B" : "A"}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function SettlingBench({ samples, minute }: Props) {
  const ref = useRef<HTMLCanvasElement>(null),
    engine = useRef<ReturnType<typeof mountVessels> | null>(null);
  const [mode, setMode] = useState<"load" | "3D" | "diagram">("load");
  const [yaw, turn] = useState(0.105),
    [elevation, tilt] = useState(0.222);
  const [focus, inspect] = useState<number | null>(null);
  const drag = useRef<{
    x: number;
    y: number;
    yaw: number;
    elevation: number;
  } | null>(null);
  const current = useRef<View>({ samples, minute, yaw, elevation, focus });
  useEffect(() => {
    current.current = { samples, minute, yaw, elevation, focus };
    engine.current?.render(current.current);
  }, [samples, minute, yaw, elevation, focus]);
  useEffect(() => {
    const canvas = ref.current!;
    if (!supportsWebGL2()) {
      setMode("diagram");
      return;
    }
    let alive = true;
    const observer = new ResizeObserver(() =>
      engine.current?.render(current.current)
    );
    function release() {
      observer.disconnect();
      engine.current?.dispose();
      engine.current = null;
      if (alive) setMode("diagram");
    }
    canvas.addEventListener("webglcontextlost", release);
    import("./vessels")
      .then(({ mountVessels }) => {
        if (!alive) return;
        engine.current = mountVessels(canvas);
        observer.observe(canvas);
        engine.current.render(current.current);
        setMode("3D");
      })
      .catch(release);
    return () => {
      alive = false;
      canvas.removeEventListener("webglcontextlost", release);
      release();
    };
  }, []);
  const limit = (x: number) => Math.max(-0.75, Math.min(0.75, x));
  const pitch = (x: number) => Math.max(0, Math.min(0.58, x));
  function zoom(i: number | null) {
    inspect(i);
    turn(i === null ? 0.105 : 0);
    tilt(i === null ? 0.222 : 0.035);
  }
  return (
    <div className="jt-visual sl-visual" data-view={mode}>
      <div className="jt-toolbar">
        <span>
          <Box /> {mode === "diagram" ? "Elevation" : "Settling bench"} · 2 × 1
          L
        </span>
        {mode === "3D" && (
          <div>
            <button
              aria-label="Rotate left"
              className="pl-icon"
              onClick={() => turn(a => limit(a - 0.22))}
            >
              <RotateCcw />
            </button>
            <button
              aria-label="Read at eye level"
              className="pl-icon"
              onClick={() => {
                turn(0);
                tilt(0);
              }}
            >
              <ScanLine />
            </button>
            <button
              aria-label="Rotate right"
              className="pl-icon"
              onClick={() => turn(a => limit(a + 0.22))}
            >
              <RotateCw />
            </button>
          </div>
        )}
      </div>
      <div className="jt-stage" data-focus={focus ?? "both"}>
        {mode !== "3D" && (
          <Elevation samples={samples} minute={minute} focus={focus} />
        )}
        <canvas
          ref={ref}
          aria-label="3D settling bench. Use arrow keys to rotate and inspect a cylinder below."
          tabIndex={mode === "3D" ? 0 : -1}
          style={{ visibility: mode === "3D" ? "visible" : "hidden" }}
          onPointerDown={e => {
            if (!e.isPrimary) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX, y: e.clientY, yaw, elevation };
          }}
          onPointerMove={e => {
            const s = drag.current;
            if (!s || !e.isPrimary) return;
            turn(limit(s.yaw + (s.x - e.clientX) * 0.006));
            tilt(pitch(s.elevation + (e.clientY - s.y) * 0.005));
          }}
          onPointerCancel={() => (drag.current = null)}
          onPointerUp={e => {
            const s = drag.current;
            if (!s || !e.isPrimary) return;
            drag.current = null;
            if (Math.hypot(e.clientX - s.x, e.clientY - s.y) < 5) {
              const pick = engine.current?.pick(e.clientX, e.clientY);
              if (pick != null) zoom(focus === pick ? null : pick);
            }
          }}
          onKeyDown={e => {
            if (
              !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(
                e.key
              )
            )
              return;
            e.preventDefault();
            if (e.key === "ArrowLeft" || e.key === "ArrowRight")
              turn(a => limit(a + (e.key === "ArrowLeft" ? -0.18 : 0.18)));
            else tilt(a => pitch(a + (e.key === "ArrowUp" ? 0.07 : -0.07)));
          }}
        />
      </div>
      <div className="sl-zoom" role="group" aria-label="Inspect cylinders">
        <button aria-pressed={focus === null} onClick={() => zoom(null)}>
          Both
        </button>
        {[0, 1].map(i => (
          <button key={i} aria-pressed={focus === i} onClick={() => zoom(i)}>
            Inspect {i ? "B" : "A"}
          </button>
        ))}
      </div>
    </div>
  );
}

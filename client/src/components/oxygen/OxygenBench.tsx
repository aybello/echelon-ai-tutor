import { useEffect, useId, useRef, useState } from "react";
import { Box, RotateCcw, RotateCw, ScanSearch } from "lucide-react";
import { supportsWebGL2 } from "@/lib/webglSupport";
import type { Day } from "@shared/oxygen";
import type { mountOxygen, View } from "./bench";

function Diagram({ day, value, progress, inspect }: View) {
  const id = useId();
  return (
    <svg
      viewBox="0 0 850 360"
      role="img"
      aria-label={
        inspect
          ? "Optical oxygen probe and protected sensor"
          : "Dissolved oxygen meter, probe and two archived records"
      }
    >
      <defs>
        <linearGradient id={id}>
          <stop stopColor="#529ac5" />
          <stop offset=".17" stopColor="#f3fdff" />
          <stop offset=".42" stopColor="#b0ddf5" />
          <stop offset=".8" stopColor="#8abbdc" />
          <stop offset=".88" stopColor="#e7faff" />
          <stop offset="1" stopColor="#6cadd2" />
        </linearGradient>
      </defs>
      {!inspect && (
        <g>
          <path
            d="M323 101V61C323 10 444 10 444 65"
            fill="none"
            stroke="#15334b"
            strokeWidth="12"
          />
          <rect x="35" y="99" width="342" height="207" rx="21" fill="#123560" />
          <rect
            x="31"
            y="76"
            width="350"
            height="194"
            rx="16"
            fill="#e5f1f9"
            stroke="#0a5294"
            strokeWidth="5"
          />
          <rect x="50" y="92" width="312" height="112" rx="9" fill="#123449" />
          <text x="64" y="121" fill="white" fontWeight="600" fontSize="18">
            DO / DAY {day}
          </text>
          <text x="63" y="179" fill="#68f7d4" fontWeight="700" fontSize="52">
            {progress ? "···" : (value ?? "–.–")}{" "}
            <tspan fontSize="26">mg/L</tspan>
          </text>
          <rect
            x="63"
            y="188"
            width={281 * (progress || Number(!!value))}
            height="5"
            fill="#60e6d4"
          />
          {[85, 133, 278, 326].map((x, i) => (
            <circle
              key={i}
              cx={x}
              cy="236"
              r="18"
              fill={i % 2 ? "#1267bf" : "#183c68"}
            />
          ))}
          <rect x="165" y="216" width="83" height="40" rx="7" fill="#007a76" />
          <text
            x="206"
            y="242"
            fontSize="17"
            fontWeight="bold"
            fill="white"
            textAnchor="middle"
          >
            READ
          </text>
          <text
            x="206"
            y="294"
            fontSize="15"
            letterSpacing="2"
            fill="white"
            textAnchor="middle"
          >
            ECHELON / DO–04
          </text>
          <rect x="505" y="287" width="312" height="23" rx="9" fill="#153761" />
          {[0, 5].map((d, i) => (
            <g key={d} transform={"translate(" + (587 + i * 148) + " 280)"}>
              <path
                d="M-58 0 Q-64 0 -64 -10 V-132 Q-64 -151 -39 -172 Q-27 -183 -27 -206 V-225 H27 V-206 Q27 -183 39 -172 Q64 -151 64 -132 V-10 Q64 0 58 0 Z"
                fill={"url(#" + id + ")"}
                stroke="#74adca"
                strokeWidth="3"
              />
              <rect
                x="-31"
                width="62"
                y="-239"
                height="24"
                rx="9"
                fill={i ? "#1364bb" : "#00827a"}
              />
              <rect
                x="-54"
                width="108"
                y="-124"
                height="57"
                rx="5"
                fill="white"
              />
              <text
                textAnchor="middle"
                y="-87"
                fill="#143661"
                fontWeight="bold"
                fontSize="24"
              >
                DAY {d}
              </text>
              {d === day && (
                <rect
                  x="-69"
                  width="138"
                  y={-8 - 126 * Math.sin(Math.PI * progress) ** 2}
                  height="7"
                  rx="3"
                  fill={i ? "#0877f3" : "#00977e"}
                />
              )}
            </g>
          ))}
        </g>
      )}
      <g
        transform={
          inspect ? "translate(425 28) scale(1.23)" : "translate(444 56)"
        }
      >
        <rect x="-10" width="20" height="25" rx="4" fill="#1a3553" />
        <rect x="-21" y="22" width="42" height="85" rx="8" fill="#145bad" />
        <rect x="-23" y="82" width="46" height="12" rx="3" fill="#0a334c" />
        <rect
          x="-15"
          y="107"
          width="30"
          height="93"
          fill={"url(#" + id + ")"}
        />
        <rect x="-19" y="192" width="38" height="17" rx="4" fill="#132f56" />
        <rect x="-12" y="209" width="24" height="23" fill="#007674" />
        <rect x="-10" y="228" width="20" height="4" fill="#22efcd" />
        {[-15, 0, 15].map(x => (
          <path
            key={x}
            d={"M" + x + " 207v32"}
            stroke="#0c3251"
            strokeWidth="4"
          />
        ))}
        <rect x="-19" width="38" y="237" height="5" rx="2" fill="#104372" />
      </g>
    </svg>
  );
}

type Props = Pick<View, "day" | "value" | "progress"> & {
  select: (d: Day) => void;
};
export default function OxygenBench({ select, ...props }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null),
    scene = useRef<ReturnType<typeof mountOxygen> | null>(null);
  const [live, setLive] = useState(false);
  const [inspect, setInspect] = useState(false);
  const [angle, setAngle] = useState({ yaw: -0.14, pitch: 0.23 });
  const drag = useRef<{
    x: number;
    y: number;
    yaw: number;
    pitch: number;
  } | null>(null);
  const model = { ...props, ...angle, inspect: inspect && !props.progress };
  const current = useRef<View>(model);
  useEffect(() => {
    current.current = model;
    scene.current?.render(model);
  });
  useEffect(() => {
    const element = canvas.current!;
    if (!supportsWebGL2()) return;
    let stopped = false;
    const observer = new ResizeObserver(() =>
      scene.current?.render(current.current)
    );
    function stop() {
      stopped = true;
      observer.disconnect();
      scene.current?.dispose();
      scene.current = null;
    }
    function lost() {
      stop();
      setLive(false);
    }
    element.addEventListener("webglcontextlost", lost);
    import("./bench")
      .then(({ mountOxygen }) => {
        if (stopped) return;
        scene.current = mountOxygen(element);
        observer.observe(element);
        scene.current.render(current.current);
        setLive(true);
      })
      .catch(() => {
        if (!stopped) lost();
      });
    return () => {
      element.removeEventListener("webglcontextlost", lost);
      stop();
    };
  }, []);
  const turn = (yaw: number, pitch = angle.pitch) =>
    setAngle({
      yaw: Math.max(-0.85, Math.min(0.85, yaw)),
      pitch: Math.max(-0.08, Math.min(0.57, pitch)),
    });
  function inspectProbe() {
    turn(inspect ? -0.14 : 0, inspect ? 0.23 : 0);
    setInspect(!inspect);
  }
  return (
    <div className="jt-visual ox-visual" data-view={live ? "3D" : "diagram"}>
      <div className="jt-toolbar">
        <span>
          <Box />
          {model.inspect ? "Optical DO probe" : "Oxygen meter · DO-04"}
        </span>
        <div>
          {live && (
            <>
              <button
                aria-label="Rotate oxygen meter left"
                className="pl-icon"
                onClick={() => turn(angle.yaw - 0.22)}
              >
                <RotateCcw />
              </button>
              <button
                aria-label="Rotate oxygen meter right"
                className="pl-icon"
                onClick={() => turn(angle.yaw + 0.22)}
              >
                <RotateCw />
              </button>
            </>
          )}
          <button
            className="pl-icon"
            aria-label="Inspect sensor head"
            aria-pressed={inspect}
            onClick={inspectProbe}
            disabled={!!props.progress}
          >
            <ScanSearch />
          </button>
        </div>
      </div>
      <div className="jt-stage">
        {!live && <Diagram {...model} />}
        <canvas
          ref={canvas}
          style={{ visibility: live ? "visible" : "hidden" }}
          tabIndex={live ? 0 : -1}
          aria-label="Oxygen meter. Use arrow keys to rotate. Select a record below."
          onKeyDown={e => {
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              e.preventDefault();
              turn(angle.yaw + (e.key === "ArrowLeft" ? -0.2 : 0.2));
            }
          }}
          onPointerDown={e => {
            if (!e.isPrimary) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX, y: e.clientY, ...angle };
          }}
          onPointerMove={e => {
            const d = drag.current;
            if (d && e.isPrimary)
              turn(
                d.yaw + (d.x - e.clientX) * 0.006,
                d.pitch + (e.clientY - d.y) * 0.005
              );
          }}
          onPointerUp={e => {
            const d = drag.current;
            if (!d || !e.isPrimary) return;
            drag.current = null;
            if (
              !props.progress &&
              Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5
            ) {
              const day = scene.current?.pick(e.clientX, e.clientY);
              if (day !== undefined) select(day);
            }
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
        />
        {model.inspect && (
          <>
            <div className="ox-annotation ox-apex">
              Probe body<small>Houses the optics</small>
            </div>
            <div className="ox-annotation ox-base">
              Slotted guard<small>Shields the sensing cap</small>
            </div>
          </>
        )}
      </div>
      <div className="ox-tools">
        <button
          className="pl-text"
          disabled={!!props.progress}
          onClick={inspectProbe}
        >
          <ScanSearch />
          {inspect ? "Show full bench" : "Inspect probe"}
        </button>
        {live && <span>Drag to rotate</span>}
      </div>
      {model.inspect && (
        <p className="ox-explain">
          Dissolved oxygen affects the light emitted by the sensing cap. The
          instrument translates the optical response into a concentration.
        </p>
      )}
    </div>
  );
}

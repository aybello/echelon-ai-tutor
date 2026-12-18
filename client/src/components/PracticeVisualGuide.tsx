import { useId, useState } from "react";
import { Box, ChevronDown, Pause, Play } from "lucide-react";
import type { PracticeVisual } from "../lib/practiceVisual";
import QuizBasin from "./QuizBasin";
import QuizPipeDiagram from "./QuizPipeDiagram";
import "./PracticeVisualGuide.css";

type Model = PracticeVisual["model"];

function ProcessSketch({
  model,
  moving,
}: {
  model: Exclude<Model, { kind: "detention" | "pipe" }>;
  moving: boolean;
}) {
  const [elapsed, setElapsed] = useState(50);
  if (model.kind === "removal") {
    const { before, after, unit } = model;
    return (
      <div className="pv-comparison">
        {(
          [
            ["Inlet", before],
            ["Outlet", after],
          ] as const
        ).map(([label, value]) => (
          <div key={label}>
            <span>
              {label}{" "}
              <b>
                {value} {unit}
              </b>
            </span>
            <div>
              <i style={{ width: `${(100 * value) / before}%` }} />
            </div>
          </div>
        ))}
      </div>
    );
  }
  if (model.kind === "wet-well") {
    const { inlet, outlet, volume } = model;
    const time = (volume * 1000) / ((inlet - outlet) * 60);
    return (
      <>
        <svg
          viewBox="0 0 420 206"
          role="img"
          aria-label={`Wet well with ${inlet - outlet} L/s net inflow`}
        >
          <path
            d="M95 38V181H313V38"
            stroke="#6a879e"
            fill="#fff"
            strokeWidth="8"
          />
          <rect
            x="99"
            y={177 - elapsed * 1.32}
            height={elapsed * 1.32}
            width="210"
            fill="#46b6da"
          />
          <path
            d="M32 55 H131 V72 M259 156 V78 Q259 55 280 55 H387"
            stroke="#395477"
            strokeWidth="17"
            fill="none"
          />
          <path
            d={`M32 55 H131 V${177 - elapsed * 1.32} M259 156 V78 Q259 55 280 55 H387`}
            stroke="#209eca"
            strokeWidth="8"
            fill="none"
          />
          <path
            d="M32 55 H131 V72 M259 156 V78 Q259 55 280 55 H387"
            stroke="#abf2fc"
            strokeWidth="3"
            strokeDasharray="10 14"
            fill="none"
            className={moving ? "pv-stream" : undefined}
          />
          <circle
            cx="259"
            cy="156"
            r="17"
            fill="#27527e"
            stroke="#162d4c"
            strokeWidth="3"
          />
          <path d="M251 151L261 164 267 148Z" fill="#e4f7fd" />
          <g textAnchor="middle">
            <text x="80" y="28">
              In · {inlet} L/s
            </text>
            <text x="339" y="28">
              Out · {outlet} L/s
            </text>
            <text
              x="193"
              y="121"
              style={{ paintOrder: "stroke", stroke: "white", strokeWidth: 5 }}
            >
              {+((volume * elapsed) / 100).toFixed(2)} m³
            </text>
          </g>
        </svg>
        <label className="pv-angle">
          Elapsed {+((time * elapsed) / 100).toFixed(1)} min
          <input
            type="range"
            min={0}
            max={100}
            value={elapsed}
            aria-valuetext={elapsed + "% of usable volume"}
            onChange={e => setElapsed(+e.currentTarget.value)}
          />
        </label>
      </>
    );
  }
  if (model.kind === "filter") {
    return (
      <svg
        viewBox="0 0 420 215"
        role="img"
        aria-label={`${model.flow} cubic metres per hour across ${model.area} square metres`}
      >
        <text x="210" y="25" textAnchor="middle">
          Flow · {model.flow} m³/h
        </text>
        <path
          d="M50 123L140 80 370 108 280 151Z"
          fill="#86d6eb"
          stroke="#0f79a4"
        />
        <path d="M50 123V150L280 181V151Z" fill="#b99a74" />
        <path d="M280 151V181L370 138V108Z" fill="#957457" />
        <path
          d="M50 151L280 182 370 139"
          stroke="#495f78"
          strokeWidth="6"
          fill="none"
        />
        {[0, 1, 2, 3, 4].map(n => (
          <g key={n} transform={`translate(${113 + n * 48} ${42 + n * 6})`}>
            <path
              d="M0 0V66"
              stroke="#126f9e"
              strokeWidth="3"
              strokeDasharray="9 5"
              className={moving ? "pv-stream" : undefined}
            />
            <path d="M-7 58L0 69 7 58Z" fill="#126f9e" />
          </g>
        ))}
        <text x="210" y="209" textAnchor="middle">
          Filter area · {model.area} m²
        </text>
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 420 218"
      role="img"
      aria-label={`Chemical dose ${model.dose} mg/L enters a flow of ${model.flow} ML per day`}
    >
      <rect x="23" y="127" width="374" height="55" rx="4" fill="#486781" />
      <rect x="23" y="135" width="374" height="39" fill="#78d1e6" />
      <path
        d="M23 154H397"
        stroke="#f4feff"
        strokeWidth="5"
        strokeDasharray="20 14"
        className={moving ? "pv-stream" : undefined}
      />
      <rect
        x="123"
        y="28"
        width="76"
        height="64"
        rx="11"
        fill="#fff"
        stroke="#526b8a"
        strokeWidth="4"
      />
      <rect x="128" y="53" width="66" height="34" rx="6" fill="#edb14f" />
      <path d="M161 92V147" stroke="#405470" strokeWidth="12" />
      <path
        d="M161 92V147"
        stroke="#fac56d"
        strokeDasharray="5 4"
        strokeWidth="6"
        className={moving ? "pv-stream" : undefined}
      />
      {Array.from({ length: 18 }, (_, i) => (
        <circle
          key={i}
          cx={172 + i * 12}
          cy={154 + Math.sin(i * 2) * Math.min(13, i)}
          r="3.8"
          fill="#b5680b"
        />
      ))}
      <text x="220" y="50">
        Dose
      </text>
      <text x="220" y="74">
        {model.dose} mg/L
      </text>
      <text x="210" y="209" textAnchor="middle">
        Water flow · {model.flow} ML/d
      </text>
    </svg>
  );
}

export default function PracticeVisualGuide({
  visual,
}: {
  visual: PracticeVisual;
}) {
  const { model, title, equation, explanation, answer } = visual;
  const supportsFlow = model.kind !== "pipe" || model.flow != null;
  const [open, setOpen] = useState(false);
  const [moving, setMoving] = useState(false);
  const id = useId();
  return (
    <section className="pv-guide">
      <button
        type="button"
        className="pv-toggle"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          setOpen(!open);
          if (!open)
            setMoving(
              !window.matchMedia("(prefers-reduced-motion: reduce)").matches
            );
        }}
      >
        <Box size={19} />
        {open ? "Hide diagram" : "Explore diagram"} · {title}
        <ChevronDown size={17} />
      </button>
      <div id={id} hidden={!open}>
        {open && (
          <>
            <div className="pv-graphics">
              {model.kind === "detention" ? (
                <QuizBasin model={model} moving={moving} />
              ) : model.kind === "pipe" ? (
                <QuizPipeDiagram {...model} moving={moving} />
              ) : (
                <ProcessSketch model={model} moving={moving} />
              )}
            </div>
            {model.kind !== "removal" && (
              <div className="pv-caption">
                <span>Schematic · not to scale</span>
                {supportsFlow && (
                  <button type="button" onClick={() => setMoving(!moving)}>
                    {moving ? <Pause size={14} /> : <Play size={14} />}
                    {moving ? "Pause flow" : "Play flow"}
                  </button>
                )}
              </div>
            )}
            <div className="pv-interpret">
              {model.kind === "detention" && (
                <div className="pv-data">
                  <span>
                    Volume <b>{model.volume}</b>
                  </span>
                  <span>
                    Flow <b>{model.flow}</b>
                  </span>
                </div>
              )}
              <p>{explanation}</p>
              <div className="pv-equation">
                {equation}
                {!equation.endsWith(answer) && (
                  <>
                    {" "}
                    ≈ <b>{answer}</b>
                  </>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

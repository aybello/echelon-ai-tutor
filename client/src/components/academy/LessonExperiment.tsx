import { useState } from "react";
import { ArrowRight, SlidersHorizontal } from "lucide-react";
import { experiments, type Graphic } from "./lessonExperiments";
import "./LessonExperiment.css";

const number = new Intl.NumberFormat("en-CA", { maximumFractionDigits: 2 });
const percent = (n: number, max: number) => (100 * n) / max + "%";

function Plot({ graphic: g }: { graphic: Graphic }) {
  switch (g.kind) {
    case "bars":
      return (
        <div className="experiment-bars">
          {g.values.map(([name, value]) => (
            <div key={name}>
              <span>{name}</span>
              <b>
                {number.format(value)} {g.unit}
              </b>
              <i aria-hidden>
                <span style={{ width: percent(value, g.max) }} />
              </i>
            </div>
          ))}
        </div>
      );
    case "parts":
      return (
        <div className="experiment-parts">
          <div className="experiment-stack" aria-hidden>
            {g.values.map(([name, value]) => (
              <i key={name} style={{ width: percent(value, g.max) }} />
            ))}
          </div>
          <dl>
            {g.values.map(([name, value]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>
                  {number.format(value)} {g.unit}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      );
    case "handoff":
      return (
        <ol className="experiment-chain">
          {g.steps.map((step, i) => (
            <li key={step}>
              {i > 0 && <ArrowRight size={17} aria-hidden />}
              <span>{step}</span>
            </li>
          ))}
        </ol>
      );
    case "vessels":
      return (
        <div className="experiment-vessels">
          {[g.left, g.right].map(([name, value]) => (
            <div key={name}>
              <div aria-hidden className={g.unit === "mL" ? "is-cylinder" : ""}>
                <i style={{ height: percent(value, g.capacity) }} />
              </div>
              <span>{name}</span>
              <b>
                {number.format(value)} {g.unit}
              </b>
            </div>
          ))}
        </div>
      );
    case "air":
      return (
        <svg
          viewBox="0 0 320 168"
          role="img"
          aria-label={
            g.alternate
              ? "Upper, middle and lower samples include the illustrated gas pocket at the bottom."
              : "A sample near the opening misses an illustrated gas pocket at the bottom."
          }
        >
          <path
            d="M26 15H77 M105 15H161V151H26V15"
            stroke="#436079"
            strokeWidth="4"
            fill="#e5f2f8"
          />
          <path d="M28 100Q65 130 105 107T159 106V149H28Z" fill="#fdc681" />
          <path
            d={g.alternate ? "M91 0V128" : "M91 0V37"}
            stroke="#245786"
            strokeWidth="2"
            strokeDasharray="4 3"
          />
          {[37, 80, 128].map((y, i) => (
            <g key={y}>
              <path
                d={`M100 ${y}H189`}
                stroke="#7391aa"
                strokeDasharray="3 3"
              />
              <circle
                cx="91"
                cy={y}
                r="7"
                stroke="#135382"
                strokeWidth="2"
                fill={i === 0 || g.alternate ? "#135382" : "white"}
              />
              <text x="197" y={y + 4}>
                {["Opening", "Middle", "Lower area"][i]}
              </text>
            </g>
          ))}
          <text x="197" y="150" fill="#994200">
            Gas pocket
          </text>
        </svg>
      );
    case "circle":
      return (
        <svg
          viewBox="0 0 320 164"
          role="img"
          aria-label={
            g.alternate
              ? "The assumed tank is twice the diameter and four times the area of the actual tank."
              : "A 44 foot diameter spans two 22 foot radii."
          }
        >
          {[72, 240].map((x, i) => {
            const r = i && g.alternate ? 61 : 30.5;
            return (
              <g key={x}>
                <circle
                  cx={x}
                  cy="68"
                  r={r}
                  fill={i ? "#d1efe9" : "#e4effd"}
                  stroke={i ? "#077561" : "#1b569b"}
                  strokeWidth="2"
                />
                <path
                  d={`M${x - r} 68h${r * 2}`}
                  stroke="#23425a"
                  strokeDasharray="3 2"
                />
                <circle cx={x} cy="68" r="3" fill="#23425a" />
                <text x={x} y="60" textAnchor="middle">
                  {i && g.alternate ? 88 : 44} ft
                </text>
                <text x={x} y="152" textAnchor="middle">
                  {i ? "Implied tank" : "Actual tank"}
                </text>
              </g>
            );
          })}
        </svg>
      );
    case "surge":
      return (
        <svg
          viewBox="0 0 320 154"
          role="img"
          aria-label={
            g.alternate
              ? "Abrupt velocity change produces a large pressure spike and decaying oscillations."
              : "Gradual velocity change produces a smaller pressure variation."
          }
        >
          <path d="M18 12V122H306" fill="none" stroke="#7a91a2" />
          <text x="28" y="24">
            Pressure
          </text>
          <text x="267" y="144">
            Time
          </text>
          <path d="M18 68H306" stroke="#94a9bc" strokeDasharray="4 4" />
          <path
            d={
              g.alternate
                ? "M18 68H90Q106 -44 126 68T162 68T198 68Q215 96 234 68T270 68Q289 76 306 68"
                : "M18 68H90Q130 44 166 68T240 68Q272 61 306 68"
            }
            fill="none"
            stroke="#007866"
            strokeWidth="3"
          />
        </svg>
      );
    case "lookup": {
      const x = g.alternate ? 193 : 281,
        y = g.alternate ? 70 : 28;
      return (
        <svg
          viewBox="0 0 320 173"
          role="img"
          aria-label={
            g.alternate
              ? "At pH 7.6 interpolate between 88 and 105 to obtain 91.4 milligram minutes per litre."
              : "At pH 7.6 the next higher entry is pH 8.0, requiring 105 milligram minutes per litre."
          }
        >
          <text x="8" y="14">
            Required CT · mg·min/L
          </text>
          <path d="M57 21V127H301" stroke="#7a91a2" fill="none" />
          {[
            ["73", 126],
            ["88", 80],
            ["105", 28],
          ].map(([n, y]) => (
            <g key={n}>
              <path d={`M56 ${y}H300`} stroke="#bbcce0" strokeDasharray="4 3" />
              <text x="44" y={Number(y) + 4} textAnchor="end">
                {n}
              </text>
            </g>
          ))}
          <path
            d="M61 126L171 80L281 28"
            stroke="#165c9e"
            strokeWidth="2.5"
            fill="none"
          />
          {["7.0", "7.5", "8.0"].map((v, i) => (
            <g key={v}>
              <circle
                cx={61 + i * 110}
                cy={[126, 80, 28][i]}
                r="4"
                fill="#165c9e"
              />
              <text x={61 + i * 110} y="150" textAnchor="middle">
                {v}
              </text>
            </g>
          ))}
          <path
            d={`M193 127V${y}H${x}`}
            stroke="#a44210"
            strokeWidth="2"
            strokeDasharray="4 3"
            fill="none"
          />
          <circle cx={x} cy={y} r="5" fill="#a44210" />
          <text x={g.alternate ? 166 : 232} y={y - 9} fill="#a44210">
            {g.alternate ? "91.4" : "105"}
          </text>
          <text x="12" y="150">
            pH
          </text>
          <text x="200" y="166" fill="#a44210">
            7.6
          </text>
        </svg>
      );
    }
  }
}

export function LessonExperiment({ slideId }: { slideId: string }) {
  const [choice, setChoice] = useState(0);
  const example = experiments[slideId];
  if (!example) return null;
  const { graphic, result, detail } = example.read(choice);
  return (
    <figure className="lesson-experiment" aria-labelledby="experiment-heading">
      <div className="experiment-heading">
        <span>
          <SlidersHorizontal aria-hidden size={15} /> Try the example
        </span>
        <h2 id="experiment-heading">{example.title}</h2>
        <p>{example.premise}</p>
      </div>
      <div
        className="experiment-options"
        role="group"
        aria-label={example.title}
      >
        {example.choices.map((text, i) => (
          <button
            type="button"
            key={text}
            aria-pressed={choice === i}
            onClick={() => setChoice(i)}
          >
            {text}
          </button>
        ))}
      </div>
      <div className="experiment-plot">
        <Plot graphic={graphic} />
      </div>
      <figcaption aria-live="polite" aria-atomic="true">
        <strong>{result}</strong>
        {detail}
      </figcaption>
    </figure>
  );
}

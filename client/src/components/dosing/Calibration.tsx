import { useId, useState } from "react";
import {
  ArrowLeft,
  FastForward,
  Pause,
  Play,
  RotateCcw,
  Timer,
} from "lucide-react";
import { calculate, drawdown, products, type Settings } from "@shared/dosing";
import { litresPerGallon as GALLON_LITRES } from "@shared/dosingUnits";
import "./Calibration.css";

type Props = {
  s: Settings;
  us: boolean;
  elapsed: number;
  run: boolean;
  update: (seconds: number, running: boolean) => void;
  close: () => void;
};

const START = 1800;
const DURATION = 60;

function Column({ remaining }: { remaining: number }) {
  const id = useId();
  const y = 192 - remaining * 0.085;
  return (
    <svg className="dc-scale" aria-hidden="true" viewBox="0 0 120 213">
      <defs>
        <linearGradient id={id} x1="0" x2="1">
          <stop offset="0%" stopColor="#de8600" />
          <stop offset="45%" stopColor="#ffce51" />
          <stop offset="100%" stopColor="#f7a91f" />
        </linearGradient>
      </defs>
      <rect
        x="61"
        y="11"
        width="44"
        height="190"
        rx="7"
        fill="#152f49"
        stroke="#9cd7ed"
        strokeWidth="1.5"
      />
      <rect
        x="64"
        y={y}
        width="38"
        height={192 - y}
        fill={"url(#" + id + ")"}
      />
      <ellipse cx="83" cy={y} rx="19" ry="2.4" fill="#ffe8a7" />
      <rect
        x="68"
        y="22"
        width="3"
        height="170"
        rx="1.5"
        fill="#fff"
        opacity=".32"
      />
      {Array.from({ length: 21 }, (_, i) => {
        const major = i % 5 === 0;
        const h = 192 - i * 8.5;
        return (
          <g key={i}>
            <path
              d={`M${major ? 43 : 51} ${h} H61`}
              stroke={major ? "#e7f8ff" : "#8cb9dc"}
              strokeWidth={major ? 1.5 : 1}
            />
            {major && (
              <text
                x="38"
                y={h + 4}
                textAnchor="end"
                fontSize="11"
                fill="#d6e8fc"
              >
                {i * 100}
              </text>
            )}
          </g>
        );
      })}
      <path
        d="M45 39 H109"
        stroke="#e2faf9"
        strokeWidth="1.4"
        strokeDasharray="3 3"
      />
      <path d={`M103 ${y} l12 -5 v10 z`} fill="#64eee1" />
      {[5, 197].map(h => (
        <g key={h}>
          <rect x="56" y={h} width="54" height="11" rx="3" fill="#8fb0cd" />
          <rect
            x="58"
            y={h + 1.5}
            width="50"
            height="2"
            rx="1"
            fill="#d6e9f4"
          />
        </g>
      ))}
    </svg>
  );
}

function Challenge({
  s,
  us,
  end,
  commanded,
}: Pick<Props, "s" | "us"> & { end: number; commanded: number }) {
  const [input, setInput] = useState("");
  const [feedback, respond] = useState<
    "invalid" | "retry" | "correct" | "solution" | null
  >(null);
  const id = useId();
  const measured = drawdown(START, end, DURATION);
  if (measured === null) return null;
  const explain = feedback === "correct" || feedback === "solution";
  const hint =
    commanded === 0
      ? s.fault === "empty" || s.fill === 0
        ? "The empty tank inhibits the pump. A stopped pump cannot verify capacity."
        : "The command is zero. No drawdown is expected, so this run cannot verify capacity."
      : s.fault === "weak"
        ? "Volume matches the command. The stock is 25% weaker, so each litre delivers less active mass."
        : s.fault === "air"
          ? "Air in the simulated head reduces liquid delivery to 35% of the command. The pump can cycle with little drawdown."
          : s.fault === "block"
            ? "No drawdown despite a positive command. The blocked line also shows high pressure in this simulation."
            : "Drawdown matches the command. A volume check alone cannot verify stock strength or treatment performance.";
  return (
    <form
      className="dc-challenge"
      noValidate
      onSubmit={event => {
        event.preventDefault();
        const text = input.trim().replace(",", ".");
        const answer = Number(text);
        if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text) || !Number.isFinite(answer))
          respond("invalid");
        else
          respond(
            Math.abs(answer - Number(measured.toFixed(2))) < 0.000001
              ? "correct"
              : "retry"
          );
      }}
    >
      <label htmlFor={id}>Measured feed (L/h)</label>
      <div className="dc-answer">
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0.00"
          value={input}
          aria-describedby={id + "-help"}
          aria-invalid={feedback === "invalid" || feedback === "retry"}
          onChange={event => {
            setInput(event.target.value);
            respond(null);
          }}
        />
        <button type="submit" className="pl-primary">
          Check
        </button>
      </div>
      <div id={id + "-help"} role="status">
        {explain ? (
          <div className="dc-feedback">
            <b>{feedback === "correct" ? "Correct" : "Worked solution"}</b>
            <div>
              ({START} − {end.toFixed(2)}) ÷ 60 × 3.6 ={" "}
              <strong>{measured.toFixed(2)} L/h</strong>
              {us &&
                " (" + (measured / GALLON_LITRES).toFixed(3) + " US gal/h)"}
            </div>
            <p>{hint}</p>
          </div>
        ) : (
          <>
            <p className={feedback ? "dc-error" : undefined}>
              {feedback === "invalid"
                ? "Enter zero or a positive decimal number in L/h."
                : feedback === "retry"
                  ? "Try again. Subtract the final volume from 1800 mL, then multiply the difference by 0.06 for this one-minute run."
                  : "Use the volume drawn in mL ÷ seconds × 3.6. Round to two decimal places."}
            </p>
            <button
              type="button"
              className="pl-text"
              onClick={() => respond("solution")}
            >
              Show solution
            </button>
          </>
        )}
      </div>
    </form>
  );
}

export default function Calibration({
  s,
  us,
  elapsed,
  run,
  update,
  close,
}: Props) {
  const { feed, speed } = calculate(s);
  const time = Math.min(DURATION, Math.max(0, elapsed));
  const done = time === DURATION;
  const capacity = products[s.chemical].capacity;
  const commanded = (capacity * speed) / 100;
  // Display and grade against the same readings. A 60 s test at the
  // largest preset (100 L/h) draws 1,666.67 mL, within the column.
  const remaining = Number((START - (feed * time) / 3.6).toFixed(2));
  return (
    <section className="pl-card dose-cal" aria-label="Pump calibration">
      <div className="dc-heading">
        <h2>Calibration</h2>
        <button type="button" className="pl-text" onClick={close}>
          <ArrowLeft aria-hidden />
          Back to controls
        </button>
      </div>
      <div className="dc-gauge">
        <Column remaining={remaining} />
        <div className="dc-readout">
          <span className="dc-caption">Column volume</span>
          <div className="dc-volume">
            <strong className="dc-current">{remaining.toFixed(2)}</strong> mL
          </div>
          <span>Start · 1800 mL</span>
          <div className="dc-clock">
            <span>
              <Timer aria-hidden />
              {time} / 60 s
            </span>
            <b>{done ? "Done" : run ? "10×" : time ? "Paused" : "Ready"}</b>
          </div>
          <progress
            className="dc-progress"
            value={time}
            max={DURATION}
            aria-label="Calibration time in seconds"
          />
          <span>Drawn · {(START - remaining).toFixed(2)} mL</span>
          <span className="sr-only" aria-live="polite">
            {done
              ? "Test complete. " +
                remaining.toFixed(2) +
                " mL remaining. Enter the measured feed below."
              : ""}
          </span>
        </div>
      </div>
      <div className="dc-buttons">
        <button
          className="pl-primary"
          type="button"
          disabled={done}
          onClick={() => update(time, !run)}
        >
          {run && !done ? <Pause aria-hidden /> : <Play aria-hidden />}
          {done ? "Finished" : run ? "Pause" : time ? "Continue" : "Start"}
        </button>
        <button
          type="button"
          className="pl-icon"
          aria-label="Advance ten seconds"
          disabled={done}
          onClick={() => update(Math.min(DURATION, time + 10), false)}
        >
          <FastForward aria-hidden />
          +10 s
        </button>
        <button
          type="button"
          className="pl-icon"
          aria-label="Reset calibration"
          title="Reset calibration"
          onClick={() => update(0, false)}
        >
          <RotateCcw aria-hidden />
        </button>
      </div>
      <div className="dc-command">
        <span>Commanded feed</span>
        <strong>{commanded.toFixed(2)} L/h</strong>
        <small>
          {capacity} L/h capacity × {Number(speed.toFixed(2))}% speed
          {us && " · " + (commanded / GALLON_LITRES).toFixed(3) + " US gal/h"}
        </small>
      </div>
      {done ? (
        <Challenge
          key={[s.chemical, s.fault, commanded, remaining].join("_")}
          s={s}
          us={us}
          end={remaining}
          commanded={commanded}
        />
      ) : (
        <div className="dc-instructions">
          <h3>Verify the pump output</h3>
          <p>
            Watch the column for 60 simulated seconds at 10× speed. Use the
            volume drawn to calculate the measured feed in L/h.
          </p>
          <p>
            <b>Feed rate</b> = mL drawn ÷ seconds × 3.6
          </p>
        </div>
      )}
      <small className="dc-foot">Simulated column exercise only.</small>
    </section>
  );
}

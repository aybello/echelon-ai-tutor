import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, CircleCheck, RotateCcw } from "lucide-react";
import {
  calculate,
  defaults,
  products,
  type Chemical,
  type Fault,
} from "@shared/dosing";
import { units, litresPerGallon } from "@shared/dosingUnits";
import "./Cases.css";

type Incident = Exclude<Fault, "normal">;
type Decision = {
  evidence: string;
  readings: string[];
  ask: string;
  options: [string, string, string];
  best: 0 | 1 | 2;
  reason: string;
};
type FeedCase = {
  fault: Incident;
  name: string;
  tasks: [Decision, Decision];
  observe: string;
};

// A case is a recorded trial at the product preset. Edits to the live
// controls must never change the answer to a question already in progress.
function examples(chemical: Chemical, us: boolean): FeedCase[] {
  const start = defaults(chemical);
  const reference = calculate(start);
  const trial = (fault: Incident) => calculate({ ...start, fault });
  const air = trial("air");
  const block = trial("block");
  const weak = trial("weak");
  const empty = trial("empty");
  const rate = (x: number) =>
    us ? (x / litresPerGallon).toFixed(3) + " US gal/h" : x.toFixed(3) + " L/h";
  const pressure = units(us).pressure;
  const dose = (x: number) => Number(x.toFixed(3)) + " mg/L";
  const speed = (x: number) => Number(x.toFixed(1)) + "%";
  const fraction = (x: number) => Math.round((100 * x) / start.dose);
  const water = us
    ? (start.flow / (litresPerGallon * 1000)).toFixed(3) + " US MGD"
    : start.flow.toLocaleString("en-CA") + " m³/day";
  const full = "Expected " + rate(reference.feed);
  const gauge = "Normal " + pressure(reference.pressure);

  return [
    {
      fault: "air",
      name: "A short drawdown",
      tasks: [
        {
          evidence:
            "A timed column check shows less drawdown than usual. The pump is cycling at its usual speed. Water flow and stock strength are unchanged.",
          readings: [
            full,
            "Measured " + rate(air.feed),
            "Speed " + speed(air.speed),
          ],
          ask: "Approximately how much of the expected liquid delivery is missing?",
          options: ["35%", "65%", "46%"],
          best: 1,
          reason:
            "The measured rate divided by the expected rate is about 0.35. The other 65% is missing. A speed display alone cannot confirm how much liquid moves on each stroke.",
        },
        {
          evidence:
            "The recorded suction view shows gas pockets. The discharge pressure is lower than usual and the day tank contains liquid.",
          readings: [
            gauge,
            "Gauge " + pressure(air.pressure),
            "Tank " + speed(start.fill),
          ],
          ask: "Which mechanism best explains the short drawdown?",
          options: [
            "A blocked injection point raises pressure in the feed line",
            "A weaker solution reduces the mass in each litre delivered",
            "Trapped gas compresses and expands during the pump strokes",
          ],
          best: 2,
          reason:
            "A stroke can compress gas instead of displacing a full volume of liquid. This explains both low delivery and low pressure. A weaker stock by itself would leave the drawdown unchanged in this model.",
        },
      ],
      observe:
        "Compare speed and liquid feed. At unchanged strength and water flow, the dose falls to " +
        dose(air.delivered) +
        ", about " +
        fraction(air.delivered) +
        "% of its target.",
    },
    {
      fault: "block",
      name: "Pressure climbs",
      tasks: [
        {
          evidence:
            "A high-pressure alarm appears at the discharge gauge. The main is still carrying water and the product tank level is well above empty.",
          readings: [
            gauge,
            "Gauge " + pressure(block.pressure),
            "Feed " + rate(block.feed),
          ],
          ask: "Where does the evidence point first?",
          options: [
            "A restriction downstream of the discharge gauge",
            "Gas pockets on the low-pressure side of the pump",
            "An unexpected reduction in the strength of the solution",
          ],
          best: 0,
          reason:
            "An obstruction can trap pressure upstream while preventing delivery. The gauge and flow readings support that diagnosis. They cannot identify the exact point of blockage.",
        },
        {
          evidence:
            "The recorded display still shows a positive drive speed. A second measurement at the injection point confirms no product passed into the main during this interval.",
          readings: [
            "Speed " + speed(block.speed),
            "Water " + water,
            "Target " + dose(start.dose),
          ],
          ask: "Which quantity belongs in the mass balance for this interval?",
          options: [
            "The target dose because the drive still shows motion",
            "A dose above target because pressure has increased",
            "Zero added dose because no product entered the water",
          ],
          best: 2,
          reason:
            "Applied dose depends on the mass that actually reaches the stream. The reading at the injection point establishes zero new addition. Material already in the water can still appear in downstream samples.",
        },
      ],
      observe:
        "Find the gauge and the quill. Compare the requested feed with the actual delivery under a high-pressure alarm.",
    },
    {
      fault: "weak",
      name: "The volume checks out",
      tasks: [
        {
          evidence:
            "A mass balance shows a shortfall even though the pump passes the timed volume check. Water flow is steady and the pressure is normal.",
          readings: [
            full,
            "Measured " + rate(weak.feed),
            "Gauge " + pressure(weak.pressure),
          ],
          ask: "Which evidence would resolve how much active material the measured volume carries?",
          options: [
            "A second indication of pump drive speed",
            "An independent assay of active material per litre of stock",
            "The nominal storage capacity of the day tank",
          ],
          best: 1,
          reason:
            "The volume check gives litres or gallons per hour. An assay on the same basis as the target converts that volume into the mass of active material delivered per hour.",
        },
        {
          evidence:
            "The assay finds 75% of the expected active material in each litre. The controller still calculates feed from the original stock strength.",
          readings: [
            "Target " + dose(start.dose),
            "Water " + water,
            "Feed " + rate(weak.feed),
          ],
          ask: "What added dose does this combination produce?",
          options: [
            dose(weak.delivered),
            dose(start.dose / 0.75),
            dose(start.dose * 0.25),
          ],
          best: 0,
          reason:
            "The stock carries three quarters of the expected active mass at the same liquid rate. Multiply " +
            dose(start.dose) +
            " by 0.75 to get " +
            dose(weak.delivered) +
            ". The remaining quarter is the shortfall.",
        },
      ],
      observe:
        "Compare expected and actual dose while the liquid feed rates agree. A normal volume check can coexist with a strength error.",
    },
    {
      fault: "empty",
      name: "The pump goes quiet",
      tasks: [
        {
          evidence:
            "The water meter remains active and the target dose is positive. Both pump speed and measured chemical feed drop to zero.",
          readings: [
            "Water " + water,
            "Speed " + speed(empty.speed),
            "Feed " + rate(empty.feed),
          ],
          ask: "Which record would best distinguish a supply stop from a blocked discharge?",
          options: [
            "The target dose and the name of the selected product",
            "The rated pump capacity and the previous speed setting",
            "The tank inventory and the discharge pressure at the stop",
          ],
          best: 2,
          reason:
            "Inventory shows whether the pump has any stock to draw. Pressure distinguishes a stopped pump with an exhausted supply from a pressurised restriction in this simulator.",
        },
        {
          evidence:
            "The independent inventory check confirms an empty tank. The station inhibits the pump, but the demand calculation still shows a positive rate.",
          readings: [
            "Tank 0%",
            "Gauge " + pressure(empty.pressure),
            "Required " + rate(empty.required),
          ],
          ask: "Why does the required rate stay positive?",
          options: [
            "A positive rate proves the column is still supplying stock",
            "Water flow and target still define a requirement the pump cannot meet",
            "The rate shows how much product remains in the tank",
          ],
          best: 1,
          reason:
            "The calculation uses the water flow, target and declared stock properties. Availability determines whether the pump can deliver that rate. Here the applied dose is " +
            dose(empty.delivered) +
            ".",
        },
      ],
      observe:
        "Compare the nonzero feed requirement with the stopped pump. In the blocked case, the same zero delivery occurs with much higher pressure.",
    },
  ];
}

function saved(key: string): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(value)
      ? value.filter(item => ["air", "block", "weak", "empty"].includes(item))
      : [];
  } catch {
    return [];
  }
}

export default function Cases({
  chemical,
  us,
  load,
}: {
  chemical: Chemical;
  us: boolean;
  load: (fault: Incident) => void;
}) {
  const cases = useMemo(() => examples(chemical, us), [chemical, us]);
  const key = "echelon_feed_cases_v1_" + chemical;
  const [reviewed, complete] = useState(() => saved(key));
  const [selected, select] = useState<number | null>(null);
  const [stage, setStage] = useState(0);
  const [answers, record] = useState<number[]>([]);
  const title = useRef<HTMLHeadingElement>(null);
  const advanceButton = useRef<HTMLButtonElement>(null);
  const move = useRef(false);
  const current = selected === null ? undefined : cases[selected];
  const task = current?.tasks[stage];
  const answer = answers[stage];

  useEffect(() => {
    if (move.current) {
      title.current?.focus({ preventScroll: true });
      title.current?.scrollIntoView({ block: "start" });
      move.current = false;
    } else if (answer !== undefined) {
      advanceButton.current?.focus({ preventScroll: true });
      advanceButton.current?.scrollIntoView({ block: "nearest" });
    }
  }, [selected, stage, answer]);

  function open(index: number | null) {
    move.current = true;
    select(index);
    setStage(0);
    record([]);
  }

  function next() {
    if (!current || answer === undefined) return;
    if (stage === 1) {
      const seen = [...new Set([...saved(key), ...reviewed, current.fault])];
      complete(seen);
      try {
        localStorage.setItem(key, JSON.stringify(seen));
      } catch {
        // The learner can still review all four cases in this session.
      }
    }
    move.current = true;
    setStage(stage + 1);
  }

  return (
    <div className="dose-cases">
      {!current || selected === null ? (
        <section className="pl-card pl-scenarios">
          <div className="pl-row">
            <h2 ref={title} tabIndex={-1}>
              Investigate a feed fault
            </h2>
            <span className="pl-count">
              {products[chemical].name} ·{" "}
              {cases.filter(c => reviewed.includes(c.fault)).length} / 4
              reviewed
            </span>
          </div>
          <p>
            Make two decisions using recorded readings from the{" "}
            {products[chemical].name.toLowerCase()} preset. Then replay the
            fault at the station.
          </p>
          <div>
            {cases.map((item, i) => (
              <button key={item.fault} type="button" onClick={() => open(i)}>
                <small>Case 0{i + 1}</small>
                <strong>{item.name}</strong>
                <span>
                  {reviewed.includes(item.fault) ? (
                    <>
                      Reviewed <CircleCheck aria-hidden />
                    </>
                  ) : (
                    <>
                      Investigate <ArrowRight aria-hidden />
                    </>
                  )}
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : (
        <section className="pl-card pl-lesson pl-case">
          <div className="pl-row">
            <span className="pl-tag">
              {products[chemical].name} · Case 0{selected + 1} ·{" "}
              {stage === 2 ? "Review" : "Decision " + (stage + 1) + " of 2"}
            </span>
            <button
              type="button"
              className="pl-text"
              onClick={() => open(null)}
            >
              All cases
            </button>
          </div>
          <h2 ref={title} tabIndex={-1}>
            {current.name}
          </h2>
          {task ? (
            <>
              <p>{task.evidence}</p>
              <div className="pl-signals">
                {task.readings.map(reading => (
                  <span key={reading}>{reading}</span>
                ))}
              </div>
              <fieldset key={stage}>
                <legend>{task.ask}</legend>
                {task.options.map((option, i) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => record([...answers, i])}
                    disabled={answer !== undefined}
                    className={
                      answer === undefined
                        ? ""
                        : i === task.best
                          ? "right"
                          : i === answer
                            ? "wrong"
                            : ""
                    }
                  >
                    <strong>{String.fromCharCode(65 + i)}</strong>
                    {option}
                  </button>
                ))}
              </fieldset>
              <div role="status">
                {answer !== undefined && (
                  <div className="pl-note">
                    <b>
                      {answer === task.best ? "Correct" : "Review this choice"}
                    </b>
                    {answer !== task.best && (
                      <p>Best answer · {task.options[task.best]}</p>
                    )}
                    {task.reason}
                  </div>
                )}
              </div>
              {answer !== undefined && (
                <button
                  type="button"
                  className="pl-primary"
                  ref={advanceButton}
                  onClick={next}
                >
                  {stage === 0 ? "Next reading" : "Review case"}
                  <ArrowRight aria-hidden />
                </button>
              )}
            </>
          ) : (
            <>
              <p>
                {current.tasks.filter((t, i) => answers[i] === t.best).length}{" "}
                of 2 decisions correct
              </p>
              {current.tasks.map((t, i) => (
                <div className="pl-note" key={t.ask}>
                  <b>
                    {i + 1} · {t.options[t.best]}
                  </b>
                  {answers[i] !== t.best && (
                    <p>You chose “{t.options[answers[i]]}”.</p>
                  )}
                  {t.reason}
                </div>
              ))}
              <p>{current.observe}</p>
              <p className="dose-case-reset">
                Replay restores the simulated{" "}
                {products[chemical].name.toLowerCase()} preset and applies this
                fault.
              </p>
              <div className="pl-row">
                <button
                  type="button"
                  className="pl-text"
                  onClick={() => open(selected)}
                >
                  <RotateCcw aria-hidden />
                  Try again
                </button>
                <button
                  type="button"
                  className="pl-primary"
                  onClick={() => {
                    // The station takes focus when the replay starts.
                    select(null);
                    load(current.fault);
                  }}
                >
                  Try in simulator <ArrowRight aria-hidden />
                </button>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import { ArrowRight, CircleCheck, RotateCcw } from "lucide-react";
import { defaults, solve, type Settings } from "@shared/pumpHydraulics";
import { measures, type View } from "@shared/pumpLessons";
import "./Diagnostics.css";

type Decision = {
  evidence: string;
  readings: string[];
  question: string;
  options: [string, string, string];
  best: number;
  why: string;
};

type Case = {
  id: string;
  title: string;
  settings: Settings;
  focus: [View, number];
  stages: [Decision, Decision];
  review: string;
};

function cases(us: boolean): Case[] {
  const { flow, head } = measures(us);
  const baseline = solve(defaults);
  const inlet: Settings = { ...defaults, fault: "suction" };
  const trip: Settings = { ...defaults, fault: "trip" };
  const lift: Settings = { ...defaults, speed: 60 };
  const outlet: Settings = { ...defaults, fault: "throttle" };
  const a = solve(inlet),
    b = solve(trip),
    c = solve(lift),
    d = solve(outlet);
  const change = (to: number) =>
    "Flow " + flow(baseline.flow) + " → " + flow(to);
  return [
    {
      id: "noise",
      title: "Gravel sounds in the casing",
      settings: inlet,
      focus: ["impeller", 0],
      stages: [
        {
          evidence:
            "The pump sounds rougher than usual. Water temperature and the forebay level are steady. The shift log shows only a small change in delivery.",
          readings: [
            change(a.flow),
            "Shaft speed 100%",
            "Head " + head(a.head),
          ],
          question:
            "Which comparison best tests whether low inlet pressure is contributing?",
          options: [
            "Compare shaft speed with the motor nameplate",
            "Compare available and required NPSH at this flow",
            "Compare outlet flow with yesterday’s daily average",
          ],
          best: 1,
          why: "A small flow change can hide a large drop in suction pressure. Net positive suction head (NPSH) relates inlet conditions to the pump requirement at this flow and speed.",
        },
        {
          evidence:
            "The inlet water level is unchanged. The head loss along the suction line has risen, and the pump curve gives the following requirement.",
          readings: [
            "Suction loss " +
              head(baseline.suctionLoss, 2) +
              " → " +
              head(a.suctionLoss, 2),
            "Available " + head(a.npsha, 2),
            "Required " + head(a.npshr, 2),
          ],
          question: "Which explanation fits the readings?",
          options: [
            "The small change in flow rules out a suction problem",
            "A higher source level has raised the suction reserve",
            "Extra inlet loss has reduced the margin below zero",
          ],
          best: 2,
          why:
            "Available minus required head gives a margin of " +
            head(a.margin, 2) +
            ". The shortfall indicates cavitation risk at the impeller eye. Noise alone would not establish the cause.",
        },
      ],
      review:
        "Compare the restricted inlet with the clear line at the same speed. Use the site response procedure for abnormal vibration and verify inlet conditions before attributing the noise to a bearing.",
    },
    {
      id: "pressure",
      title: "Pressure without delivery",
      settings: trip,
      focus: ["valves", 0],
      stages: [
        {
          evidence:
            "Delivery stops suddenly. The downstream gauge still shows pressure from the elevated tank. The operator screen continues to show a run request.",
          readings: [
            change(b.flow),
            "Tank lift " + head(trip.staticHead),
            "Run request ON",
          ],
          question:
            "Which evidence would distinguish a stopped pump from a rotating pump with a closed check valve?",
          options: [
            "Actual shaft speed and developed pump head",
            "Downstream pressure and receiving tank elevation",
            "The speed setpoint and the operator’s run request",
          ],
          best: 0,
          why: "A command describes the requested state. Shaft feedback and head added across the pump provide independent evidence of what the machine is doing.",
        },
        {
          evidence:
            "The event log records a protective stop at the same instant the meter lost flow. Independent speed feedback confirms that the shaft has stopped.",
          readings: [
            "Shaft speed 0%",
            "Pump head " + head(b.head),
            "Tank lift " + head(trip.staticHead),
          ],
          question: "Why can the delivery header still be pressurized?",
          options: [
            "The stopped impeller is still adding its shutoff head",
            "The elevated water column acts on the closed check valve",
            "Friction in the stationary water sustains delivery pressure",
          ],
          best: 1,
          why: "With the machine stopped, it adds no head. The tank can maintain static pressure on the downstream side of the seated check valve even at zero flow.",
        },
      ],
      review:
        "A trip and a closed check valve do not prove isolation. Treat stored pressure as a hazard, retain the alarm history and follow the approved procedure for investigation and restart.",
    },
    {
      id: "delivery",
      title: "A running pump, a still meter",
      settings: lift,
      focus: ["drive", 0],
      stages: [
        {
          evidence:
            "Flow falls to zero after the speed setting changes. Both the motor and pump shafts are turning. The tank level is steady.",
          readings: [
            change(c.flow),
            "Shaft speed " + lift.speed + "%",
            "Static lift " + head(lift.staticHead),
          ],
          question:
            "What would tell you whether this pump can open the discharge check at this speed?",
          options: [
            "The best efficiency flow at reference speed",
            "The rated power of the motor at full load",
            "The pump’s shutoff head compared with static lift",
          ],
          best: 2,
          why: "As flow approaches zero, friction loss falls away. The pump must still overcome the elevation difference before water can move forward.",
        },
        {
          evidence:
            "The reduced-speed curve is available. Its highest head occurs at zero flow, and the check valve remains seated.",
          readings: [
            "Shutoff head " + head(c.shutoffHead),
            "Static lift " + head(lift.staticHead),
            "Flow " + flow(c.flow),
          ],
          question: "What does this imply for the shift report?",
          options: [
            "The pump cannot overcome static lift and may heat up at zero flow",
            "The pump is supplying the tank and the flow meter must be wrong",
            "The pump is stationary because hydraulic output power is zero",
          ],
          best: 0,
          why:
            "At 60% speed the pump develops about 36% of its reference shutoff head. That leaves a shortfall of " +
            head(lift.staticHead - c.shutoffHead) +
            " before any pipe friction.",
        },
      ],
      review:
        "The drive can still supply shaft power while the pump delivers no water. Follow the site response for zero flow and review minimum-flow protection and operating limits with the responsible operator.",
    },
    {
      id: "drift",
      title: "A longer tank refill",
      settings: outlet,
      focus: ["valves", 3],
      stages: [
        {
          evidence:
            "The operator reports slower delivery at the same shaft speed. Both reservoir levels match the reference trial. The meter agrees with the tank volume balance.",
          readings: [
            change(d.flow),
            "Shaft speed 100%",
            "Static lift " + head(outlet.staticHead),
          ],
          question:
            "Which observation would best locate additional loss on the discharge line?",
          options: [
            "The drive speed reference at the earlier duty point",
            "Head loss between taps on either side of the control valve",
            "The reference speed stamped on the standby motor",
          ],
          best: 1,
          why: "Corrected readings on either side of the valve reveal its contribution to total loss. Head at one gauge cannot isolate where energy is being lost.",
        },
        {
          evidence:
            "The control valve reports a smaller opening. The loss across that section has risen. Compare the station readings with the earlier trial.",
          readings: [
            "Pump head " + head(baseline.head) + " → " + head(d.head),
            "Total losses " + head(baseline.loss) + " → " + head(d.loss),
            "Flow " + flow(d.flow),
          ],
          question:
            "Which change explains lower delivery at higher developed head?",
          options: [
            "Greater discharge resistance steepened the system curve",
            "A lower speed moved the entire pump curve down",
            "The receiving water level rose and increased static lift",
          ],
          best: 0,
          why: "At the same lift and speed, greater resistance moves the intersection left and up on the falling pump curve. More of the pump head is spent on losses.",
        },
      ],
      review:
        "Compare commanded and measured valve positions with the control objective. The lower opening may be intentional. Confirm the cause under the site procedure before proposing a change.",
    },
  ];
}

const key = "echelon_pump_cases_v1";

function readProgress(): string[] {
  try {
    const values: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(values)
      ? values.filter(id => typeof id === "string")
      : [];
  } catch {
    return [];
  }
}

export default function Diagnostics({
  us,
  apply,
}: {
  us: boolean;
  apply: (s: Settings, v: View, index: number) => void;
}) {
  const [done, setDone] = useState(readProgress);
  const [index, setIndex] = useState<number | null>(null);
  const [phase, setPhase] = useState<0 | 1 | 2>(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const focusTarget = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);

  // Keep focus with the new task on mobile and when using a keyboard.
  useEffect(() => {
    if (moveFocus.current) {
      focusTarget.current?.focus();
      moveFocus.current = false;
    }
  }, [index, phase]);

  const list = cases(us);
  const item = index == null ? null : list[index];
  const stage = item?.stages[phase === 0 ? 0 : 1];
  const answer = answers[phase];

  function select(next: number | null) {
    moveFocus.current = true;
    setIndex(next);
    setPhase(0);
    setAnswers([]);
  }

  function advance() {
    if (!item || answer == null) return;
    moveFocus.current = true;
    if (phase === 1) {
      const reviewed = [...new Set([...done, ...readProgress(), item.id])];
      setDone(reviewed);
      try {
        localStorage.setItem(key, JSON.stringify(reviewed));
      } catch {
        // Storage is optional. In-memory progress still works.
      }
    }
    setPhase(phase === 0 ? 1 : 2);
  }

  return (
    <div className="pump-diagnostics" lang="en">
      {!item || !stage ? (
        <section className="pl-card pl-scenarios">
          <div className="pl-row">
            <h2 ref={focusTarget} tabIndex={-1}>
              Investigate a fault
            </h2>
            <span className="pl-count">
              {list.filter(c => done.includes(c.id)).length} / {list.length}{" "}
              reviewed
            </span>
          </div>
          <p>
            Compare two sets of readings in each independent simulation. Make
            two decisions, then inspect the case in 3D.
          </p>
          <div>
            {list.map((c, i) => (
              <button key={c.id} onClick={() => select(i)}>
                <small>Case 0{i + 1}</small>
                <strong>{c.title}</strong>
                <span>
                  {done.includes(c.id) ? (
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
              Case 0{(index ?? 0) + 1} ·{" "}
              {phase === 2 ? "Review" : "Decision " + (phase + 1) + " of 2"}
            </span>
            <button className="pl-text" onClick={() => select(null)}>
              Exit scenario
            </button>
          </div>
          <h2 ref={focusTarget} tabIndex={-1}>
            {item.title}
          </h2>
          {phase === 2 ? (
            <>
              <p>
                {
                  item.stages.filter((task, i) => task.best === answers[i])
                    .length
                }{" "}
                of 2 decisions matched the recommended response.
              </p>
              {item.stages.map((task, i) => (
                <div className="pl-note" key={task.question}>
                  <b>{task.options[task.best]}</b>
                  {answers[i] !== task.best && (
                    <p>You chose “{task.options[answers[i]]}”.</p>
                  )}
                  {task.why}
                </div>
              ))}
              <p>{item.review}</p>
              <div className="pl-row">
                <button className="pl-text" onClick={() => select(index)}>
                  <RotateCcw /> Try again
                </button>
                <button
                  className="pl-primary"
                  onClick={() => apply(item.settings, ...item.focus)}
                >
                  Load in 3D <ArrowRight />
                </button>
              </div>
            </>
          ) : (
            <>
              <p>{stage.evidence}</p>
              <div className="pl-signals">
                {stage.readings.map(signal => (
                  <span key={signal}>{signal}</span>
                ))}
              </div>
              <fieldset key={phase}>
                <legend>{stage.question}</legend>
                {stage.options.map((option, i) => (
                  <button
                    key={option}
                    disabled={answer != null}
                    onClick={() => setAnswers([...answers, i])}
                    className={
                      answer == null
                        ? ""
                        : stage.best === i
                          ? "right"
                          : answer === i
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
                {answer != null && (
                  <div className="pl-note">
                    <b>
                      {answer === stage.best
                        ? "Good call"
                        : "Review this choice"}
                    </b>
                    {answer !== stage.best && (
                      <p>Best answer · {stage.options[stage.best]}</p>
                    )}
                    {stage.why}
                  </div>
                )}
              </div>
              {answer != null && (
                <button className="pl-primary" onClick={advance}>
                  {phase === 0 ? "Reveal evidence" : "Review decisions"}{" "}
                  <ArrowRight />
                </button>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, CircleCheck, RotateCcw } from "lucide-react";
import {
  alarms,
  calibrationPoints,
  configure,
  initial,
  step,
  type Fault,
} from "@shared/levelControl";
import "./Exercises.css";

type Decision = {
  when: string;
  readings: string[];
  ask: string;
  options: [string, string, string];
  best: 0 | 1 | 2;
  reason: string;
};

type Exercise = {
  fault: Exclude<Fault, "normal">;
  name: string;
  tasks: [Decision, Decision];
  observe: string;
};

// Use fresh, reproducible samples, independent of any work on the live panel.
function examples(us: boolean): Exercise[] {
  const flow = (x: number) =>
    us ? (x * 15.85032314).toFixed(0) + " US gpm" : x.toFixed(1) + " L/s";
  const pct = (x: number) => x.toFixed(1) + "%";
  const trial = (fault: Fault, seconds = 0) => {
    let s = configure(initial(), { fault });
    for (let i = 0; i < seconds; i++) s = step(s);
    return s;
  };
  const start = initial();
  const draw = trial("demand"),
    recovering = trial("demand", 30);
  const lost = trial("signal"),
    draining = trial("signal", 10);
  const offset = trial("bias");
  const [zero, full] = calibrationPoints(offset);
  const trip = trial("trip"),
    stopped = trial("trip", 10);

  return [
    {
      fault: "demand",
      name: "A falling tank in auto",
      tasks: [
        {
          when: "Outlet demand has just changed. The inlet pump was holding the tank steady at its target.",
          readings: [
            "Inlet " + flow(draw.flow),
            "Outlet " + flow(draw.demand),
            "Level " + pct(draw.level),
          ],
          ask: "Which change should occur first?",
          options: [
            "Level holds because the controller is in auto",
            "Level falls as stored water supplies the difference",
            "Level rises as soon as the setpoint is met",
          ],
          best: 1,
          reason:
            "Outflow exceeds inflow by " +
            flow(draw.demand - draw.flow) +
            ". The controller responds to the resulting level error, and the drive takes time to accelerate.",
        },
        {
          when: "Thirty simulated seconds later the controller has increased pump speed.",
          readings: [
            "Inlet " + flow(recovering.flow),
            "Outlet " + flow(recovering.demand),
            "Reference " + pct(recovering.level),
            "Target " + pct(recovering.setpoint),
          ],
          ask: "What does the current flow balance predict?",
          options: [
            "Level continues falling until it reaches zero",
            "Level holds at the new value because the outlet is steady",
            "Level is beginning to recover while still below target",
          ],
          best: 2,
          reason:
            "A positive inlet minus outlet balance restores stored volume. The direction of change depends on the flows, while the error compares present level with target.",
        },
      ],
      observe:
        "Watch the level trend reach a minimum near the point where the rising inlet flow overtakes outlet demand.",
    },
    {
      fault: "signal",
      name: "A missing level reading",
      tasks: [
        {
          when: "The level display suddenly goes blank. An independent reference is available.",
          readings: [
            "LT-101 " + lost.current.toFixed(1) + " mA",
            "Reference " + pct(lost.level),
            "Range 4–20 mA",
          ],
          ask: "Which interpretation fits the evidence?",
          options: [
            "The loop signal is invalid",
            "The transmitter confirms an empty tank",
            "The tank has fallen a quarter span below zero",
          ],
          best: 0,
          reason:
            "A valid reading at the lower limit would be 4 mA. Zero current requires a signal check, and the independent reference still shows water.",
        },
        {
          when: "Ten simulated seconds later automatic filling is inhibited and the outlet is still drawing water.",
          readings: [
            "Inlet " + flow(draining.flow),
            "Outlet " + flow(draining.demand),
            "Reference " + pct(draining.level),
          ],
          ask: "Which next step addresses the process risk?",
          options: [
            "Treat the last good reading as the present level",
            "Monitor the reference and follow the loss-of-signal procedure",
            "Raise the target to restore the electrical signal",
          ],
          best: 1,
          reason:
            "Stored volume is falling. Follow the approved contingency plan, verify actual level and arrange a loop check. A setpoint change cannot repair a failed input.",
        },
      ],
      observe:
        "Compare the missing indicated level with the physical reference. Restore the simulated signal and check the level trend as automatic control resumes.",
    },
    {
      fault: "bias",
      name: "Two readings disagree",
      tasks: [
        {
          when: "The independent level check is stable. The controller begins increasing inlet speed even though the reference is at target.",
          readings: [
            "LT-101 " + offset.current.toFixed(2) + " mA",
            "Reference " + pct(offset.level),
            "Target " + pct(offset.setpoint),
          ],
          ask: "What level does the controller infer from this 4–20 mA signal?",
          options: ["66.4%", "60.0%", "58.0%"],
          best: 2,
          reason:
            "Subtract the 4 mA live zero and divide by 16 mA. The controller sees " +
            pct(offset.measured!) +
            " and responds to an apparent shortfall.",
        },
        {
          when: "Two independent test inputs represent the empty and full marks on the transmitter range.",
          readings: [
            "Empty " + zero.toFixed(1) + " mA",
            "Full " + full.toFixed(1) + " mA",
            "Expected 4.0–20.0 mA",
          ],
          ask: "What would correct this linear transmitter in the simulator?",
          options: [
            "Correct both zero and span, then verify the range",
            "Subtract the same fixed offset at both ends",
            "Change the controller gain until the readings match",
          ],
          best: 0,
          reason:
            "The low endpoint reads high and the upper endpoint reads low. The measured span is " +
            (full - zero).toFixed(1) +
            " mA. A fixed shift leaves that span unchanged.",
        },
      ],
      observe:
        "Compare indicated and reference levels before and after simulated calibration. Check both endpoints and an intermediate value.",
    },
    {
      fault: "trip",
      name: "The inlet goes silent",
      tasks: [
        {
          when: "The speed and inlet flow fall to zero together. The level signal remains valid.",
          readings: [
            "Alarm " + alarms(trip)[0].title,
            "Speed " + pct(trip.speed),
            "LT-101 " + trip.current.toFixed(1) + " mA",
          ],
          ask: "Which condition explains the stopped inlet?",
          options: [
            "The tank reached its high-high trip point",
            "The level transmitter lost loop power",
            "The drive is unavailable after a trip",
          ],
          best: 2,
          reason:
            "The drive reports a trip. The signal still corresponds to " +
            pct(start.level) +
            ", well below this station’s independent 90% high-high threshold.",
        },
        {
          when: "Ten simulated seconds later the operator has acknowledged the alarm. The drive fault remains active.",
          readings: [
            "Inlet " + flow(stopped.flow),
            "Outlet " + flow(stopped.demand),
            "Reference " + pct(stopped.level),
          ],
          ask: "Which response is appropriate now?",
          options: [
            "Verify the process risk and follow the drive fault procedure",
            "Increase the integral gain to restart the tripped pump",
            "Assume acknowledgement has restored the inlet",
          ],
          best: 0,
          reason:
            "Acknowledgement records awareness. The falling reference and zero inflow confirm continued loss of supply. Check the cause and required authorisations before any restart.",
        },
      ],
      observe:
        "Acknowledge the alarm and check the drive. Clear the simulated fault separately, then compare flow feedback with the speed command.",
    },
  ];
}

const key = "echelon_control_cases_v1";
function saved(): string[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(data)
      ? data.filter(item => ["demand", "trip", "bias", "signal"].includes(item))
      : [];
  } catch {
    return [];
  }
}

export default function Exercises({
  load,
  us,
}: {
  load: (fault: Fault) => void;
  us: boolean;
}) {
  const cases = useMemo(() => examples(us), [us]);
  const [reviewed, complete] = useState(saved);
  const [selected, choose] = useState<number | null>(null);
  const [stage, show] = useState(0);
  const [answers, record] = useState<number[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const move = useRef(false);
  useEffect(() => {
    if (move.current) {
      heading.current?.focus();
      move.current = false;
    }
  }, [selected, stage]);

  function open(i: number | null) {
    move.current = true;
    choose(i);
    show(0);
    record([]);
  }
  const current = selected === null ? null : cases[selected];
  const task = current?.tasks[stage];
  const answer = answers[stage];

  function advance() {
    if (!current || answer === undefined) return;
    if (stage === 1) {
      const next = [...new Set([...saved(), ...reviewed, current.fault])];
      complete(next);
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        /* Remain usable without device storage. */
      }
    }
    move.current = true;
    show(stage + 1);
  }

  return (
    <div className="inst-exercises">
      {current === null || selected === null ? (
        <section className="pl-card pl-scenarios">
          <div className="pl-row">
            <h2 ref={heading} tabIndex={-1}>
              Investigate a control fault
            </h2>
            <span className="pl-count">
              {cases.filter(c => reviewed.includes(c.fault)).length} / 4
              reviewed
            </span>
          </div>
          <p>
            Make two decisions with recorded readings, then try the same
            conditions in the simulator.
          </p>
          <div>
            {cases.map((c, i) => (
              <button type="button" key={c.fault} onClick={() => open(i)}>
                <small>Case 0{i + 1}</small>
                <strong>{c.name}</strong>
                <span>
                  {reviewed.includes(c.fault) ? (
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
              Case 0{selected + 1} ·{" "}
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
          <h2 ref={heading} tabIndex={-1}>
            {current.name}
          </h2>
          {task ? (
            <>
              <p>{task.when}</p>
              <div className="pl-signals">
                {task.readings.map(text => (
                  <span key={text}>{text}</span>
                ))}
              </div>
              <fieldset key={stage}>
                <legend>{task.ask}</legend>
                {task.options.map((option, i) => (
                  <button
                    type="button"
                    key={option}
                    disabled={answer !== undefined}
                    onClick={() => record([...answers, i])}
                    className={
                      answer === undefined
                        ? ""
                        : task.best === i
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
                <button type="button" className="pl-primary" onClick={advance}>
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
              <p className="inst-exercise-reset">
                Trying this case resets the simulated tank and controller to the
                start of the event.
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
                    load(current.fault);
                    choose(null);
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

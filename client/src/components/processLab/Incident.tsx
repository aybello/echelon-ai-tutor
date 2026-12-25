import { isNetwork } from "@shared/municipality";
import { useState } from "react";
import { ArrowRight, CircleCheck, RotateCcw } from "lucide-react";
import {
  incidents,
  incidentReadings,
  lessonFor,
  plantFor,
  type Fault,
} from "@shared/processLab";
import { useT } from "@/lib/siteLanguage";

export function Scenarios({
  open,
  done,
  command,
  municipal = false,
}: {
  open: (fault: Fault) => void;
  done: string[];
  command: string;
  municipal?: boolean;
}) {
  const t = useT();
  return (
    <section className="pl-card pl-scenarios" id="pl-scenarios">
      <div className="pl-row">
        <h2>{t("Investigate a fault", "Analyser une anomalie")}</h2>
        <a href={command}>
          {t("Echelon Command", "Echelon Command")} <ArrowRight />
        </a>
      </div>
      <p>
        {t(
          "Read the instruments, make two decisions and review what to verify next.",
          "Lisez les instruments, prenez deux décisions et examinez les vérifications à faire."
        )}
      </p>
      <div>
        {incidents
          .filter(i => isNetwork(plantFor(i.unit)) === municipal)
          .map(i => (
            <button lang="en" key={i.id} onClick={() => open(i.id)}>
              <small>
                {plantFor(i.unit) === "supply"
                  ? "Distribution"
                  : plantFor(i.unit) === "sewer"
                    ? "Collection"
                    : plantFor(i.unit) === "water"
                      ? "Drinking water"
                      : "Wastewater"}
              </small>
              <strong>{i.title}</strong>
              <span>
                {lessonFor(i.unit)[0]}{" "}
                {done.includes(i.id) ? (
                  <CircleCheck aria-label="Reviewed" />
                ) : (
                  <ArrowRight />
                )}
              </span>
            </button>
          ))}
      </div>
    </section>
  );
}

export function Incident({
  incident,
  phase,
  us,
  leave,
  advance,
  command,
}: {
  incident: (typeof incidents)[number];
  phase: 0 | 1 | 2;
  us: boolean;
  leave: () => void;
  advance: (n: 0 | 1 | 2) => void;
  command: string;
}) {
  const [choices, setChoices] = useState<number[]>([]);
  const task = phase === 0 ? incident.decision : incident.response;
  const answer = choices[phase];
  const correct = answer === task.best;
  return (
    <section className="pl-card pl-lesson pl-case" lang="en">
      <div className="pl-row">
        <span className="pl-tag">
          Simulation ·{" "}
          {phase === 2 ? "Debrief" : "Decision " + (phase + 1) + " of 2"}
        </span>
        <button className="pl-text" onClick={leave}>
          Exit scenario
        </button>
      </div>
      <h2>{incident.title}</h2>
      {phase === 2 ? (
        <>
          <p>
            {Number(choices[0] === incident.decision.best) +
              Number(choices[1] === incident.response.best)}{" "}
            of 2 decisions matched the recommended response.
          </p>
          {[incident.decision, incident.response].map((item, i) => (
            <div className="pl-note" key={item.question}>
              <b>{item.options[choices[i]]}</b>
              {item.feedback[choices[i]]}
              {choices[i] !== item.best && (
                <p>Better choice: {item.options[item.best]}.</p>
              )}
            </div>
          ))}
          <p>{incident.review}</p>
          <div className="pl-row">
            <button
              className="pl-text"
              onClick={() => {
                setChoices([]);
                advance(0);
              }}
            >
              <RotateCcw /> Try again
            </button>
            <a href={command}>
              Echelon Command <ArrowRight />
            </a>
          </div>
          <button className="pl-primary" onClick={leave}>
            Review this unit <ArrowRight />
          </button>
        </>
      ) : (
        <>
          <p>{phase ? incident.evidence : incident.signal}</p>
          <div className="pl-signals">
            {incidentReadings(incident, us, phase).map(r => (
              <span key={r}>{r}</span>
            ))}
          </div>
          <fieldset>
            <legend>{task.question}</legend>
            {task.options.map((option, i) => (
              <button
                key={option}
                onClick={() => setChoices([...choices, i])}
                disabled={answer != null}
                className={
                  answer == null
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
            {answer != null && (
              <div className="pl-note">
                <b>{correct ? "Good call" : "Review this choice"}</b>
                {task.feedback[answer]}
                {!correct && <p>{task.feedback[task.best]}</p>}
              </div>
            )}
          </div>
          {answer != null && (
            <button
              className="pl-primary"
              onClick={() => advance(phase === 0 ? 1 : 2)}
            >
              {phase ? "Review decisions" : "Reveal evidence"}
              <ArrowRight />
            </button>
          )}
        </>
      )}
    </section>
  );
}

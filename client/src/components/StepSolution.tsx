// ECHELON AI TUTOR — data-driven worked solution
import { normalizeQuestionSteps } from "@shared/questionSteps";
import { useStudyLocale } from "@/lib/studyLocale";

interface Props {
  steps: unknown;
  tip?: string;
  /** Overrides the course language, for screens outside a study route. */
  locale?: "en" | "fr";
}

export default function StepSolution({ steps, tip, locale }: Props) {
  const courseLocale = useStudyLocale();
  const fr = (locale ?? courseLocale) === "fr";
  const normalizedSteps = normalizeQuestionSteps(steps);
  return (
    <section className="practice-solution" aria-label={fr ? "Solution détaillée" : "Step-by-step solution"}>
      <h3>{fr ? "Solution détaillée" : "Step-by-step solution"}</h3>
      {normalizedSteps.length === 0 ? (
        <p className="practice-solution-empty">{fr ? "La solution détaillée n'est pas disponible pour cette question." : "Worked solution steps are unavailable for this question."}</p>
      ) : (
        <ol className="practice-solution-list" role="list">
          {normalizedSteps.map((step, index) => (
            <li key={index} className="practice-solution-step" role="listitem">
              <span className="practice-solution-number" aria-hidden="true">{index + 1}</span>
              <div>
                {step.l && <div className="practice-solution-label">{step.l}</div>}
                <div className="practice-solution-body">{step.c}</div>
              </div>
            </li>
          ))}
        </ol>
      )}
      {tip && <p className="practice-solution-tip"><strong>{fr ? "Astuce :" : "Tip:"}</strong> {tip}</p>}
    </section>
  );
}

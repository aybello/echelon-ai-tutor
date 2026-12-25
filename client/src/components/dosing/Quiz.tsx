import USGuideQuiz from "@/pages/USGuideQuiz";
import { GUIDE_STEPS } from "@/lib/guideRegistry";
import { equipment } from "@shared/dosingLesson";
import type { Chemical } from "@shared/dosing";
import { dosingQuestions } from "./questions";

export default function Quiz({
  href,
}: {
  href: (quiz: boolean, topic?: Chemical, part?: number) => string;
}) {
  return (
    <USGuideQuiz
      title="Chemical feed and dosing systems"
      currentPath="/chem-calc"
      immediateQuick10
      returnHref={href(false)}
      returnLabel="Back to chemical feed"
      topics={dosingQuestions.map(
        q => GUIDE_STEPS["chemical-feed"][q.step].label
      )}
      pool={dosingQuestions.map(q => q.question)}
      review={answers => {
        const missed = answers
          .filter(a => !a.correct)
          .map(a => dosingQuestions[a.questionId - 1]);
        if (!missed.length) return null;
        const parts = new Map(missed.map(q => [q.step + q.part, q]));
        return (
          <section className="rounded-xl border border-blue-100 bg-white p-4">
            <h2 className="font-semibold">Review the dosing station</h2>
            <p>Open a component in a new tab to keep your results.</p>
            <ul>
              {Array.from(parts.values()).map(({ part, step }) => (
                <li key={step + part}>
                  <a
                    className="inline-flex min-h-11 items-center font-semibold text-blue-800 underline"
                    target="_blank"
                    rel="noopener noreferrer"
                    href={href(false, step, part)}
                  >
                    {GUIDE_STEPS["chemical-feed"][step].label} ·{" "}
                    {equipment[part][1]}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        );
      }}
    />
  );
}

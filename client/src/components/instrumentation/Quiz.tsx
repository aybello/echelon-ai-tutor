import USGuideQuiz from "@/pages/USGuideQuiz";
import { GUIDE_STEPS } from "@/lib/guideRegistry";
import { equipment, type Topic } from "@shared/controlLesson";
import { controlQuestions } from "./questions";

export default function Quiz({
  href,
}: {
  href: (quiz: boolean, topic?: Topic, part?: number) => string;
}) {
  return (
    <USGuideQuiz
      title="Process control and instrumentation"
      currentPath="/instrumentation"
      immediateQuick10
      returnHref={href(false)}
      returnLabel="Back to process control"
      topics={controlQuestions.map(
        q => GUIDE_STEPS.instrumentation[q.step].label
      )}
      pool={controlQuestions.map(q => q.question)}
      review={answers => {
        const missed = answers
          .filter(a => !a.correct)
          .map(a => controlQuestions[a.questionId - 1]);
        if (!missed.length) return null;
        const parts = new Map(missed.map(q => [q.part, q]));
        return (
          <section className="rounded-xl border border-blue-100 bg-white p-4">
            <h2 className="font-semibold">Review the control loop</h2>
            <p>Open an instrument in a new tab to keep your results.</p>
            <ul>
              {Array.from(parts.values()).map(({ part, step }) => (
                <li key={part}>
                  <a
                    className="inline-flex min-h-11 items-center font-semibold text-blue-800 underline"
                    target="_blank"
                    rel="noopener noreferrer"
                    href={href(
                      false,
                      step === "tips" ? "instruments" : step,
                      part
                    )}
                  >
                    {equipment[part][0]} · {equipment[part][1]}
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

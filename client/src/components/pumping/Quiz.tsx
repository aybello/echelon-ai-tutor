import USGuideQuiz from "@/pages/USGuideQuiz";
import { GUIDE_STEPS } from "@/lib/guideRegistry";
import { viewNames, details } from "@shared/pumpLessons";
import { pumpQuestions } from "./questions";
import { type Trial, trialLink } from "./practice";

export default function PumpQuiz({
  search,
  trial,
  host,
}: {
  search: string;
  trial: Trial;
  host?: string;
}) {
  return (
    <USGuideQuiz
      title="Pumping systems"
      currentPath="/pumping"
      immediateQuick10
      returnHref={trialLink(search, trial, false, host)}
      returnLabel="Back to pumping systems"
      topics={pumpQuestions.map(
        row => GUIDE_STEPS["pumping-systems"][row.step].label
      )}
      pool={pumpQuestions.map(row => row.question)}
      review={history => {
        const missed = history
          .filter(h => !h.correct)
          .map(h => pumpQuestions[h.questionId - 1]);
        if (!missed.length) return null;
        const unique = new Map(missed.map(row => [row.view + row.part, row]));
        return (
          <section className="rounded-xl border border-blue-100 bg-white p-4">
            <h2 className="font-semibold text-slate-900">
              Review the equipment
            </h2>
            <p>Open a cutaway in a new tab to keep these results.</p>
            <ul>
              {Array.from(unique.entries()).map(([key, { view, part }]) => (
                <li key={key}>
                  <a
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center py-2 font-semibold text-blue-800 underline"
                    href={trialLink(
                      search,
                      { ...trial, view, part, step: "cutaway" },
                      false,
                      host
                    )}
                  >
                    {viewNames[view]} · {details[view][part][0]}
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

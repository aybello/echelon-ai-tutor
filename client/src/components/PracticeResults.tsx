import { useEffect, useRef, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Link } from "wouter";
import { summariseByModule } from "./PracticeSessionRail";
import type { AnyQuizQuestion } from "./QuizShell";
import { practiceOptionText } from "@/lib/practiceOptionText";
import { useStudyText } from "@/lib/studyLocale";

type Answer = {
  module?: string;
  correct?: boolean;
  selectedOption?: number | null;
  questionObj?: AnyQuizQuestion & { correctIndex: number };
};

interface ResultsProps {
  history: readonly unknown[];
  correctCount: number;
  wrongCount: number;
  courseLabel: string;
  mockHref?: string;
  onRestart: () => void;
  onFeedback?: () => void;
  renderQuestionSupplement?: (question: AnyQuizQuestion) => ReactNode;
  children?: ReactNode;
}

export function PracticeResults({
  history,
  correctCount,
  wrongCount,
  courseLabel,
  onRestart,
  onFeedback,
  renderQuestionSupplement,
  mockHref,
  children,
}: ResultsProps) {
  const t = useStudyText();
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus();
  }, []);
  const answers = history as readonly Answer[];
  const pct = Math.round((100 * correctCount) / answers.length);
  const missed = answers.filter(
    a => a.correct !== true && a.questionObj?.question
  );
  const review = summariseByModule(answers)
    .filter(row => row.correct < row.total)
    .sort((a, b) => b.total - b.correct - (a.total - a.correct))[0];

  return (
    <main className="practice-results">
      <section className="practice-report">
        <div className="practice-result-summary">
          <div
            className="practice-result-ring"
            style={{ background: `conic-gradient(#1764ce ${pct}%, #e3ecf8 0)` }}
          >
            <strong>{pct}%</strong>
          </div>
          <div>
            <p>{courseLabel}</p>
            <h1 ref={title} tabIndex={-1}>
              {t("practice.sessionComplete")}
            </h1>
            <p>
              {t("practice.completedScore", {
                correct: correctCount,
                total: answers.length,
              })}
              {correctCount + wrongCount < answers.length && (
                <>
                  {" "}
                  ·{" "}
                  {t("practice.unanswered", {
                    count: answers.length - correctCount - wrongCount,
                  })}
                </>
              )}
            </p>
          </div>
        </div>
        {review && (
          <div className="practice-review-focus">
            <strong>{t("practice.focusOn")}</strong> {review.module} ·{" "}
            {review.correct}/{review.total}
          </div>
        )}
        {missed.length > 0 && (
          <details className="practice-misses">
            <summary>
              {t("practice.missedCount", { count: missed.length })}
              <ChevronDown size={18} />
            </summary>
            <ol>
              {missed.map(
                ({ questionObj: q, selectedOption }, i) =>
                  q && (
                    <li key={i}>
                      {renderQuestionSupplement?.(q)}
                      <p>{q.question}</p>
                      {typeof selectedOption === "number" && q.options?.[selectedOption] && (
                        <p>{t("practice.yourChoice", { answer: practiceOptionText(q.options[selectedOption]) })}</p>
                      )}
                      {q.options?.[q.correctIndex] && (
                        <strong>{practiceOptionText(q.options[q.correctIndex])}</strong>
                      )}
                      {q.explanation && <p>{q.explanation}</p>}
                    </li>
                  )
              )}
            </ol>
          </details>
        )}
        <div className="practice-result-actions">
          <button type="button" onClick={onRestart}>
            {t("practice.newSession")}
          </button>
          {mockHref && <Link href={mockHref}>{t("practice.mockExam")}</Link>}
        </div>
      </section>
      {children}
      {onFeedback && (
        <button
          className="practice-feedback-link"
          type="button"
          onClick={onFeedback}
        >
          {t("practice.feedback")}
        </button>
      )}
    </main>
  );
}

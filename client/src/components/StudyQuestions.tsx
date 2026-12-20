import { useEffect, useRef, useState, type ReactNode } from "react";
import type { StudyQuestion } from "@/lib/wastewaterGuides/types";
import "./StudyWorkspace.css";
import "./PracticeWorkspace.css";
import "./QuizPage.css";
import { PracticeActions, PracticeFeedback, PracticeHeader, PracticeQuestion } from "./PracticeQuiz";
import "./StudyGuide.css";

/** Embedded public examples. Scoring stays local and never changes course or exam progress. */
export default function StudyQuestions({ pool, topics, title, retry, renderReview, onRestart }: {
  pool: readonly StudyQuestion[];
  topics?: readonly string[];
  title: string;
  retry: string;
  renderReview?: (answers: readonly number[]) => ReactNode;
  onRestart?: () => void;
}) {
  const [answers, setAnswers] = useState<number[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const questionRef = useRef<HTMLParagraphElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const resultRef = useRef<HTMLHeadingElement>(null);
  const index = answers.length;
  const previousIndex = useRef(index);
  const question = pool[index];
  const submitted = checked && picked !== null ? [...answers, picked] : answers;
  const correct = submitted.filter((choice, i) => choice === pool[i].correct).length;

  // Keep focus in the short set as the feedback, next prompt or result replaces a control.
  // Opening a guide or selecting a different grade must not steal focus from the selector.
  useEffect(() => {
    if (!checked && previousIndex.current === index) return;
    previousIndex.current = index;
    const target = checked ? feedbackRef.current : questionRef.current ?? resultRef.current;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "nearest" });
  }, [checked, index]);

  function advance() {
    setAnswers(submitted);
    setPicked(null);
    setChecked(false);
  }

  return <div className="practice-screen learning-redesign focused-practice" data-study-questions>
    {question ? <>
      <PracticeHeader headingAs="h3" position={index + 1} total={pool.length}
        answered={submitted.length} correctCount={correct} />
      <div className="qs-question-card" key={index}>
        <PracticeQuestion radio questionRef={questionRef} question={question.prompt}
          module={topics?.[index] ?? "Independent practice"} options={question.choices}
          selected={picked} onSelect={setPicked} answerKey={checked ? question.correct : undefined} disabled={checked} />
        {checked && <PracticeFeedback feedbackRef={feedbackRef} selected={picked} answerKey={question.correct}
          answer={question.choices[question.correct]} explanation={question.explanation} />}
        <PracticeActions selected={picked} confirmed={checked}
          onConfirm={() => setChecked(true)} onNext={advance}
          nextLabel={index + 1 === pool.length ? "See results" : undefined} />
      </div>
    </> : <div className="qs-question-card">
      <span className="us-kicker">{title} · Practice complete</span>
      <h3 ref={resultRef} tabIndex={-1}>{correct} of {pool.length} correct</h3>
      <p>{correct < pool.length ? "Review the explanations for the questions you missed." : "You answered every question correctly."} This short set does not predict your exam result.</p>
      {renderReview?.(answers)}
      {pool.map((item, i) => answers[i] !== item.correct && <details key={i}>
        <summary>{topics?.[i] ?? `Question ${i + 1}`}</summary>
        <p>{item.prompt}</p>
        <p>You chose “{item.choices[answers[i]]}”</p>
        <p><strong>Correct answer</strong> · {item.choices[item.correct]}</p>
        <p>{item.explanation}</p>
      </details>)}
      <button className="us-action" type="button" onClick={() => { setAnswers([]); onRestart?.(); }}>{retry}</button>
    </div>}
  </div>;
}

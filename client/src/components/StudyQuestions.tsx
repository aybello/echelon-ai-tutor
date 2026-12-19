import { useId, useRef, useState } from "react";
import type { StudyQuestion } from "@/lib/wastewaterGuides/types";
import "./NeweaPractice.css";

/** Short, ungraded study sets. Results stay in this session only. */
export default function StudyQuestions({ pool, topics, title, retry }: {
  pool: readonly StudyQuestion[];
  topics?: readonly string[];
  title: string;
  retry: string;
}) {
  const id = useId();
  const [answers, setAnswers] = useState<number[]>([]);
  const [picked, setPicked] = useState<number>();
  const [checked, setChecked] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const index = answers.length;
  const question = pool[index];
  const missed = pool.filter((item, i) => answers[i] !== item.correct);
  const correct = picked === question?.correct;

  function advance() {
    setAnswers(question && picked !== undefined ? [...answers, picked] : []);
    setPicked(undefined);
    setChecked(false);
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: "nearest" });
    });
  }

  return <div className="us-card newea-session" data-study-questions>
      {question ? <>
        <div className="newea-counter">
          <span>Question {index + 1} of {pool.length}</span>
          <span>{topics?.[index] ?? "Independent practice"}</span>
        </div>
        <div className="newea-steps" aria-hidden="true">{pool.map((_, i) =>
          <span key={i} data-step={index === i ? "current" : index > i ? "complete" : "pending"} />)}
        </div>
        <h3 id={id} ref={heading} tabIndex={-1}>{question.prompt}</h3>
        <form key={index} onSubmit={event => {
          event.preventDefault();
          if (checked) advance();
          else if (picked !== undefined) setChecked(true);
        }}>
          <fieldset aria-labelledby={id} disabled={checked}>
            {question.choices.map((option, i) =>
              <label key={option} data-mark={checked && i === question.correct ? "correct" : picked === i ? checked ? "incorrect" : "chosen" : undefined}>
                <input type="radio" name={id} checked={picked === i} onChange={() => setPicked(i)} />
                <span>{option}</span>
              </label>)}
          </fieldset>
          <div role="status" aria-atomic="true">
            {checked && <div className="newea-feedback">
              <strong>{correct ? "Correct." : `The answer is “${question.choices[question.correct]}”`}</strong>
              <p>{question.explanation}</p>
            </div>}
          </div>
          <button className="us-action" disabled={picked === undefined} type="submit">
            {checked ? index + 1 === pool.length ? "See results" : "Next question" : "Check answer"}
          </button>
        </form>
      </> : <>
        <span className="us-kicker">{title} · Practice complete</span>
        <h3 ref={heading} tabIndex={-1}>{pool.length - missed.length} of {pool.length} correct</h3>
        <p>{missed.length ? "Review the explanations for the questions you missed." : "You answered every question correctly."} This short set does not predict your exam result.</p>
        {pool.map((item, i) => answers[i] !== item.correct && <details key={i}>
          <summary>{topics?.[i] ?? `Question ${i + 1}`}</summary>
          <p>{item.prompt}</p>
          <p>You chose “{item.choices[answers[i]]}”</p>
          <p><strong>Correct answer</strong> · {item.choices[item.correct]}</p>
          <p>{item.explanation}</p>
        </details>)}
        <button className="us-action" type="button" onClick={advance}>{retry}</button>
      </>}
    </div>;
}

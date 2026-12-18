import { useRef, useState } from "react";
import { neweaGrades, type NeweaGrade } from "@/lib/newea";
import { neweaBrochure, practice, topics, weights } from "@/lib/neweaPractice";
import CollectionLiftStation from "./CollectionLiftStation";
import "./NeweaPractice.css";

function GradeSession({ grade }: { grade: NeweaGrade }) {
  const pool = practice[grade];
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

  return <div className="newea-layout" data-newea-grade={grade}>
    <div className="us-card newea-session">
      {question ? <>
        <div className="newea-counter">
          <span>Question {index + 1} of {pool.length}</span>
          <span>{topics[index]}</span>
        </div>
        <div className="newea-steps" aria-hidden="true">{pool.map((_, i) =>
          <span key={i} data-step={index === i ? "current" : index > i ? "complete" : "pending"} />)}
        </div>
        <h3 id="newea-question" ref={heading} tabIndex={-1}>{question.prompt}</h3>
        <form key={index} onSubmit={event => {
          event.preventDefault();
          if (checked) advance();
          else if (picked !== undefined) setChecked(true);
        }}>
          <fieldset aria-labelledby="newea-question" disabled={checked}>
            {question.choices.map((option, i) =>
              <label key={option} data-mark={checked && i === question.correct ? "correct" : picked === i ? checked ? "incorrect" : "chosen" : undefined}>
                <input type="radio" name="newea-answer" checked={picked === i} onChange={() => setPicked(i)} />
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
        <span className="us-kicker">Grade {grade} · Practice complete</span>
        <h3 ref={heading} tabIndex={-1}>{pool.length - missed.length} of {pool.length} correct</h3>
        <p>{missed.length ? "Review the explanations for the questions you missed." : "You answered one question in each topic correctly."} This short set does not predict your exam result.</p>
        {pool.map((item, i) => answers[i] !== item.correct && <details key={i}>
          <summary>{topics[i]}</summary>
          <p>{item.prompt}</p>
          <p>You chose “{item.choices[answers[i]]}”</p>
          <p><strong>Correct answer</strong> · {item.choices[item.correct]}</p>
          <p>{item.explanation}</p>
        </details>)}
        <button className="us-action" type="button" onClick={advance}>Try Grade {grade} again</button>
      </>}
    </div>
    <aside className="us-card newea-outline" aria-label="NEWEA topic weights">
      <CollectionLiftStation />
      <h3>Grade {grade} exam topics</h3>
      <p>NEWEA lists 100 multiple-choice questions on the exam. This set gives you one per topic.</p>
      <ul>{topics.map((topic, i) => <li key={topic}>
        <span>{topic}</span><strong>{weights[grade][i]}%</strong>
        <span className="newea-bar" aria-hidden="true"><span style={{ width: `${weights[grade][i]}%` }} /></span>
      </li>)}</ul>
      {grade === "III" && <p>NEWEA’s published Grade III percentages add up to 99%.</p>}
      <a className="us-text-link" href={neweaBrochure} target="_blank" rel="noopener noreferrer">NEWEA exam outline (PDF)</a>
    </aside>
  </div>;
}

export default function NeweaPractice({ grade, onSelect }: {
  grade?: NeweaGrade;
  onSelect: (grade: NeweaGrade) => void;
}) {
  return <section id="newea-practice" aria-labelledby="newea-title">
    <span className="us-kicker">New England · Free practice</span>
    <h2 id="newea-title">NEWEA collection systems</h2>
    <p>Choose a grade for five original questions with explanations. This independent practice covers NEWEA’s voluntary regional certification, separate from state licensing.</p>
    <div role="group" aria-label="NEWEA grade" className="newea-grades">
      {neweaGrades.map(value => <button key={value} type="button" aria-pressed={grade === value}
        onClick={() => { if (value !== grade) onSelect(value); }}>Grade {value}</button>)}
    </div>
    {grade ? <GradeSession key={grade} grade={grade} /> : <p role="status">We couldn’t identify a single grade in that link. Choose Grade I, II, III or IV to start.</p>}
  </section>;
}

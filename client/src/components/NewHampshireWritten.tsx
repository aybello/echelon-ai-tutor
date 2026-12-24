import { useMemo, useState } from "react";
import type { nhWritten } from "../../../server/wastewaterCourses/newHampshireWritten";

type Exercise = typeof nhWritten[number];

function WrittenExercise({ set }: { set: Exercise }) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [number, setNumber] = useState("");
  const [essay, setEssay] = useState("");
  const [review, setReview] = useState(false);
  const choices = useMemo(() => set.pairs.map(p => p.term).sort(), [set]);
  const matches = set.pairs.filter(({ term }) => answers[term] === term).length;
  const calculated = number.trim() !== "" && Number(number) === set.math.answer;
  return <div className="ww-written">
    <h3>Match each description to a term</h3>
    {set.pairs.map(({ term, meaning }, i) =>
      <div key={term}>
        <label>{i + 1}. {meaning}
          <select disabled={review} value={answers[term] ?? ""} onChange={event => setAnswers({ ...answers, [term]: event.target.value })}>
            <option value="">Choose a term</option>
            {choices.map(t => <option key={t}>{t}</option>)}
          </select>
        </label>
        {review && <p>{answers[term] === term ? "Correct" : "Best match · " + term}</p>}
      </div>)}
    <h3>Work the calculation</h3>
    <p>{set.math.prompt}</p>
    <label>Answer in {set.math.unit}
      <input inputMode="decimal" type="number" step="any" value={number} readOnly={review}
        onChange={event => setNumber(event.target.value)} />
    </label>
    {review && <p><strong>{calculated ? "Correct" : "Worked solution"}</strong> · {set.math.work}</p>}
    {set.essay && <>
      <h3>Write your response</h3>
      <p>{set.essay.prompt}</p>
      <label>Your response
        <textarea rows={5} maxLength={5000} readOnly={review} value={essay} onChange={event => setEssay(event.target.value)} />
      </label>
      {review && <>
        <strong>Compare your response with these points</strong>
        <ul>{set.essay.points.map(point => <li key={point}>{point}</li>)}</ul>
      </>}
    </>}
    <button type="button" onClick={() => setReview(!review)}>{review ? "Edit answers" : "Check written practice"}</button>
    {review && <p role="status">{matches} of {set.pairs.length} matches correct. Calculation {calculated ? "correct." : "needs review."}
      {set.essay && " Review your essay using the checklist."}</p>}
  </div>;
}

/** Supplemental practice. No upload, credit, results write or changes to a signed mock. */
export default function NewHampshireWritten({ sets }: { sets: Exercise[] }) {
  const [index, setIndex] = useState(0);
  return <details className="ww-benchmark ww-mock-settings">
    <summary>New Hampshire · Practise the written questions</summary>
    <p>Practise matching and math for Grades I–IV. Grades III and IV also include an essay.
      These examples are untimed and separate from your mock score.</p>
    <a href="https://www.des.nh.gov/wastewater-operator-faq" target="_blank" rel="noopener noreferrer">Check the NHDES exam requirements ↗</a>
    <p>Answers stay here until you start a mock or leave the page.</p>
    <label>Written practice grade
      <select value={index} onChange={e => setIndex(Number(e.target.value))}>
        {sets.map((set, i) => <option key={set.grade} value={i}>Grade {set.grade}</option>)}
      </select>
    </label>
    {sets.map((set, i) => <div hidden={index !== i} key={set.grade}><WrittenExercise set={set} /></div>)}
  </details>;
}

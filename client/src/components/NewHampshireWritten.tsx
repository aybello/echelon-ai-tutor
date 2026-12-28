import { useLayoutEffect, useMemo, useState } from "react";
import type { nhWritten } from "../../../server/wastewaterCourses/newHampshireWritten";

type Exercise = typeof nhWritten[number];

type Responses = { answers: Record<string, string>; number: string; essay: string; review: boolean };

// One in-memory scratchpad per verified edition and owner. Never put an essay
// in the signed attempt, browser storage or the course RPC payload.
export function createWrittenDraft(owner: string) {
  return { owner, index: 0, expanded: false, grades: new Map<string, Responses>() };
}
export type WrittenDraft = ReturnType<typeof createWrittenDraft>;

function WrittenExercise({ set, draft }: { set: Exercise; draft: WrittenDraft }) {
  const saved = draft.grades.get(set.grade);
  const [answers, setAnswers] = useState<Record<string, string>>(saved?.answers ?? {});
  const [number, setNumber] = useState(saved?.number ?? "");
  const [essay, setEssay] = useState(saved?.essay ?? "");
  const [review, setReview] = useState(saved?.review ?? false);
  useLayoutEffect(() => {
    draft.grades.set(set.grade, { answers, number, essay, review });
  }, [draft, set.grade, answers, number, essay, review]);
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
export default function NewHampshireWritten({ sets, draft }: { sets: Exercise[]; draft: WrittenDraft }) {
  const [index, setIndex] = useState(draft.index);
  const [expanded, setExpanded] = useState(draft.expanded);
  useLayoutEffect(() => {
    draft.index = index;
    draft.expanded = expanded;
  }, [draft, index, expanded]);
  return <details className="ww-benchmark ww-mock-settings" open={expanded}
    onToggle={event => setExpanded(event.currentTarget.open)}>
    <summary>New Hampshire · Practise the written questions</summary>
    <p>Practise matching and math for Grades I–IV. Grades III and IV also include an essay.
      These examples are untimed and separate from your mock score.</p>
    <a href="https://www.des.nh.gov/wastewater-operator-faq" target="_blank" rel="noopener noreferrer">Check the NHDES exam requirements ↗</a>
    <p>Answers stay in this tab until you leave written practice, start a mock or lose access.</p>
    <label>Written practice grade
      <select value={index} onChange={e => setIndex(Number(e.target.value))}>
        {sets.map((set, i) => <option key={set.grade} value={i}>Grade {set.grade}</option>)}
      </select>
    </label>
    {sets.map((set, i) => <div hidden={index !== i} key={set.grade}><WrittenExercise set={set} draft={draft} /></div>)}
  </details>;
}

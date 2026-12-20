import { useId, useState } from "react";
import { ArrowUpRight, CheckCircle2, FileText } from "lucide-react";
import { nyGrade, nyGradeGroups, treatment, type NYWastewaterStream, type Practice } from "@/lib/nyWastewaterGuide";
import { PracticePrompt } from "./PracticeQuiz";
import "./StudyGuide.css";
import "./NYWastewaterGuide.css";

function Calculation({ example, grade }: { example: Practice; grade: string }) {
  const [value, setValue] = useState("");
  const [result, setResult] = useState<"correct" | "incorrect" | "invalid">();
  const id = useId();
  return <div className="practice-screen learning-redesign focused-practice" data-study-questions>
    <div className="qs-question-card ny-exercise">
      <PracticePrompt promptId={id + "-question"} module={`Grade ${grade} · ${example.topic}`} isCalculation question={example.question} />
      <form aria-labelledby={id + "-question"} onSubmit={event => {
        event.preventDefault();
        const answer = value.trim();
        const numeric = /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(answer);
        setResult(!numeric ? "invalid" : Number(answer.replaceAll(",", "")) === example.answer ? "correct" : "incorrect");
      }}>
        <label htmlFor={id}>Your answer ({example.unit})</label>
        <div className="ny-answer">
          <input id={id} inputMode="decimal" autoComplete="off" value={value}
            aria-invalid={result === "invalid"} aria-describedby={id + "-feedback"}
            onChange={event => { setValue(event.target.value); setResult(undefined); }} />
          <button type="submit" className="us-action">Check answer</button>
        </div>
        <div id={id + "-feedback"} role="status" className="ny-feedback" data-result={result}>
          {result === "invalid" && "Enter a number without units."}
          {result === "incorrect" && <>Try again. {example.hint}</>}
          {result === "correct" && <strong><CheckCircle2 size={18} aria-hidden /> Correct. {example.answer.toLocaleString("en-US")} {example.unit}</strong>}
        </div>
      </form>
      <details><summary>Show worked solution</summary><p>{example.solution}</p></details>
    </div>
  </div>;
}

type Props = {
  stream: NYWastewaterStream;
  requested: string | null;
  onSelect: (grade: string) => void;
};

export default function NYWastewaterGuide({ stream, requested, onSelect }: Props) {
  const item = nyGrade(stream, requested);
  const isTreatment = stream === treatment;
  const program = isTreatment ? "certification" : "voluntary-collections";
  return <section className="ny-guide" data-ny-guide={stream} aria-labelledby="ny-guide-title">
    <div className="ny-picker">
      <div>
        <h2 id="ny-guide-title">Choose your New York grade</h2>
        <p>{isTreatment
          ? "Use the grade on your exam notice. An A indicates activated sludge. Grade 2 and Grade 2A have different study outlines."
          : "NYWEA offers voluntary collection system certification. Choose the grade on your notice. The A grades belong to wastewater treatment."}</p>
        <a className="us-text-link" href={`https://nywea.org/operator-certification/${program}/`} target="_blank" rel="noopener noreferrer">
          NYWEA {isTreatment ? "treatment" : "collection"} requirements <ArrowUpRight aria-hidden size={16} />
        </a>
      </div>
      <div className="ny-groups">
        {nyGradeGroups(stream).map(group => <fieldset key={group.label}>
          <legend>{group.label}</legend>
          <div>{group.grades.map(({ grade }) => <button key={grade} type="button"
            aria-pressed={grade === item?.grade} aria-label={`Grade ${grade}`}
            onClick={() => onSelect(grade)}>{grade}</button>)}</div>
        </fieldset>)}
        {requested !== null && !item && <p role="alert">We couldn’t match that grade to this program. Choose one of the grades above.</p>}
      </div>
    </div>
    <div role="status" className="sr-only">{item && `Showing Grade ${item.grade} study topics and practice.`}</div>
    {item && <div className="guide-practice-layout" key={stream + item.grade} data-ny-grade={item.grade}>
      <Calculation example={item.practice} grade={item.grade} />
      <aside className="us-card guide-outline" aria-label={`Grade ${item.grade} study outline`}>
        <span className="ny-eyebrow"><FileText aria-hidden size={17} /> Grade {item.grade} · Study outline</span>
        <h3>Where to focus</h3>
        <p><a className="font-semibold text-blue-800 underline" href={item.examFormat} target="_blank" rel="noopener noreferrer">NYWEA</a>{" "}
          lists {item.questions} questions in three hours for Grade {item.grade}.
          {item.unscored > 0 && <> Of those, {item.unscored} are unscored.</>} Check your exam notice for the current format.</p>
        <p>The WPI study outline groups the 100 scored questions by topic.</p>
        <ul>{item.topics.map(({ area, count }) => <li key={area}>
          <span>{area}</span><strong>{count}</strong>
          <span className="guide-topic-bar" aria-hidden="true"><span style={{ width: count + "%" }} /></span>
        </li>)}</ul>
        <p>{item.math} of the 100 scored questions involve calculations.</p>
        <a className="us-action" href="#ny-grade-plan">Study Grade {item.grade} and try 12 questions</a>
        <a className="us-text-link" href={item.outline} target="_blank" rel="noopener noreferrer">
          Open Grade {item.grade} outline (PDF) <ArrowUpRight aria-hidden size={16} />
        </a>
      </aside>
    </div>}
  </section>;
}

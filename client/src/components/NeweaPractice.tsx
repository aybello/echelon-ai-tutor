import StudyQuestions from "./StudyQuestions";
import { neweaGrades, type NeweaGrade } from "@/lib/newea";
import { neweaBrochure, practice, topics, weights } from "@/lib/neweaPractice";
import CollectionLiftStation from "./CollectionLiftStation";
import "./NeweaPractice.css";

function GradeSession({ grade }: { grade: NeweaGrade }) {
  return <div className="newea-layout" data-newea-grade={grade}>
    <StudyQuestions pool={practice[grade]} topics={topics} title={`Grade ${grade}`} retry={`Try Grade ${grade} again`} />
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

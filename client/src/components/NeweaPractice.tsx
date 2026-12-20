import { Link, useSearch } from "wouter";
import { guidePracticeHref } from "@shared/usGuidePractice";
import { neweaGrades, type NeweaGrade } from "@/lib/newea";
import { neweaBrochure, topics, weights } from "@/lib/neweaPractice";
import CollectionLiftStation from "./CollectionLiftStation";
import "./StudyGuide.css";

function GradeSession({ grade }: { grade: NeweaGrade }) {
  const search = useSearch();
  return <div className="guide-practice-layout" data-newea-grade={grade}>
    <div className="us-card">
      <span className="us-kicker">Free practice</span>
      <h3>Grade {grade} collection systems</h3>
      <p>Try a question from each exam topic and review your answers.</p>
      <Link className="us-action" href={guidePracticeHref(search)}>Practice 5 questions</Link>
    </div>
    <aside className="us-card guide-outline" aria-label="NEWEA topic weights">
      <CollectionLiftStation />
      <h3>Grade {grade} exam topics</h3>
      <p>NEWEA lists 100 multiple-choice questions on the exam. This set gives you one per topic.</p>
      <ul>{topics.map((topic, i) => <li key={topic}>
        <span>{topic}</span><strong>{weights[grade][i]}%</strong>
        <span className="guide-topic-bar" aria-hidden="true"><span style={{ width: `${weights[grade][i]}%` }} /></span>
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
    <h2 id="newea-title">NEWEA collection systems</h2>
    <p>Choose a grade for five original questions with explanations. This independent practice covers NEWEA’s voluntary regional certification, separate from state licensing.</p>
    <div role="group" aria-label="NEWEA grade" className="newea-grades">
      {neweaGrades.map(value => <button key={value} type="button" aria-pressed={grade === value}
        onClick={() => { if (value !== grade) onSelect(value); }}>Grade {value}</button>)}
    </div>
    {grade ? <GradeSession key={grade} grade={grade} /> : <p role="status">We couldn’t identify a single grade in that link. Choose Grade I, II, III or IV to start.</p>}
  </section>;
}

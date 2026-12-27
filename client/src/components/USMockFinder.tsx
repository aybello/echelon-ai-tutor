import { useEffect, useMemo, useState } from "react";
import { ArrowRight, ChevronDown, Clock3, ListChecks } from "lucide-react";
import { getUSProgramCoverage, resolveUSProgram, US_STREAMS, type USStateConfig, type USStreamKey } from "@shared/usExamRouting";
import { mockCourses, type MockChoice } from "@/lib/usMockFinder";
import "./USMockFinder.css";

function timing(minutes: number) {
  const hours = Math.floor(minutes / 60);
  return [hours && hours + " hr", minutes % 60 && minutes % 60 + " min"].filter(Boolean).join(" ");
}

function Preview({ choice, course, authority }: { choice: MockChoice; course: string; authority?: string }) {
  const sitting = choice.sharedClock;
  const writing = choice.parts.length > 1 && !sitting;
  return <div className="usmf-preview">
    <div aria-live="polite" aria-atomic="true">
      <h4>{course}</h4>
      {choice.parts.map(part => <div className="usmf-part" key={part.label}>
        {(sitting || writing) && <strong>{part.label}</strong>}
        <dl>
          <div><dt>{part.target === "Self-assessment" ? "Prompts" : "Questions"}</dt>
            <dd>{part.questions}{part.unscored > 0 && <small>{part.questions - part.unscored} scored · {part.unscored} unscored</small>}</dd>
          </div>
          <div><dt>{sitting ? "Shared clock" : "Time limit"}</dt><dd>{timing(part.minutes)}</dd></div>
          <div><dt>{part.target === "Self-assessment" ? "Review" : "Practice target"}</dt><dd>{part.target}</dd></div>
        </dl>
      </div>)}
      {choice.note && <p>{choice.note}</p>}
    </div>
    <div className="usmf-next">
      <a className="usmf-action" href={choice.href}>Open mock setup <ArrowRight aria-hidden size={17} /></a>
      <p>Full practice requires course access. Check your exam notice for the official format.
        {authority && <> <a href={authority} rel="noopener noreferrer" target="_blank">Program information</a></>}</p>
    </div>
  </div>;
}

type Props = {
  state: USStateConfig;
  initialStream?: USStreamKey;
  product?: string;
  grade?: string;
  nextChange?: number;
};

// Keep selections local. Visiting the state reference must never create an
// attempt, disturb a saved draft, or propagate unrelated search parameters.
export default function USMockFinder({ state, initialStream, product, grade, nextChange }: Props) {
  const [open, setOpen] = useState(false);
  const [subject, setSubject] = useState<USStreamKey | undefined>(initialStream);
  const [courseKey, setCourseKey] = useState(product);
  const [format, setFormat] = useState<string>();
  const [prefill, setPrefill] = useState(true);
  const courses = useMemo(() => open && subject ? mockCourses(state, subject) : [], [open, state, subject, nextChange]);
  const onlyCourse = courses.length === 1 ? courses[0].key : undefined;
  // Keep the currently displayed course when new choices become available.
  useEffect(() => {
    if (nextChange !== undefined && !courseKey && onlyCourse) setCourseKey(onlyCourse);
  }, [courseKey, onlyCourse, nextChange]);
  const selectedKey = courseKey ?? (prefill ? product : undefined) ?? onlyCourse;
  const selected = courses.find(c => c.key === selectedKey);
  const choices = selected?.choices ?? [];
  const requested = prefill && grade ? choices.find(c =>
    new URLSearchParams(c.href.split("?")[1]).get("grade") === grade) : undefined;
  const choice = choices.find(c => c.label === format) ?? requested ?? (choices.length === 1 ? choices[0] : undefined);
  const evidence = state.programs.find(p => p.stream === subject);
  const program = evidence && resolveUSProgram(evidence);
  const coverage = program && getUSProgramCoverage(program);
  const limited = coverage?.kind === "exam-not-offered" || coverage?.kind === "no-separate-state-class";

  return <section id="mock-exams" className="usmf" aria-labelledby="usmf-title">
    <h3><button type="button" aria-expanded={open} aria-controls="usmf-panel" onClick={() => setOpen(!open)}>
      <span className="usmf-icon"><ListChecks size={23} aria-hidden /></span>
      <span><strong id="usmf-title">Find a mock exam</strong><small>Check the grade, timing and scoring before you start.</small></span>
      <ChevronDown size={21} aria-hidden />
    </button></h3>
    <div id="usmf-panel" hidden={!open}>
      <div className="usmf-fields">
        <label>Certification stream
          <select value={subject ?? ""} onChange={e => {
            setSubject(US_STREAMS.find(item => item.key === e.target.value)?.key);
            setCourseKey(undefined); setFormat(undefined); setPrefill(false);
          }}>
            <option value="">Choose a stream</option>
            {US_STREAMS.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
          </select>
        </label>
        <label>Course
          <select disabled={!courses.length} value={selected?.key ?? ""} onChange={e => {
            setCourseKey(e.target.value || undefined); setFormat(undefined); setPrefill(false);
          }}>
            {!selected && <option value="">Choose a course</option>}
            {courses.map(c => <option key={c.key} value={c.key}>{c.name}</option>)}
          </select>
        </label>
        <label>Grade or format
          <select value={choice?.label ?? ""} disabled={!choices.length} onChange={e => { setFormat(e.target.value); setPrefill(false); }}>
            {!choice && <option value="">Choose a format</option>}
            {choices.map(c => <option key={c.label} value={c.label}>{c.label}</option>)}
          </select>
        </label>
      </div>
      {limited && <p className="usmf-scope" role="status">
        <strong>{coverage.label}. </strong>
        {coverage.kind === "exam-not-offered" && program?.note ? program.note : coverage.note}
      </p>}
      {program?.examSystem === "unverified" && choice && <p className="usmf-scope" role="status">
        <strong>Independent practice. </strong>
        Echelon sets the question count, time limit and target below. Confirm the official format for your grade with the certifying authority.
      </p>}
      {open && subject && !courses.length && <p role="status">No mock is listed for this stream. Check the exam details below.</p>}
      {choice && selected && <Preview choice={choice} course={selected.name} authority={program?.authorityUrl} />}
      {!choice && selected && <p className="usmf-hint" role="status"><Clock3 size={17} aria-hidden />
        Choose a grade or format to see the practice settings for {selected.name}.</p>}
    </div>
  </section>;
}

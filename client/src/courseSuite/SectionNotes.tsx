import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { BookOpen, Calculator, CheckCircle2, ChevronLeft, ChevronRight, Lightbulb, ListChecks, TriangleAlert } from 'lucide-react';
import { workedExampleSteps, type StudyLesson } from '@shared/courseSuite';
import './SectionNotes.css';

/** True when a lesson carries the structured study fields, not only lesson text. */
export function hasStudyNotes(lesson: StudyLesson) {
  return Boolean(lesson.topics?.length || lesson.keyFacts?.length);
}

function KeyFacts({ lesson }: { lesson: StudyLesson }) {
  if (!lesson.keyFacts?.length) return null;
  return <section className='section-notes-block' aria-labelledby={`facts-${lesson.area}`}>
    <h3 id={`facts-${lesson.area}`}><ListChecks size={18} aria-hidden='true' />Key facts to remember</h3>
    <dl className='section-notes-facts'>
      {lesson.keyFacts.map(fact => <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}
    </dl>
  </section>;
}

function Formulas({ lesson }: { lesson: StudyLesson }) {
  if (!lesson.formulas?.length) return null;
  return <section className='section-notes-block section-notes-formulas' aria-labelledby={`formulas-${lesson.area}`}>
    <h3 id={`formulas-${lesson.area}`}><Calculator size={18} aria-hidden='true' />Formulas</h3>
    <ul>
      {lesson.formulas.map(f => <li key={f.name}>
        <span className='section-notes-formula-name'>{f.name}</span>
        <code>{f.formula}</code>
        {f.note && <span className='section-notes-formula-note'>{f.note}</span>}
      </li>)}
    </ul>
  </section>;
}

function Mistakes({ lesson }: { lesson: StudyLesson }) {
  if (!lesson.mistakes?.length) return null;
  return <section className='section-notes-block section-notes-mistakes' aria-labelledby={`mistakes-${lesson.area}`}>
    <h3 id={`mistakes-${lesson.area}`}><TriangleAlert size={18} aria-hidden='true' />Common mistakes</h3>
    <ul>{lesson.mistakes.map(line => <li key={line}>{line}</li>)}</ul>
  </section>;
}

function WorkedExample({ lesson }: { lesson: StudyLesson }) {
  const { problem, steps } = workedExampleSteps(lesson.workedExample);
  return <section className='section-notes-block section-notes-example' aria-labelledby={`example-${lesson.area}`}>
    <h3 id={`example-${lesson.area}`}><Lightbulb size={18} aria-hidden='true' />Worked example</h3>
    {steps.length > 0
      ? <><p className='section-notes-problem'>{problem}</p><ol>{steps.map((step, i) => <li key={i}>{step}</li>)}</ol></>
      : <p>{lesson.workedExample}</p>}
  </section>;
}

/** The complete notes for one section, laid out for study rather than reading. */
export function SectionNotesBody({ lesson, visual }: { lesson: StudyLesson; visual?: ReactNode }) {
  const structured = hasStudyNotes(lesson);
  return <div className='section-notes-body'>
    {lesson.summary && <p className='section-notes-summary'>{lesson.summary}</p>}
    <section className='section-notes-block section-notes-goals' aria-labelledby={`goals-${lesson.area}`}>
      <h3 id={`goals-${lesson.area}`}><CheckCircle2 size={18} aria-hidden='true' />By the end of this section you can</h3>
      <ul>{lesson.objectives.map(line => <li key={line}>{line}</li>)}</ul>
    </section>
    {visual}
    <KeyFacts lesson={lesson} />
    <Formulas lesson={lesson} />
    {structured
      ? lesson.topics?.map(topic => <section key={topic.heading} className='section-notes-topic'>
          <h3>{topic.heading}</h3>
          <ul>{topic.points.map(point => <li key={point}>{point}</li>)}</ul>
        </section>)
      : <div className='section-notes-topic'>{lesson.lesson.map((line, i) => <p key={i}>{line}</p>)}</div>}
    {lesson.table && <section className='section-notes-block' aria-labelledby={`table-${lesson.area}`}>
      <h3 id={`table-${lesson.area}`}>{lesson.table.title}</h3>
      <div className='section-notes-table-wrap' tabIndex={0} role='region' aria-label={lesson.table.title}>
        <table className='section-notes-table'>
          <thead><tr>{lesson.table.columns.map((c, i) => <th key={i} scope='col'>{c}</th>)}</tr></thead>
          <tbody>{lesson.table.rows.map((row, r) => <tr key={r}>{row.map((cell, c) => c === 0
            ? <th key={c} scope='row'>{cell}</th> : <td key={c}>{cell}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </section>}
    <WorkedExample lesson={lesson} />
    <Mistakes lesson={lesson} />
    <p className='section-notes-takeaway'><strong>Takeaway:</strong> {lesson.takeaway}</p>
    {structured && lesson.lesson.length > 0 && <details className='section-notes-full'>
      <summary><BookOpen size={16} aria-hidden='true' />Read the full lesson</summary>
      <div>{lesson.lesson.map((line, i) => <p key={i}>{line}</p>)}</div>
    </details>}
  </div>;
}

/** A short revision card for one section, shown beside practice questions. */
export function SectionQuickNotes({ lesson }: { lesson: StudyLesson }) {
  if (!hasStudyNotes(lesson)) return <details className='section-notes-quick'>
    <summary>Lesson: {lesson.title}</summary>
    <SectionNotesBody lesson={lesson} />
  </details>;
  return <details className='section-notes-quick'>
    <summary>Quick notes: {lesson.title}</summary>
    <div className='section-notes-body'>
      {lesson.summary && <p className='section-notes-summary'>{lesson.summary}</p>}
      <KeyFacts lesson={lesson} />
      <Formulas lesson={lesson} />
      <Mistakes lesson={lesson} />
    </div>
  </details>;
}

export type ReadingPosition = { area: string; offset: number; expanded: boolean; fieldCase?: string };

type NotesProps = {
  position?: ReadingPosition;
  onLeavePosition?: () => void;
  lessons: readonly StudyLesson[]; answered: number; total: number; intro: string; testId?: string;
  renderVisual?: (area: string) => ReactNode;
  practiceCounts?: Readonly<Record<string, number>>; onPracticeSection?: (area: string, position: ReadingPosition) => void;
};

/** Section list, then one section at a time with previous/next and a practice link. */
export function StudyNotesBook({ position, onLeavePosition, lessons, answered, total, intro, testId, practiceCounts, onPracticeSection, renderVisual }: NotesProps) {
  const [open, setSection] = useState<string | null>(position?.area ?? null);
  const action = useRef<HTMLButtonElement>(null);
  function setOpen(area: string | null) {
    if (position) onLeavePosition?.();
    setSection(area);
  }
  const initial = useRef(position);
  useLayoutEffect(() => {
    const primary = action.current;
    const place = initial.current;
    if (!primary || !place) return;
    const cases = primary.closest("section")?.querySelectorAll<HTMLButtonElement>("[data-field-case]");
    const field = place.fieldCase && cases ? Array.from(cases).find(b => b.dataset.fieldCase === place.fieldCase) : undefined;
    const button = field ?? primary;
    if (field) {
      const panel = field.closest("details");
      if (panel) panel.open = true;
    }
    const details = primary.closest("section")?.querySelector<HTMLDetailsElement>(".section-notes-full");
    if (details) details.open = place.expanded;
    button.focus({ preventScroll: true });
    // History traversal can restore scroll after React commits. Use the action
    // as an anchor even if the user rotated their phone while practising.
    const frame = requestAnimationFrame(() => {
      const top = Math.min(Math.max(0, place.offset), Math.max(0, innerHeight - button.offsetHeight));
      window.scrollBy({ top: button.getBoundingClientRect().top - top, behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  const heading = useRef<HTMLHeadingElement>(null);
  const index = open === null ? -1 : lessons.findIndex(l => l.area === open);
  const lesson = index >= 0 ? lessons[index]! : null;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    heading.current?.focus();
    heading.current?.scrollIntoView?.({ block: 'start' });
  }, [open]);

  if (!lesson) return <section className='section-notes' aria-labelledby='notes-heading' data-testid={testId}>
    <h2 id='notes-heading' ref={heading} tabIndex={-1}>Study notes</h2>
    <p className='section-notes-intro'>{intro}</p>
    <p className='section-notes-progress'>{answered} / {total} practice questions answered.</p>
    <ol className='section-notes-list'>
      {lessons.map(l => <li key={l.area}>
        <button type='button' className='section-notes-card' onClick={() => setOpen(l.area)}>
          <span className='section-notes-letter' aria-hidden='true'>{l.area}</span>
          <span className='section-notes-card-text'>
            <span className='section-notes-card-title'>Section {l.area}: {l.title}</span>
            {l.summary && <span className='section-notes-card-summary'>{l.summary}</span>}
            {practiceCounts?.[l.area] ? <span className='section-notes-card-meta'>{practiceCounts[l.area]} practice questions</span> : null}
          </span>
          <ChevronRight size={18} aria-hidden='true' />
        </button>
      </li>)}
    </ol>
  </section>;

  const prev = lessons[index - 1], next = lessons[index + 1];
  const count = practiceCounts?.[lesson.area];
  return <section className='section-notes' aria-labelledby='notes-heading' data-testid={testId}>
    <button type='button' className='section-notes-back' onClick={() => setOpen(null)}><ChevronLeft size={16} aria-hidden='true' />All sections</button>
    <p className='section-notes-eyebrow'>Section {lesson.area} of {lessons.length}</p>
    <h2 id='notes-heading' ref={heading} tabIndex={-1}>{lesson.title}</h2>
    <SectionNotesBody lesson={lesson} visual={renderVisual?.(lesson.area)} />
    <div className='section-notes-actions'>
      {onPracticeSection && <button type='button' className='section-notes-primary' ref={action} onClick={({ currentTarget }) => onPracticeSection(lesson.area, {
        area: lesson.area,
        offset: currentTarget.getBoundingClientRect().top,
        expanded: !!currentTarget.closest('section')?.querySelector('.section-notes-full[open]'),
      })}>
        Practise Section {lesson.area}{count ? ` (${count} questions)` : ''}
      </button>}
      <div className='section-notes-pager'>
        {prev && <button type='button' onClick={() => setOpen(prev.area)}><ChevronLeft size={16} aria-hidden='true' />Section {prev.area}: {prev.title}</button>}
        {next && <button type='button' onClick={() => setOpen(next.area)}>Section {next.area}: {next.title}<ChevronRight size={16} aria-hidden='true' /></button>}
      </div>
    </div>
  </section>;
}

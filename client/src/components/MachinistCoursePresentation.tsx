import { useId, type ReactNode } from 'react';
import './StudyWorkspace.css';
import './PracticeWorkspace.css';
import './QuizPage.css';
import './MachinistCoursePresentation.css';

const tabs = [['practice', 'Practice Quiz'], ['mock', 'Mock Exam'], ['flashcards', 'Flashcards'], ['games', 'Games'], ['home', 'Notes']] as const;
export type Page = (typeof tabs)[number][0];
type QuestionProps = {
  q: { stem: string; options: string[] };
  value: number | null;
  choose: (i: number) => void;
  locked?: boolean;
  answerKey?: number;
};
type FeedbackProps = { correct: boolean; answer: string; explanation: string; steps: string[] };

export function CourseFrame({ children }: { children: ReactNode }) {
  return <div className="practice-screen learning-redesign machinist-course">{children}</div>;
}

export const COURSE_NAME = 'Ontario 429A / Red Seal Machinist';
export type CourseStat = { value: string | number; label: string };

/** Standard course header: course label, tool title, session stats, then tool links and options (as on QuizShell). */
export function CourseHeading({ title = COURSE_NAME, eyebrow = 'Free course · 250 questions', stats = [], children }:
  { title?: string; eyebrow?: string; stats?: readonly CourseStat[]; children?: ReactNode }) {
  return (
    <section className="practice-header" aria-label="Course session">
      <div className="practice-header-inner">
        <div className="practice-title-row">
          <div>
            <span className="workspace-eyebrow">{eyebrow}</span>
            <h1>{title}</h1>
          </div>
        </div>
        {stats.length > 0 && (
          <div className="practice-session-stats" aria-live="polite">
            {stats.map(stat => <span key={stat.label}><strong>{stat.value}</strong> {stat.label}</span>)}
          </div>
        )}
        {children}
      </div>
    </section>
  );
}

const icons: Record<Page, string> = { practice: '✏️', mock: '⏱️', flashcards: '🗂️', games: '🎮', home: '📘' };
export const pageTitles: Record<Page, string> = { practice: 'Practice Quiz', mock: 'Mock Exam', flashcards: 'Flashcards', games: 'Games', home: 'Notes' };

/** Tool links styled as the standard quick-link pills. */
export function CourseTabs({ page, onChange }: { page: Page; onChange: (page: Page) => void }) {
  return (
    <nav aria-label="Course sections" className="practice-quick-links machinist-tool-links">
      {tabs.map(([id, label]) => (
        <button type="button" key={id} value={id} className="practice-mode-shortcut" aria-pressed={page === id} onClick={() => onChange(id)}>
          <span aria-hidden="true" className="machinist-tool-icon">{icons[id]}</span>{label}
        </button>
      ))}
    </nav>
  );
}

/** Header plus content area for loading, paused and error states before the workspace is ready. */
export function CourseShell({ children }: { children: ReactNode }) {
  return <><CourseHeading eyebrow="Free course · 250 questions" title={COURSE_NAME} /><div className="practice-content">{children}</div></>;
}

export function TopicBadge({ area, label }: { area: string; label: string }) {
  return <span className="machinist-topic-badge" data-area={area}>{label}</span>;
}

export function QuestionOptions({ q, value, choose, locked = false, answerKey }: QuestionProps) {
  const group = useId();
  return (
    <fieldset className="machinist-options" disabled={locked}>
      <legend data-testid="practice-question">{q.stem}</legend>
      {q.options.map((text, i) => {
        const selected = value === i;
        const state = i === answerKey ? 'correct' : !selected ? 'default'
          : answerKey === undefined ? 'selected' : 'wrong';
        const note = state === 'correct' ? 'Correct answer' : selected ? 'Your answer' : null;
        return (
          <label key={i} className="qs-option" data-state={state}>
            <input type="radio" name={group} value={i} checked={selected} onChange={() => choose(i)} />
            <span className="qs-option-letter" aria-hidden="true">{'ABCD'[i]}</span>
            <span className="qs-option-text">{text}</span>
            {note && <small>{note}</small>}
          </label>
        );
      })}
    </fieldset>
  );
}

export function AnswerFeedback({ correct, answer, explanation, steps }: FeedbackProps) {
  return (
    <section className="practice-explanation" role="status">
      <span className="practice-result-label" data-state={correct ? 'correct' : 'wrong'}>
        {correct ? 'Correct.' : 'Not correct.'}
      </span>
      <div className="practice-explanation-content">
        <strong>Answer: {answer}</strong>
        <p>{explanation}</p>
      </div>
      {steps.length > 0 && (
        <div className="practice-solution">
          <h3>Solution steps</h3>
          <ol className="practice-solution-list">
            {steps.map((step, i) => (
              <li className="practice-solution-step" key={i}>
                <span className="practice-solution-number" aria-hidden="true">{i + 1}</span>
                <span className="practice-solution-body">{step}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}

import { useId, type ReactNode } from 'react';
import { Cog } from 'lucide-react';
import { getMobileWorkspaceTabs } from "@/lib/courseNavigation";
import { CourseToolbar, type ToolbarIdentity } from './CourseToolbar';
import { courseSuiteTabs, MACHINIST_429A_SUITE, type SuitePage, type SuiteTab } from '@shared/courseSuite';
import './StudyWorkspace.css';
import './PracticeWorkspace.css';
import './QuizPage.css';
import './MachinistCoursePresentation.css';

const defaultTabs = courseSuiteTabs(MACHINIST_429A_SUITE.locale);
export type Page = SuitePage;
type QuestionProps = {
  q: { stem: string; options: readonly string[] };
  value: number | null;
  choose: (i: number) => void;
  locked?: boolean;
  answerKey?: number;
};
type FeedbackProps = { correct: boolean; answer: string; explanation: string; steps: readonly string[] };

export function CourseFrame({ children }: { children: ReactNode }) {
  return <div className="practice-screen learning-redesign machinist-course">{children}</div>;
}

export const COURSE_NAME = MACHINIST_429A_SUITE.displayName;
const courseSummary = `${MACHINIST_429A_SUITE.access.label} · ${MACHINIST_429A_SUITE.practiceCount + MACHINIST_429A_SUITE.exam.poolSize} questions`;
export type CourseStat = { value: string | number; label: string };

/** Standard course header: course label, tool title, session stats, then tool links and options (as on QuizShell). */
export function CourseHeading({ title = COURSE_NAME, eyebrow = courseSummary, stats = [], children }:
  { title?: string; eyebrow?: string; stats?: readonly CourseStat[]; children?: ReactNode }) {
  return (
    <section className="practice-header" aria-label="Course session">
      <div className="practice-header-inner">
        <div className="practice-title-row">
          <div>{eyebrow && <span className="workspace-eyebrow">{eyebrow}</span>}<h1>{title}</h1></div>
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

export const pageTitles = Object.fromEntries(defaultTabs.map(t => [t.id, t.title])) as Record<Page, string>;
export function CourseTabs({ tabs = defaultTabs, page, onChange, identity }: {
  tabs?: readonly SuiteTab[]; page: Page; onChange: (page: Page) => void; identity?: ToolbarIdentity;
}) {
  const tools = tabs.map(({ id, title }) => ({
    kind: id === 'home' ? 'notes' as const : id, value: id, accessibleName: title,
    label: title === 'Practice Quiz' ? 'Practice' : title, select: () => onChange(id),
  }));
  const { primaryTabs, secondaryTabs } = getMobileWorkspaceTabs(tools);
  return <CourseToolbar className="suite-tools" desktopLabel="Course sections" mobileLabel="Course sections"
    {...(identity ?? { title: COURSE_NAME, region: 'Ontario · 429A · Free course', name: 'Red Seal Machinist', mark: <Cog size={22} aria-hidden="true" /> })}
    tabs={tools} primary={primaryTabs} secondary={secondaryTabs}
    active={page === 'home' ? 'notes' : page} locationKey={page} />;
}

export function CourseShell({ children }: { children: ReactNode }) {
  return <><CourseHeading /><div className="practice-content">{children}</div></>;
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
          <label key={i} className="qs-option mes-option-btn" data-state={state}>
            <input type="radio" name={group} value={i} checked={selected} onChange={() => choose(i)} />
            <span className="mes-choice-letter" aria-hidden="true">{String.fromCharCode(65 + i)}.</span>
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
      <span className="practice-result-label" data-state={correct ? 'correct' : 'wrong'}>{correct ? 'Correct.' : 'Not correct.'}</span>
      <div className="practice-explanation-content"><strong>Answer: {answer}</strong><p>{explanation}</p></div>
      {steps.length > 0 && (
        <div className="practice-solution"><h3>Solution steps</h3>
          <ol className="practice-solution-list">
            {steps.map((step, i) => (
              <li className="practice-solution-step" key={i}>
                <span className="practice-solution-number" aria-hidden="true">{i + 1}</span><span className="practice-solution-body">{step}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}

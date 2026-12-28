import type { ToolbarIdentity } from '@/components/CourseToolbar';
import type { ComponentType, ReactNode } from 'react';
import { MACHINIST_429A_SUITE, courseSuiteTabs, durationLabel, prepareCourseStudy, type CourseSuiteDefinition, type CourseSuiteMetadata, type CourseSuiteRegistry, type PreparedCourseStudy, type Flashcard, type StudyLesson, type SuitePage, type SuitePracticePrompt } from '@shared/courseSuite';
import { CourseHeading, CourseTabs, type CourseStat } from '@/components/MachinistCoursePresentation';
import { CourseSuiteTutorProvider, type SuiteTutorSend } from './CourseSuiteTutor';
import { FlashcardDeck, MatchGame, StudyNotes, type FlashcardProgress, type MatchProgress } from './StudyTools';

/** Grade-specific presentation after the base course metadata has been verified. */
export type MockFormat = { questions: number; unscored?: number; passPercent?: number; durationMinutes?: number };
export type AssessmentProps<A, P> = { mockFormat?: MockFormat; onExit?: () => void; authority: A; session: P; course: CourseSuiteDefinition; study: PreparedCourseStudy; inSuite: true; notice?: ReactNode; mockSettings?: ReactNode };
/** Bind an existing assessment engine once, keeping its own attempt/progress contract. */
export interface AssessmentDriver<A, P> {
  family: CourseSuiteDefinition['family'];
  check(authority: A, study: PreparedCourseStudy): void;
  Practice: ComponentType<AssessmentProps<A, P>>;
  Mock: ComponentType<AssessmentProps<A, P>>;
}
export interface BoundCourseSuite<A, P> {
  course: CourseSuiteDefinition; owner: string; authority: A; study: PreparedCourseStudy; tutor: SuiteTutorSend; driver: AssessmentDriver<A, P>;
}
type Files<T> = Readonly<Record<string, readonly T[]>>;
export interface StudySources { practice: Files<SuitePracticePrompt>; lessons: Files<StudyLesson>; cards: Files<Flashcard> }
function read<T>(files: Files<T>, ref: string) {
  if (!files || !Object.prototype.hasOwnProperty.call(files, ref)) throw new Error(`Course suite: missing study source ${ref}`);
  return files[ref]!;
}
export function bindCourseSuite<A, P>(registry: CourseSuiteRegistry,
  adapter: { key: string; metadata: CourseSuiteMetadata; owner: string; assessment: A; tutor: SuiteTutorSend }, driver: AssessmentDriver<A, P>, sources: StudySources,
): BoundCourseSuite<A, P> {
  const course = registry.byKey(adapter.key), meta = adapter.metadata;
  if (!adapter.owner?.trim() || meta?.key !== course.key || meta.version !== course.version || meta.authority !== course.access.authority) throw new Error('Course suite: authority or scope mismatch');
  for (const field of ['practice', 'mock', 'lessons', 'cards'] as const) {
    if (meta.sources?.[field] !== course.sources[field]) throw new Error(`Course suite: ${field} source mismatch`);
  }
  for (const field of ['questions', 'poolSize', 'durationMinutes', 'passPercent', 'pool'] as const) {
    if (meta.exam?.[field] !== course.exam[field]) throw new Error(`Course suite: exam ${field} mismatch`);
  }
  // Signed-split working controls currently support English only, independently of the tab labels.
  if (course.family === 'signed-split' && course.locale !== 'en') throw new Error(`Course suite: unsupported locale ${course.locale}; signed-split supports English only`);
  if (driver?.family !== course.family || typeof driver.check !== 'function' || typeof driver.Practice !== 'function' || typeof driver.Mock !== 'function') throw new Error('Course suite: missing practice or mock driver');
  if (typeof adapter.tutor !== 'function') throw new Error('Course suite: missing tutor transport');
  const study = prepareCourseStudy(course, read(sources.practice, course.sources.practice), read(sources.lessons, course.sources.lessons), read(sources.cards, course.sources.cards));
  driver.check(adapter.assessment, study);
  return { course, owner: adapter.owner, authority: adapter.assessment, tutor: adapter.tutor, study, driver };
}

export function CourseSuiteHost<A, P>({ binding, session, page, onPage, answered, flashcards, game, onFlashcards, onGame, notice, mockSettings, toolPrefix = 'course-suite', onPracticeSection, renderVisual, persistProgress, mockFormat, navigation }: {
  navigation?: ToolbarIdentity;
  mockSettings?: ReactNode;
  /** Omitted selects the base exam. Null requires a valid choice before opening a mock. */
  mockFormat?: MockFormat | null;
  persistProgress?: boolean;
  binding: BoundCourseSuite<A, P>; session: P; page: SuitePage; onPage: (page: SuitePage) => void; answered: number;
  flashcards?: FlashcardProgress; game?: MatchProgress; onFlashcards: (s: FlashcardProgress) => void; onGame: (s: MatchProgress) => void; notice?: ReactNode; toolPrefix?: string;
  renderVisual?: (area: string) => ReactNode;
  /** Opens practice filtered to one section, from that section's notes. */
  onPracticeSection?: (area: string) => void;
}) {
  const { course, study, driver: { Practice, Mock } } = binding;
  const exam = mockFormat ? { ...course.exam, ...mockFormat } : course.exam;
  const mockIntro = mockFormat === null
    ? 'Choose an available exam in the Mock Exam tab to see its length and time limit.'
    : mockFormat
    ? `The selected grade has ${exam.questions} questions in its timed mock (${durationLabel(exam.durationMinutes)}).`
    : exam.questions < exam.poolSize
    ? `The timed mock (${durationLabel(exam.durationMinutes)}) draws ${exam.questions} questions from a ${exam.pool === 'reserved' ? 'separate ' : ''}pool of ${exam.poolSize}.`
    : `The timed mock (${durationLabel(exam.durationMinutes)}) uses ${exam.pool === 'reserved' ? 'a separate set' : 'a pool'} of ${exam.poolSize} questions.`;
  const tabs = courseSuiteTabs(course.locale);
  const selected = tabs.find(t => t.id === page);
  if (!selected) throw new Error('Course suite: unregistered study page');
  const assessment = { authority: binding.authority, session, course, study, inSuite: true as const };
  const done = { value: `${answered} / ${study.practice.length}`, label: 'answered' }, sections = { value: study.lessons.length, label: 'sections' };
  const exit = () => onPage('home');
  const practiceCounts: Record<string, number> = {};
  for (const q of study.practice) practiceCounts[q.area] = (practiceCounts[q.area] ?? 0) + 1;
  // Each navigable tool has both its session stats and its working view. Only
  // the selected element mounts; switching tabs cannot start or resume a mock.
  const views: Record<SuitePage, { stats: CourseStat[]; view: ReactNode }> = {
    practice: { stats: [done, sections], view: <Practice {...assessment} notice={notice} /> },
    mock: {
      stats: [], view: mockFormat === null ? null : <Mock {...assessment} notice={notice} mockSettings={mockSettings} mockFormat={mockFormat} onExit={exit} />,
    },
    flashcards: { stats: [{ value: study.deck.length, label: 'cards' }, sections], view: <FlashcardDeck persistProgress={persistProgress} deck={study.deck} testId={`${toolPrefix}-flashcards`} initialState={flashcards} onStateChange={onFlashcards} onExit={exit} /> },
    games: { stats: [{ value: study.rounds.length, label: 'rounds' }, sections], view: <MatchGame rounds={study.rounds} testId={`${toolPrefix}-match-game`} initialState={game} onStateChange={onGame} onExit={exit} /> },
    home: { stats: [sections, done], view: <StudyNotes lessons={study.lessons} total={study.practice.length} answered={answered} testId={`${toolPrefix}-notes`}
      practiceCounts={practiceCounts} onPracticeSection={onPracticeSection} renderVisual={renderVisual}
      intro={`${study.lessons.length} sections. Open one to study its key facts, formulas and a worked example, then practise its questions. ${mockIntro}`} /> },
  };
  const { stats, view } = views[selected.id];
  return <CourseSuiteTutorProvider key={JSON.stringify([course.key, course.version, binding.owner])} binding={binding}>
    <CourseTabs identity={navigation ?? (course.key === MACHINIST_429A_SUITE.key ? undefined : {
      title: course.displayName, name: course.displayName, region: course.access.label, mark: selected.icon,
    })} tabs={tabs} page={page} onChange={onPage} />
    {page === 'practice' ? <>
      <h1 className="sr-only">{selected.title}</h1>
      {view}
    </> : page === 'mock' && mockFormat !== null ? view : <>
      <CourseHeading eyebrow="" title={selected.title} stats={stats} />
      <div className="practice-content machinist-body">{notice}{page === 'mock' && mockSettings}{view}</div>
    </>}
  </CourseSuiteTutorProvider>;
}

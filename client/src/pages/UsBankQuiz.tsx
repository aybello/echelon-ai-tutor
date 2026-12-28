import NYWaterFocus from "@/components/NYWaterFocus";
import { Link, useSearch } from "wouter";
import { pennsylvaniaPartOne, pennsylvaniaStudyHref } from "@shared/pennsylvaniaTechnology";
import { waterPracticeContext, waterPracticeHref } from "@shared/usWaterPractice";
import QuizGate from "@/components/QuizGate";
import QuizShell, { type ModuleConfig } from "@/components/QuizShell";
import AITutor from "@/components/AITutor";
import QuizModeBar from "@/components/QuizModeBar";
import QuizSettingsDrawer from "@/components/QuizSettingsDrawer";
import { useQuestionBank } from "@/hooks/useQuestionBank";
import { useQuizSession } from "@/hooks/useQuizSession";
import QuizSkeleton from "@/components/QuizSkeleton";
import { lazy, Suspense } from "react";
import { practiceMockHref, returnToPath, studyBank } from "@/lib/usStudyPaths";
import { usePageMeta } from "@/hooks/usePageMeta";

import { getCourseByKey } from "@shared/courseRegistry";
import { getStateByCode } from "@shared/usExamRouting";
import { statePracticeBank, type StatePracticeCourseKey } from "@shared/pennsylvaniaBanks";
const StudyPath = lazy(() => import("@/components/USStudyPath"));

type Props = { courseKey: StatePracticeCourseKey };
export default function UsBankQuiz({ courseKey }: Props) {
  const search = useSearch();
  const bank = studyBank(courseKey);
  // A reading page does not start an attempt or fetch practice questions.
  if (bank && new URLSearchParams(search).has("studyPath")) {
    return <Suspense fallback={<QuizSkeleton />}>
      <StudyPath key={courseKey} bank={bank} />
    </Suspense>;
  }
  return <Practice key={courseKey} courseKey={courseKey} />;
}

function Practice({ courseKey }: Props) {
  const search = useSearch();
  const plan = returnToPath(courseKey, search);
  const course = getCourseByKey(courseKey)!;
  const bank = statePracticeBank(courseKey)!;
  const mock = practiceMockHref(courseKey, search) ?? course.mockExamPath;
  const state = getStateByCode(bank.stateCode);
  const water = waterPracticeContext(search, courseKey);

  usePageMeta({
    title: `${course.displayName} Practice Questions`,
    description: `Original ${bank.stateName} practice in US customary units. Try 15 questions free with worked solutions.`,
    noindex: true,
  });

  const { questions: dbQuestions, modules: dbModules, overviews: dbOverviews, formulaLinks, totalQuestions, isLoading: bankLoading, dbUnavailable } = useQuestionBank(courseKey, "lazy");
  const allQuestions = dbQuestions;

  const MODULES: ModuleConfig[] = dbModules.map((m) => ({
    name: m,
    icon: "US",
    bg: "#DBEAFE",
    color: "#1D4ED8",
  }));

  const session = useQuizSession({ examType: courseKey, allQuestions });

  if (!bankLoading && allQuestions.length > 0 && !session.initialized) {
    session.initialize();
  }

  if (bankLoading) return <QuizSkeleton />;
  if (dbUnavailable) return <QuizSkeleton dbUnavailable />;

  return (
    <QuizShell
      examType={courseKey}
      currentPath={course.quizPath}
      courseLabel={course.shortName}
      courseTitle={`${course.displayName} Quiz`}
      courseSubtitle={totalQuestions > 0 ? `${totalQuestions} questions · ${bank.label}` : bank.label}
      headerGradient="linear-gradient(135deg, #0F172A 0%, #1D4ED8 100%)"
      headerIcon="US"
      headerActions={[
        { label: "Mock Exam", href: mock },
        { label: "Flashcards", href: course.flashcardPath! },
        ...(course.formulaPath ? [{ label: "Formula sheet", href: course.formulaPath }] : []),
        { label: "Interactive drills", href: `/us/games/${courseKey}` },
      ]}
      history={session.history}
      correctCount={session.correctCount}
      wrongCount={session.wrongCount}
      sessionSize={session.sessionSize}
      modules={MODULES}
      selectedModule={session.selectedModule}
      onModuleChange={session.handleModuleChange}
      hasCalcOnly
      calcOnly={session.calcOnly}
      noCalcQuestions={session.noCalcQuestions}
      onCalcOnlyToggle={session.handleCalcOnlyToggle}
      questionStatus={session.questionStatus}
      questionError={session.questionError}
      onRetryQuestions={session.retryQuestions}
      current={session.current}
      selected={session.selected}
      confidence={session.confidence}
      confirmed={session.confirmed}
      showSteps={session.showSteps}
      tutorOpen={session.tutorOpen}
      onSelect={session.setSelected}
      onConfirm={session.handleConfirm}
      onNext={session.handleNext}
      onGoBack={session.goBack}
      onConfidenceChange={session.setConfidence}
      onToggleSteps={() => session.setShowSteps(s => !s)}
      onTutorOpen={() => session.setTutorOpen(true)}
      onTutorClose={() => session.setTutorOpen(false)}
      onResetSession={session.resetSession}
      onModeChange={session.handleModeChange}
      timedSeconds={session.quizSettings.timedMode ? session.quizSettings.timedSeconds : 0}
      onTimeUp={session.handleTimeUp}
      mockExamHref={mock}
      formulaLinks={formulaLinks ?? undefined}
      moduleOverviews={dbOverviews ?? undefined}
      headerExtra={
        <>
          {courseKey === pennsylvaniaPartOne &&
            <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-blue-800 underline underline-offset-4" href={pennsylvaniaStudyHref("activated-sludge")}>
              Study Part II · Three treatment technologies
            </Link>}
          {(courseKey === "ny-water-treatment" || courseKey === "ny-water-distribution") &&
            <NYWaterFocus key={courseKey} stream={courseKey === "ny-water-treatment" ? "water-treatment" : "water-distribution"}
              modules={dbModules} unlocked={session.trialUnlocked} current={session.selectedModule}
              onModuleChange={session.handleModuleChange} />}
          <QuizModeBar
            examType={courseKey}
            currentMode={session.quizMode}
            onModeChange={session.handleModeChange}
            missedCount={session.missedCount}
            onSettingsOpen={() => session.setSettingsOpen(true)}
          />
          {plan && <a href={plan} target="_blank" rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center text-sm font-semibold text-blue-800 underline">
            {new URLSearchParams(search).has("fromStudyPath") ? "Return to study plan" : "Choose a study plan"} (new tab)
          </a>}
          {session.settingsOpen && (
            <QuizSettingsDrawer
              settings={session.quizSettings}
              onApply={session.handleSettingsApply}
              onClose={() => session.setSettingsOpen(false)}
              totalQuestions={session.availableQuestionCount}
              trialUnlocked={session.trialUnlocked}
            />
          )}
        </>
      }
      renderAITutor={() => (
        <AITutor
          question={session.current as any}
          userAnswer={session.selected}
          history={session.history as any}
          patternMode={false}
          onClose={() => session.setTutorOpen(false)}
          examType={session.examType}
        />
      )}
      isFreePreview={!session.trialUnlocked}
      freeLimit={session.sessionSize}
      gate={session.trialDone && !session.trialUnlocked ? (
        <QuizGate
          questionsAnswered={session.history.length}
          productKey={course.productKey}
          examType={courseKey}
          history={session.history}
          onUnlocked={() => {}}
          onDismiss={session.resetSession}
          backPath={water ? waterPracticeHref(water) : state ? `/us/states/${state.slug}` : "/us/courses"}
        />
      ) : undefined}
    />
  );
}

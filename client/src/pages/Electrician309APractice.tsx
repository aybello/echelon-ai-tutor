import QuizShell from "@/components/QuizShell";
import QuizSkeleton from "@/components/QuizSkeleton";
import QuizGate from "@/components/QuizGate";
import AITutor from "@/components/AITutor";
import QuizModeBar from "@/components/QuizModeBar";
import QuizSettingsDrawer from "@/components/QuizSettingsDrawer";
import {
  ELECTRICIAN_309A_PASS_FEATURES, ELECTRICIAN_309A_SECTIONS, Electrician309ALimits, renderElectrician309ADrawing,
} from "@/components/electrician309a/course";
import { Electrician309AStudySupplement } from "@/components/electrician309a/Electrician309AStudySupplement";
import { ELECTRICIAN_309A_NOTES } from "@/components/electrician309a/electrician309aNotes";
import { useQuestionBank, type ModuleOverview } from "@/hooks/useQuestionBank";
import { useQuizSession } from "@/hooks/useQuizSession";
import { usePageMeta } from "@/hooks/usePageMeta";

// The notes ship with the course because anyone can read them. Everything after the summary comes from the supplement.
const OVERVIEWS: Record<string, ModuleOverview> = Object.fromEntries(ELECTRICIAN_309A_SECTIONS.map(section => [
  section.name,
  { title: section.name, intro: ELECTRICIAN_309A_NOTES[section.code].summary ?? "", keyPoints: [], examTips: [] },
]));

/** The part of the formula sheet that fits each section. */
const FORMULA_LINKS = Object.fromEntries(ELECTRICIAN_309A_SECTIONS.map(section => [
  section.name,
  `/electrician-309a-formulas#${{ A: "ohms-law-power", B: "three-phase", C: "voltage-drop-conductors", D: "motors", E: "control-signalling" }[section.code]}`,
]));

export default function Electrician309APractice() {
  usePageMeta({
    title: "Red Seal Electrician Exam Prep (309A in Ontario) | Echelon Institute",
    description: "Prepare for the Red Seal Construction Electrician exam, known as 309A in Ontario. Try 15 practice questions free, then get full practice, timed mock exams, flashcards and notes.",
    path: "/electrician-309a",
  });
  const { questions, modules, totalQuestions, isLoading, dbUnavailable } = useQuestionBank("electrician-309a", "lazy");
  const session = useQuizSession({ examType: "electrician-309a", allQuestions: questions });
  if (!isLoading && questions.length > 0 && !session.initialized) session.initialize();
  if (isLoading) return <QuizSkeleton />;
  if (dbUnavailable) return <QuizSkeleton dbUnavailable />;

  return <QuizShell
    examType="electrician-309a"
    currentPath="/electrician-309a"
    courseLabel="Red Seal · Construction Electrician"
    courseTitle="Red Seal Electrician Practice"
    courseSubtitle={`${totalQuestions.toLocaleString("en-CA")} questions · Red Seal Construction Electrician`}
    headerGradient="linear-gradient(135deg, #1E3A5F 0%, #0047AB 52%, #087C99 100%)"
    headerIcon="⚡"
    headerActions={[
      { label: "📝 Mock Exam →", href: "/electrician-309a-mock" },
      { label: "🃏 Flashcards", href: "/electrician-309a-flashcards" },
      { label: "🎮 Games", href: "/electrician-309a-games" },
    ]}
    history={session.history}
    correctCount={session.correctCount}
    wrongCount={session.wrongCount}
    sessionSize={session.sessionSize}
    modules={ELECTRICIAN_309A_SECTIONS.filter(section => modules.includes(section.name))}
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
    onToggleSteps={() => session.setShowSteps(show => !show)}
    onTutorOpen={() => session.setTutorOpen(true)}
    onTutorClose={() => session.setTutorOpen(false)}
    onResetSession={session.resetSession}
    onModeChange={session.handleModeChange}
    timedSeconds={session.quizSettings.timedMode ? session.quizSettings.timedSeconds : 0}
    onTimeUp={session.handleTimeUp}
    mockExamHref="/electrician-309a-mock"
    formulaLinks={FORMULA_LINKS}
    moduleOverviews={OVERVIEWS}
    renderQuestionSupplement={renderElectrician309ADrawing}
    renderModuleSupplement={(moduleName, { closeNotes }) => {
      const section = ELECTRICIAN_309A_SECTIONS.find(item => item.name === moduleName);
      return section ? <Electrician309AStudySupplement moduleCode={section.code}
        onPractise={() => { session.handleModuleChange(section.name); closeNotes(); }} /> : null;
    }}
    extraContent={<Electrician309ALimits />}
    headerExtra={<>
      <QuizModeBar
        examType="electrician-309a"
        currentMode={session.quizMode}
        onModeChange={session.handleModeChange}
        missedCount={session.missedCount}
        onSettingsOpen={() => session.setSettingsOpen(true)}
      />
      {session.settingsOpen && <QuizSettingsDrawer
        settings={session.quizSettings}
        onApply={session.handleSettingsApply}
        onClose={() => session.setSettingsOpen(false)}
        totalQuestions={session.availableQuestionCount}
        trialUnlocked={session.trialUnlocked}
      />}
    </>}
    renderAITutor={() => <AITutor
      question={session.current as never}
      userAnswer={session.selected}
      history={session.history as never}
      patternMode={false}
      onClose={() => session.setTutorOpen(false)}
      examType={session.examType}
    />}
    isFreePreview={!session.trialUnlocked}
    freeLimit={session.sessionSize}
    gate={session.trialDone && !session.trialUnlocked ? <QuizGate
      questionsAnswered={session.history.length}
      history={session.history}
      productKey="electrician-309a"
      paidFeatures={ELECTRICIAN_309A_PASS_FEATURES}
      onUnlocked={session.handleGateUnlocked}
    /> : undefined}
  />;
}

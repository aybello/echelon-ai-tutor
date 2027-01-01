import QuizShell from "@/components/QuizShell";
import QuizSkeleton from "@/components/QuizSkeleton";
import QuizGate from "@/components/QuizGate";
import AITutor from "@/components/AITutor";
import QuizModeBar from "@/components/QuizModeBar";
import QuizSettingsDrawer from "@/components/QuizSettingsDrawer";
import { TEXAS_ELECTRICIAN_PASS_FEATURES, TEXAS_ELECTRICIAN_SECTIONS, TexasElectricianLimits } from "@/components/texasElectrician/course";
import { TexasElectricianStudyNotes } from "@/components/texasElectrician/TexasElectricianStudyNotes";
import { TEXAS_ELECTRICIAN_NOTES } from "@/components/texasElectrician/notes";
import { useQuestionBank, type ModuleOverview } from "@/hooks/useQuestionBank";
import { useQuizSession } from "@/hooks/useQuizSession";
import { usePageMeta } from "@/hooks/usePageMeta";
import type { TexasElectricianAreaCode } from "@shared/texasElectricianBlueprint";

// The notes ship with the course because anyone can read them. Everything after the summary comes from the supplement.
const OVERVIEWS: Record<string, ModuleOverview> = Object.fromEntries(TEXAS_ELECTRICIAN_SECTIONS.map(section => [
  section.name,
  { title: section.name, intro: TEXAS_ELECTRICIAN_NOTES[section.code].summary, keyPoints: [], examTips: [] },
]));

/** The part of the formula sheet that fits each topic. */
const FORMULA_GROUPS: Record<TexasElectricianAreaCode, string> = {
  theory: "power", services: "dwelling-loads", feeders: "conductors", branch: "conductors", wiring: "boxes-raceways",
  equipment: "special-equipment", motors: "motors", controls: "motors", special: "special-equipment", renewable: "special-equipment",
};
const FORMULA_LINKS = Object.fromEntries(TEXAS_ELECTRICIAN_SECTIONS.map(section => [
  section.name, `/us/texas-electrician-formulas#${FORMULA_GROUPS[section.code]}`,
]));

export default function TexasElectricianPractice() {
  usePageMeta({
    title: "Texas Journeyman Electrician Practice Questions | Echelon Institute",
    description: "Practice for the Texas Journeyman Electrician exam on the 2026 code. Try 15 questions free, then get full practice, timed mock exams for both parts, flashcards and notes.",
    path: "/us/texas-electrician",
  });
  const { questions, modules, totalQuestions, isLoading, dbUnavailable } = useQuestionBank("tx-journeyman-electrician", "lazy");
  const session = useQuizSession({ examType: "tx-journeyman-electrician", allQuestions: questions });
  if (!isLoading && questions.length > 0 && !session.initialized) session.initialize();
  if (isLoading) return <QuizSkeleton />;
  if (dbUnavailable) return <QuizSkeleton dbUnavailable />;

  return <QuizShell
    examType="tx-journeyman-electrician"
    currentPath="/us/texas-electrician"
    courseLabel="Texas · Journeyman Electrician"
    courseTitle="Texas Journeyman Electrician Practice"
    courseSubtitle={`${totalQuestions.toLocaleString("en-US")} questions · 2026 code`}
    headerGradient="linear-gradient(135deg, #1E3A5F 0%, #0047AB 52%, #087C99 100%)"
    headerIcon="⚡"
    headerActions={[
      { label: "📝 Mock Exams →", href: "/us/texas-electrician-mock" },
      { label: "🃏 Flashcards", href: "/us/texas-electrician-flashcards" },
      { label: "🎮 Games", href: "/us/texas-electrician-games" },
    ]}
    history={session.history}
    correctCount={session.correctCount}
    wrongCount={session.wrongCount}
    sessionSize={session.sessionSize}
    modules={TEXAS_ELECTRICIAN_SECTIONS.filter(section => modules.includes(section.name))}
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
    mockExamHref="/us/texas-electrician-mock"
    formulaLinks={FORMULA_LINKS}
    moduleOverviews={OVERVIEWS}
    renderModuleSupplement={(moduleName, { closeNotes }) => {
      const section = TEXAS_ELECTRICIAN_SECTIONS.find(item => item.name === moduleName);
      return section ? <TexasElectricianStudyNotes area={section.code}
        onPractice={() => { session.handleModuleChange(section.name); closeNotes(); }} /> : null;
    }}
    extraContent={<TexasElectricianLimits />}
    headerExtra={<>
      <QuizModeBar
        examType="tx-journeyman-electrician"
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
      productKey="tx-journeyman-electrician"
      paidFeatures={TEXAS_ELECTRICIAN_PASS_FEATURES}
      onUnlocked={session.handleGateUnlocked}
    /> : undefined}
  />;
}

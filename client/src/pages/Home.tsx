// OIT Practice Quiz — Unified via useQuizSession hook
import { usePageMeta } from "@/hooks/usePageMeta";
import QuizShell, { type ModuleConfig } from "@/components/QuizShell";
import AITutor from "@/components/AITutor";
import QuizModeBar from "@/components/QuizModeBar";
import QuizSettingsDrawer from "@/components/QuizSettingsDrawer";
import { useQuestionBank } from "@/hooks/useQuestionBank";
import { useQuizSession } from "@/hooks/useQuizSession";
import QuizSkeleton from "@/components/QuizSkeleton";
import QuizGate from "@/components/QuizGate";
import {
  formatQuestionBankAccessFeature,
  formatQuestionBankDescription,
  formatQuestionBankTitle,
} from "@/lib/questionBankInventory";


const MODULE_CONFIG: ModuleConfig[] = [
  { name: "Disinfection", icon: "🧪", bg: "#DBEAFE", color: "#1D4ED8" },
  { name: "Chemical Feed & Storage", icon: "⚗️", bg: "#FEF9C3", color: "#A16207" },
  { name: "Hydraulics", icon: "💧", bg: "#DCFCE7", color: "#15803D" },
  { name: "Math & Calculations", icon: "📐", bg: "#FFEDD5", color: "#C2410C" },
  { name: "Ontario Regulations", icon: "📋", bg: "#EDE9FE", color: "#6D28D9" },
  { name: "Pumping Systems", icon: "⚙️", bg: "#CCFBF1", color: "#0F766E" },
  { name: "Water Treatment", icon: "🏭", bg: "#DBEAFE", color: "#0369A1" },
  { name: "Wastewater Treatment", icon: "♻️", bg: "#ECFDF5", color: "#065F46" },
  { name: "Water Quality & Sampling", icon: "🔬", bg: "#FEF9C3", color: "#A16207" },
  { name: "Health & Safety", icon: "🦺", bg: "#FEE2E2", color: "#B91C1C" },
  { name: "Water Distribution", icon: "🚰", bg: "#E0F2FE", color: "#0369A1" },
];

export default function Home() {
  const { questions: dbQuestions, modules: dbModules, overviews: dbOverviews, formulaLinks, totalQuestions, isLoading: bankLoading, dbUnavailable } = useQuestionBank("oit", "lazy", "practice");
  const courseTitle = formatQuestionBankTitle("OIT", totalQuestions);

  usePageMeta({
    title: courseTitle,
    description: formatQuestionBankDescription("Ontario Operator-in-Training (OIT)", totalQuestions, "Water Treatment and Distribution fundamentals"),
    keywords: "water operator exam, OIT exam prep, wastewater certification, operator practice questions",
    noindex: true
  });

  const allQuestions = dbQuestions;

  // Bank categories determine filters; the local catalogue supplies styling only.
  const MODULES: ModuleConfig[] = dbModules.map(name =>
    MODULE_CONFIG.find(module => module.name === name) ?? { name },
  );

  const session = useQuizSession({ examType: "oit", allQuestions, freeTutorPreview: true });

  // Initialize first question once data loads
  if (!bankLoading && allQuestions.length > 0 && !session.initialized) {
    session.initialize();
  }

  if (bankLoading) return <QuizSkeleton />;
  if (dbUnavailable) return <QuizSkeleton dbUnavailable />;

  return (
    <QuizShell
      examType="oit"
      currentPath="/quiz"
      courseLabel="Ontario OIT · Water Treatment"
      courseTitle={courseTitle}
      courseSubtitle="Ontario OIT Water Exam Prep"
      headerGradient="linear-gradient(135deg, #1D4ED8 0%, #1757B8 100%)"
      headerIcon="💧"
      headerActions={[
        { label: "📝 Mock Exam", href: "/oit-mock" },
        { label: "🃏 Flashcards", href: "/oit-water-flashcards" },
        { label: "🔬 Processes", href: "/process" },
        { label: "📐 Formulas", href: "/formulas" },
        { label: "🗺️ Career", href: "/career" },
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
      identityPaused={session.identityPaused}
      ownsIdentityVerification
      onRetryIdentity={session.retryIdentity}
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
      mockExamHref="/oit-mock"
      formulaLinks={formulaLinks ?? undefined}
      moduleOverviews={dbOverviews ?? undefined}
      isFreePreview={!session.trialUnlocked}
      freeLimit={session.sessionSize}
      gate={session.trialDone && !session.trialUnlocked ? (
        <QuizGate
          questionsAnswered={session.history.length}
          history={session.history}
          productKey="oit"
          productName="OIT Water Treatment Exam Pass"
          priceLabel="CA$49"
          paidFeatures={[
            formatQuestionBankAccessFeature("OIT Water", totalQuestions),
            "Complete 100-question timed mock exams",
            "Full flashcard deck and saved progress",
            "Module-by-module performance tracking",
          ]}
          onUnlocked={session.handleGateUnlocked}
        />
      ) : null}
      headerExtra={
        <>
          <QuizModeBar
            examType="oit"
            currentMode={session.quizMode}
            onModeChange={session.handleModeChange}
            missedCount={session.missedCount}
            onSettingsOpen={() => session.setSettingsOpen(true)}
          />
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

    />
  );
}

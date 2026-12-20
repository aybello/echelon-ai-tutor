// WPI Class 4 Wastewater Collection Quiz — Unified via useQuizSession hook
import { useMemo } from "react";
import QuizShell, { type ModuleConfig } from "@/components/QuizShell";
import AITutor from "@/components/AITutor";
import QuizGate from "@/components/QuizGate";
import QuizModeBar from "@/components/QuizModeBar";
import QuizSettingsDrawer from "@/components/QuizSettingsDrawer";
import { useQuestionBank } from "@/hooks/useQuestionBank";
import { useQuizSession } from "@/hooks/useQuizSession";
import QuizSkeleton from "@/components/QuizSkeleton";
import { usePageMeta } from "@/hooks/usePageMeta";
import { withClass4CollectionNotes } from "@/lib/studyNotesTopics";
import { formatQuestionBankCount } from "@shared/questionBankDisplay";

const MODULE_COLORS: Record<string, { bg: string; color: string }> = {
  "Expert Collection Systems": { bg: "#DBEAFE", color: "#1D4ED8" },
  "Expert System Design": { bg: "#DCFCE7", color: "#15803D" },
  "Executive Compliance": { bg: "#EDE9FE", color: "#6D28D9" },
  "Advanced Engineering Math": { bg: "#CCFBF1", color: "#0F766E" },
  "Environmental Research": { bg: "#FFEDD5", color: "#C2410C" },
};
const MODULE_ICONS: Record<string, string> = {
  "Expert Collection Systems": "🔧",
  "Expert System Design": "⚙️",
  "Executive Compliance": "🦺",
  "Advanced Engineering Math": "🔢",
  "Environmental Research": "🌿",
};

export default function WpiClass4WaterCollQuiz() {
  usePageMeta({
    title: "WPI Class IV Wastewater Collection Practice Quiz",
    description: "Study WPI Class IV wastewater collection by topic. Review answer explanations and take a three-hour mock exam with 100 scored questions.",
    noindex: true
  });

  const { questions: dbQuestions, modules: dbModules, overviews: dbOverviews, formulaLinks, totalQuestions, isLoading: bankLoading, dbUnavailable } = useQuestionBank("wpi-class4-wastewater-coll", "lazy");
  const allQuestions = dbQuestions;
  const overviews = useMemo(() => withClass4CollectionNotes(dbOverviews), [dbOverviews]);

  const MODULES: ModuleConfig[] = dbModules.map((m) => ({
    name: m,
    icon: MODULE_ICONS[m] ?? "📚",
    bg: MODULE_COLORS[m]?.bg ?? "#F1F5F9",
    color: MODULE_COLORS[m]?.color ?? "#475569",
  }));

  const session = useQuizSession({ examType: "wpi-class4-water-coll", allQuestions });

  // Initialize first question once data loads
  if (!bankLoading && allQuestions.length > 0 && !session.initialized) {
    session.initialize();
  }

  if (bankLoading) return <QuizSkeleton />;
  if (dbUnavailable) return <QuizSkeleton dbUnavailable />;

  return (
    <QuizShell
      examType="wpi-class4-water-coll"
      currentPath="/wpi-class4-water-coll"
      courseLabel="WPI Class IV · Wastewater Collection"
      courseTitle="WPI Class IV Wastewater Collection Practice Quiz"
      courseSubtitle={`${formatQuestionBankCount(totalQuestions)} · WPI Class IV Wastewater Collection`}
      headerGradient="linear-gradient(135deg, #065F46 0%, #059669 100%)"
      headerIcon="🚧"
      headerActions={[
        { label: "📝 Mock Exam →", href: "/wpi-class4-water-coll-mock" },
        { label: "🃏 Flashcards", href: "/wpi-class4-water-coll-flashcards" },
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
      mockExamHref="/wpi-class4-water-coll-mock"
      formulaLinks={formulaLinks ?? undefined}
      moduleOverviews={overviews}
      headerExtra={
        <>
          <QuizModeBar
            examType="wpi-class4-water-coll"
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
      isFreePreview={!session.trialUnlocked}
      freeLimit={session.sessionSize}
      gate={session.trialDone && !session.trialUnlocked ? (
        <QuizGate
          questionsAnswered={session.history.length}
          history={session.history}
          productKey="wpi-class4-water-coll"
          productName="WPI Class IV Wastewater Collection Practice Pass"
          priceLabel="CA$299"
          paidFeatures={[
            "Three-hour mock exam with 100 scored questions",
            "AI Tutor explanations on every question",
            "Module-by-module performance tracking",
          ]}
          onUnlocked={session.handleGateUnlocked}
        />
      ) : undefined}
    />
  );
}

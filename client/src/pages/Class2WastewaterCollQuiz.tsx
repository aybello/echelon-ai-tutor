import QuizShell from "@/components/QuizShell";
import QuizSkeleton from "@/components/QuizSkeleton";
import QuizGate from "@/components/QuizGate";
import AITutor from "@/components/AITutor";
import QuizModeBar from "@/components/QuizModeBar";
import QuizSettingsDrawer from "@/components/QuizSettingsDrawer";
import { useQuestionBank } from "@/hooks/useQuestionBank";
import { useQuizSession } from "@/hooks/useQuizSession";
import { STANDARD_THREE_HOUR_MOCK_FEATURE } from "@/lib/courseOfferFeatures";
import { usePageMeta } from "@/hooks/usePageMeta";
import { formatQuestionBankCount } from "@shared/questionBankDisplay";
import type { ModuleConfig } from "@/components/QuizShell";

const MODULE_COLORS: Record<string, { bg: string; color: string }> = {
  "Operate Equipment":                              { bg: "#DBEAFE", color: "#1D4ED8" },
  "Evaluate & Maintain Equipment":                  { bg: "#FEF9C3", color: "#A16207" },
  "Maintain & Restore Collection System":           { bg: "#DCFCE7", color: "#15803D" },
  "Maintain Lift Stations":                         { bg: "#FFEDD5", color: "#C2410C" },
  "Monitor, Evaluate & Adjust Collection System":   { bg: "#CCFBF1", color: "#0F766E" },
  "Security, Safety & Administrative Procedures":   { bg: "#EDE9FE", color: "#6D28D9" },
};
const MODULE_ICONS: Record<string, string> = {
  "Operate Equipment":                              "🔧",
  "Evaluate & Maintain Equipment":                  "🔩",
  "Maintain & Restore Collection System":           "🔗",
  "Maintain Lift Stations":                         "⬆️",
  "Monitor, Evaluate & Adjust Collection System":   "📊",
  "Security, Safety & Administrative Procedures":   "🦺",
};

export default function Class2WastewaterCollQuiz() {
  usePageMeta({
    title: "Ontario Class 2 Wastewater Collection Practice Questions",
    description: "Practice questions for the Ontario Class 2 Wastewater Collection operator certification exam, with detailed explanations and calculation practice.",
    noindex: true
  });
  const { questions: dbQuestions, modules: dbModules, overviews: dbOverviews, formulaLinks, totalQuestions, isLoading: bankLoading, dbUnavailable } = useQuestionBank("class2-wastewater-coll", "lazy");
  const allQuestions = dbQuestions;
  const MODULES: ModuleConfig[] = dbModules.map((m) => ({
    name: m,
    icon: MODULE_ICONS[m] ?? "📚",
    bg: MODULE_COLORS[m]?.bg ?? "#F1F5F9",
    color: MODULE_COLORS[m]?.color ?? "#475569",
  }));
  const session = useQuizSession({ examType: "class2-wastewater-coll", allQuestions });
  if (!bankLoading && allQuestions.length > 0 && !session.initialized) {
    session.initialize();
  }
  if (bankLoading) return <QuizSkeleton />;
  if (dbUnavailable) return <QuizSkeleton dbUnavailable />;
  return (
    <QuizShell
      examType="class2-wastewater-coll"
      currentPath="/class2-wastewater-coll"
      courseLabel="Ontario Class 2 · Wastewater Collection"
      courseTitle="Ontario Class 2 Wastewater Collection Quiz"
      courseSubtitle={`${formatQuestionBankCount(totalQuestions)} · Ontario Class 2 Wastewater Collection`}
      headerGradient="linear-gradient(135deg, #065F46 0%, #0F766E 100%)"
      headerIcon="🔩"
      headerActions={[
        { label: "📝 Mock Exam →", href: "/class2-wastewater-coll-mock" },
        { label: "🃏 Flashcards", href: "/class2-wastewater-coll-flashcards" },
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
      mockExamHref="/class2-wastewater-coll-mock"
      formulaLinks={formulaLinks ?? undefined}
      moduleOverviews={dbOverviews ?? undefined}
      headerExtra={
        <>
          <QuizModeBar
            examType="class2-wastewater-coll"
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
          productKey="class2-wastewater-coll"
          productName="Ontario Class 2 Wastewater Collection Practice Pass"
          priceLabel="CA$99"
          paidFeatures={[
            `${formatQuestionBankCount(totalQuestions)} · unlimited attempts`,
            STANDARD_THREE_HOUR_MOCK_FEATURE,
            "AI Tutor explanations on every question",
            "Module-by-module performance tracking",
          ]}
          onUnlocked={session.handleGateUnlocked}
        />
      ) : undefined}
    />
  );
}

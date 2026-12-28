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
import type { ModuleConfig } from "@/components/QuizShell";

const MODULE_COLORS: Record<string, { bg: string; color: string }> = {
  "Ontario regulations and certification": { bg: "#EDE9FE", color: "#6D28D9" },
  "Source water and water quality":        { bg: "#E0F2FE", color: "#0369A1" },
  "Treatment and filtration":              { bg: "#DCFCE7", color: "#15803D" },
  "Disinfection":                          { bg: "#DBEAFE", color: "#1D4ED8" },
  "Sampling, testing and adverse results": { bg: "#FEF9C3", color: "#A16207" },
  "Equipment, operations and maintenance": { bg: "#F1F5F9", color: "#475569" },
  "Safety":                                { bg: "#FFEDD5", color: "#C2410C" },
  "Water math":                            { bg: "#FCE7F3", color: "#BE185D" },
};
const MODULE_ICONS: Record<string, string> = {
  "Ontario regulations and certification": "📋",
  "Source water and water quality":        "🏞️",
  "Treatment and filtration":              "🧪",
  "Disinfection":                          "💧",
  "Sampling, testing and adverse results": "🧫",
  "Equipment, operations and maintenance": "⚙️",
  "Safety":                                "🦺",
  "Water math":                            "📐",
};

export default function LimitedSurfaceWaterQuiz() {
  usePageMeta({
    title: "Ontario Limited System Surface Water Practice Questions",
    description: "Practice questions for the Ontario Limited System Surface Water Certificate exam: Ontario drinking water rules, small-system filtration, UV and chlorination, sampling and adverse results, safety and metric water math.",
    noindex: true
  });
  const { questions: dbQuestions, modules: dbModules, overviews: dbOverviews, formulaLinks, totalQuestions: bankTotal, isLoading: bankLoading, dbUnavailable } = useQuestionBank("limited-surface-water", "lazy");
  const allQuestions = dbQuestions;
  const MODULES: ModuleConfig[] = dbModules.map((m) => ({
    name: m,
    icon: MODULE_ICONS[m] ?? "📚",
    bg: MODULE_COLORS[m]?.bg ?? "#F1F5F9",
    color: MODULE_COLORS[m]?.color ?? "#475569",
  }));
  const session = useQuizSession({ examType: "limited-surface-water", allQuestions });
  if (!bankLoading && allQuestions.length > 0 && !session.initialized) {
    session.initialize();
  }
  if (bankLoading) return <QuizSkeleton />;
  if (dbUnavailable) return <QuizSkeleton dbUnavailable />;
  return (
    <QuizShell
      examType="limited-surface-water"
      currentPath="/limited-surface-water"
      courseLabel="Ontario · Limited System Surface Water"
      courseTitle="Ontario Limited System Surface Water Quiz"
      courseSubtitle={`${bankTotal.toLocaleString()} questions · Ontario Limited System Surface Water`}
      headerGradient="linear-gradient(135deg, #0369A1 0%, #0E7490 100%)"
      headerIcon="🏕️"
      headerActions={[
        { label: "📝 Mock Exam →", href: "/limited-surface-water-mock" },
        { label: "🃏 Flashcards", href: "/limited-surface-water-flashcards" },
        { label: "🎮 Drills", href: "/limited-surface-water-games" },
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
      mockExamHref="/limited-surface-water-mock"
      formulaLinks={formulaLinks ?? undefined}
      moduleOverviews={dbOverviews ?? undefined}
      headerExtra={
        <>
          <QuizModeBar
            examType="limited-surface-water"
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
          productKey="limited-surface-water"
          productName="Ontario Limited System Surface Water Practice Pass"
          priceLabel="CA$49"
          paidFeatures={[
            `${bankTotal.toLocaleString()} Ontario Limited System Surface Water questions — unlimited attempts`,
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

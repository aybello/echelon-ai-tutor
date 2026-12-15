/**
 * Quebec study routes: practice, mock exam and flashcards.
 *
 * Mirrors UsBankStudyRoute, but reaches only Quebec banks. The exam families
 * must never mix, so this route resolves through quebecBank and refuses any
 * key that is not a Quebec course.
 *
 * The shells themselves need no French wiring here: each derives its locale
 * from the course it is given, so a Quebec course renders them in French.
 * Only this route's own chrome is written in French literals, because these
 * pages never render in any other language.
 */
import { useParams } from "wouter";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import { getCourseByKey } from "@shared/courseRegistry";
import { quebecBank, QC_PRACTICE_MOCK, type QuebecCourseKey } from "@shared/quebecBanks";
import QuizGate from "@/components/QuizGate";
import MockExamShell from "@/components/MockExamShell";
import FlashcardShell, { type FlashcardQuestion } from "@/components/FlashcardShell";
import FlashcardErrorBoundary from "@/components/FlashcardErrorBoundary";
import PurchaseGate from "@/components/PurchaseGate";
import QuizSkeleton from "@/components/QuizSkeleton";
import QuizShell, { type ModuleConfig } from "@/components/QuizShell";
import QuizModeBar from "@/components/QuizModeBar";
import QuizSettingsDrawer from "@/components/QuizSettingsDrawer";
import AITutor from "@/components/AITutor";
import { useQuestionBank, useMockExamMetadata } from "@/hooks/useQuestionBank";
import { useQuizSession } from "@/hooks/useQuizSession";
import { usePageMeta } from "@/hooks/usePageMeta";

type StudyTool = "practice" | "mock" | "flashcards";

export default function QcBankStudyRoute({ tool }: { tool: StudyTool }) {
  const { courseKey = "" } = useParams<{ courseKey: string }>();
  const bank = quebecBank(courseKey);
  const course = getCourseByKey(courseKey);
  if (!bank || !course?.isActive) return <QcCourseNotReleased />;
  if (tool === "practice") return <QcBankQuiz key={courseKey} courseKey={bank.courseKey} />;
  if (tool === "mock") return <QcBankMock key={courseKey} courseKey={bank.courseKey} />;
  return <QcBankFlashcards key={courseKey} courseKey={bank.courseKey} />;
}

/** Shown for an unknown or switched-off Quebec course key. */
function QcCourseNotReleased() {
  usePageMeta({
    title: "Cours non offert",
    description: "Ce cours du Québec n'a pas été trouvé.",
    locale: "fr",
    noindex: true,
  });
  return <><main className="public-redesign min-h-screen bg-slate-50 text-slate-900" lang="fr">
    <SiteNav currentPath="/quebec" />
    <section className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="text-3xl font-bold tracking-tight">Ce cours n'est pas offert</h1>
      <p className="mt-4 text-lg text-slate-600">Nous n'avons pas trouvé ce cours. Consultez la liste des cours offerts au Québec.</p>
      <a href="/quebec#qc-certificats" className="mt-6 inline-flex rounded-full bg-blue-700 px-6 py-3 font-semibold text-white hover:bg-blue-800">Voir les cours du Québec</a>
    </section>
  </main><SiteFooter locale="fr" /></>;
}

function QcBankQuiz({ courseKey }: { courseKey: QuebecCourseKey }) {
  const course = getCourseByKey(courseKey)!;
  const bank = quebecBank(courseKey)!;
  usePageMeta({
    title: `${bank.label} - questions de pratique`,
    description: `Questions de pratique originales en francais pour le certificat ${bank.certificate}. Preparation independante, non affiliee au Ministere.`,
    locale: "fr",
    noindex: true,
  });
  const { questions: allQuestions, modules: dbModules, overviews: dbOverviews, formulaLinks, isLoading: bankLoading, dbUnavailable } = useQuestionBank(courseKey, "lazy");
  const MODULES: ModuleConfig[] = dbModules.map(name => ({ name, icon: "QC", bg: "#DCFCE7", color: "#0B6B4F" }));
  const session = useQuizSession({ examType: courseKey, allQuestions });
  if (!bankLoading && allQuestions.length > 0 && !session.initialized) session.initialize();
  if (bankLoading) return <QuizSkeleton locale="fr" />;
  if (dbUnavailable) return <QuizSkeleton dbUnavailable locale="fr" />;
  return (
    <QuizShell
      examType={courseKey}
      currentPath={course.quizPath}
      courseLabel={bank.certificate}
      courseTitle={bank.label}
      courseSubtitle="Quebec - unites metriques - pratique independante"
      headerGradient="linear-gradient(135deg, #0F172A 0%, #0B6B4F 100%)"
      headerIcon="QC"
      headerActions={[
        { label: "Examen de simulation", href: course.mockExamPath },
        { label: "Cartes memoire", href: course.flashcardPath! },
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
      mockExamHref={course.mockExamPath}
      formulaLinks={formulaLinks ?? undefined}
      moduleOverviews={dbOverviews ?? undefined}
      headerExtra={
        <>
          <QuizModeBar
            examType={courseKey}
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
          productKey={course.productKey}
          examType={courseKey}
          history={session.history}
          onUnlocked={() => {}}
          onDismiss={session.resetSession}
          backPath="/quebec"
        />
      ) : undefined}
    />
  );
}

function QcBankMock({ courseKey }: { courseKey: QuebecCourseKey }) {
  const course = getCourseByKey(courseKey)!;
  const bank = quebecBank(courseKey)!;
  const { isLoading, dbUnavailable } = useMockExamMetadata(courseKey);
  if (isLoading) return <QuizSkeleton locale="fr" />;
  if (dbUnavailable) return <QuizSkeleton dbUnavailable locale="fr" />;
  return <MockExamShell
    title={`${bank.label} — examen de simulation`}
    badge={`QUÉBEC · ${bank.certificate} · PRATIQUE INDÉPENDANTE`}
    noindex
    metaDescription={`Séance de pratique d'Échelon. Ce n'est pas l'examen de qualification du Ministère.`}
    examQuestions={QC_PRACTICE_MOCK.count}
    examDuration={QC_PRACTICE_MOCK.duration}
    passThreshold={QC_PRACTICE_MOCK.passThreshold}
    moduleTargets={{}}
    moduleColors={{}}
    productKey={courseKey}
    practicePath={course.quizPath}
    practiceLabel={bank.certificate}
    currentPath={course.mockExamPath}
    // Echelon's own practice settings, deliberately not the Ministry's exam
    // length or passing requirements.
    infoLine={`Réglages de pratique d'Échelon seulement : ${QC_PRACTICE_MOCK.count} questions. Ce ne sont pas les exigences de l'examen du Ministère.`}
    stream="water"
    showProvinceSelector={false}
    accentColor="#0B6B4F"
  />;
}

function QcBankFlashcards({ courseKey }: { courseKey: QuebecCourseKey }) {
  const course = getCourseByKey(courseKey)!;
  const bank = quebecBank(courseKey)!;
  const { questions, modules, isLoading, dbUnavailable } = useQuestionBank(courseKey, "full", "flashcards");
  if (isLoading) return <QuizSkeleton locale="fr" />;
  if (dbUnavailable) return <QuizSkeleton dbUnavailable locale="fr" />;
  return <FlashcardErrorBoundary examName={bank.label} backPath={course.quizPath}>
    <PurchaseGate examType={courseKey} productKey={course.productKey} backPath={course.quizPath}>
      <FlashcardShell questions={questions.filter(q => !q.isCalc) as unknown as FlashcardQuestion[]}
        examName={bank.label} examType={courseKey} backPath={course.quizPath} modules={modules} />
    </PurchaseGate>
  </FlashcardErrorBoundary>;
}

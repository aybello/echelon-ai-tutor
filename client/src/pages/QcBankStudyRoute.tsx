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
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useParams } from "wouter";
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
import { useQuizSession, type QcPracticeScope } from "@/hooks/useQuizSession";
import { useAuth } from "@/_core/hooks/useAuth";
import { useQcAccess, type QcStudyScope } from "@/hooks/useQcAccess";
import { usePageMeta } from "@/hooks/usePageMeta";

type StudyTool = "practice" | "mock" | "flashcards";

export default function QcBankStudyRoute({ tool }: { tool: StudyTool }) {
  const { courseKey = "" } = useParams<{ courseKey: string }>();
  const bank = quebecBank(courseKey);
  const course = getCourseByKey(courseKey);
  // An unknown or inactive key is not a study workspace.
  if (!bank || !course?.isActive) return <QcCourseNotReleased />;
  if (tool === "practice") return <QcBankQuiz key={courseKey} courseKey={bank.courseKey} />;
  if (tool === "mock") return <QcBankMock key={courseKey} courseKey={bank.courseKey} />;
  return <QcBankFlashcards key={courseKey} courseKey={bank.courseKey} />;
}

function QcCourseNotReleased() {
  usePageMeta({
    title: "Cours non offert",
    description: "Ce cours de préparation n'est pas offert à cette adresse.",
    locale: "fr",
    noindex: true,
  });
  return (
    <main style={{ maxWidth: 720, margin: "0 auto", padding: "48px 16px", fontFamily: "'Source Sans 3', sans-serif" }}>
      <h1 style={{ fontSize: 26, marginBottom: 10 }}>Ce cours n'est pas offert</h1>
      <p style={{ color: "#475569", lineHeight: 1.6 }}>
        Consultez la liste des cours de préparation offerts au Québec.
      </p>
      <a href="/quebec" style={{ color: "#1757B8", fontWeight: 700 }}>← Préparation Québec</a>
    </main>
  );
}

function QcBankQuiz({ courseKey }: { courseKey: QuebecCourseKey }) {
  const { user, loading } = useAuth();
  const { studyScope, credentialKey } = useQcAccess(courseKey, true, user?.id, loading);
  const bank = quebecBank(courseKey)!;
  usePageMeta({
    title: `${bank.label} - questions de pratique`,
    description: `Questions de pratique originales en français pour le certificat ${bank.certificate}. Préparation indépendante, non affiliée au Ministère.`,
    locale: "fr",
    noindex: true,
  });
  return <QcPracticeBoundary key={credentialKey} courseKey={courseKey} decision={studyScope} />;
}

function QcPracticeBoundary({ courseKey, decision }: { courseKey: QuebecCourseKey; decision: QcStudyScope | undefined }) {
  const retained = useRef(decision);
  // The boundary is keyed by credential. Within it, a recheck replaces the
  // grant, not the delivery decision for the same verified owner.
  const [lockedOwner, setLockedOwner] = useState<string>();
  useLayoutEffect(() => {
    if (!decision) return;
    retained.current = decision;
    if (lockedOwner !== undefined && lockedOwner !== decision.owner) setLockedOwner(undefined);
  }, [decision, lockedOwner]);
  const grant = decision ?? retained.current;
  const fixedPreview = !!grant?.owner && lockedOwner === grant.owner;
  const scope = useMemo((): QcPracticeScope | undefined => {
    if (!grant?.owner) return grant;
    let retired = false;
    const isCurrent = () => !retired && grant.isCurrent();
    const switchSession = () => {
      if (!isCurrent()) return;
      // Retire this session's callbacks even if the next uses the same grant.
      retired = true;
      flushSync(() => setLockedOwner(fixedPreview ? undefined : grant.owner));
    };
    return fixedPreview
      ? { ...grant, key: `${grant.key}:preview`, owner: undefined, fixedPreview, isCurrent, onUnlocked: switchSession }
      : { ...grant, isCurrent, onLocked: switchSession };
  }, [grant, fixedPreview]);
  if (!scope) return <QuizSkeleton />;
  return <QcPracticeSession key={JSON.stringify([grant?.owner ?? null, fixedPreview])} courseKey={courseKey} scope={scope} paused={!decision} />;
}

function QcPracticeSession({ courseKey, scope, paused }: { courseKey: QuebecCourseKey; scope: QcPracticeScope; paused: boolean }) {
  const course = getCourseByKey(courseKey)!;
  const bank = quebecBank(courseKey)!;
  const { questions: allQuestions, modules: dbModules, overviews: dbOverviews, formulaLinks, isLoading: bankLoading, dbUnavailable } = useQuestionBank(course.questionBankKey, "lazy");
  const MODULES: ModuleConfig[] = dbModules.map(name => ({ name, icon: "QC", bg: "#EAF2FE", color: "#1757B8" }));
  const session = useQuizSession({ examType: courseKey, allQuestions, qcScope: scope, qcPaused: paused });
  if (paused) return <QuizSkeleton />;
  if (!bankLoading && allQuestions.length > 0 && !session.initialized) session.initialize();
  if (bankLoading) return <QuizSkeleton />;
  if (dbUnavailable) return <QuizSkeleton dbUnavailable />;
  return (
    <QuizShell
      examType={courseKey}
      currentPath={course.quizPath}
      courseLabel={bank.certificate}
      courseTitle={bank.label}
      courseSubtitle="Québec - unités métriques - pratique indépendante"
      headerGradient="linear-gradient(135deg, #0B1D30 0%, #1757B8 100%)"
      headerIcon="QC"
      headerActions={[
        { label: "Examen de simulation", href: course.mockExamPath },
        { label: "Cartes mémoire", href: course.flashcardPath! },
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
  usePageMeta({ title: `${bank.label} - examen de simulation`, description: "Examen de simulation indépendant en français.", locale: "fr", noindex: true });
  const { modules, isLoading, dbUnavailable } = useMockExamMetadata(course.questionBankKey);
  if (isLoading) return <QuizSkeleton />;
  if (dbUnavailable) return <QuizSkeleton dbUnavailable />;
  return <MockExamShell
    title={`${bank.label} - examen de simulation`}
    badge={`QUÉBEC · ${bank.certificate} · PRATIQUE INDÉPENDANTE`}
    noindex
    metaDescription={`Séance de pratique d'Échelon. Ce n'est pas l'examen de qualification du Ministère.`}
    examQuestions={QC_PRACTICE_MOCK.count}
    examDuration={QC_PRACTICE_MOCK.duration}
    passThreshold={QC_PRACTICE_MOCK.passThreshold}
    moduleTargets={{}}
    moduleCount={modules.length}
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
    accentColor="#1757B8"
  />;
}

function QcBankFlashcards({ courseKey }: { courseKey: QuebecCourseKey }) {
  const course = getCourseByKey(courseKey)!;
  const bank = quebecBank(courseKey)!;
  usePageMeta({ title: `${bank.label} - cartes mémoire`, description: "Cartes mémoire de pratique indépendantes en français.", locale: "fr", noindex: true });
  return <FlashcardErrorBoundary examName={bank.label} backPath={course.quizPath}>
    <PurchaseGate examType={courseKey} productKey={course.productKey} backPath={course.quizPath}
      renderVerifiedQc={scope => <QcFlashcardReader courseKey={courseKey} scope={scope} />} />
  </FlashcardErrorBoundary>;
}

function QcFlashcardReader({ courseKey, scope }: { courseKey: QuebecCourseKey; scope: QcStudyScope }) {
  const course = getCourseByKey(courseKey)!;
  const bank = quebecBank(courseKey)!;
  const { questions, modules, isLoading, dbUnavailable } = useQuestionBank(course.questionBankKey, "full", "flashcards", scope);
  if (isLoading) return <QuizSkeleton />;
  if (dbUnavailable) return <QuizSkeleton dbUnavailable />;
  return <FlashcardShell questions={questions.filter(q => !q.isCalc) as unknown as FlashcardQuestion[]}
    examName={bank.label} examType={courseKey} backPath={course.quizPath} modules={modules} />;
}

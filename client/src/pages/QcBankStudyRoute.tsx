/**
 * Quebec study routes: practice, mock exam and flashcards.
 *
 * Mirrors UsBankStudyRoute, but reaches only Quebec banks. The exam families
 * must never mix, so this route resolves through quebecStudyBank and refuses any
 * key that is not a Quebec course.
 *
 * The shells themselves need no French wiring here: each derives its locale
 * from the course it is given, so a Quebec course renders them in French.
 * Only this route's own chrome is written in French literals, because these
 * pages never render in any other language.
 */
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link, useParams, useSearch } from "wouter";
import { getCourseByKey } from "@shared/courseRegistry";
import { QC_PRACTICE_MOCK } from "@shared/quebecBanks";
import { quebecStudyBank, type QuebecStudyKey } from "@shared/quebecStudyBanks";
import { quebecWastewaterBank, quebecWastewaterProfile } from "@shared/quebecWastewater";
import QuizWorkspacePage from "@/components/QuizWorkspacePage";
import QuizGate from "@/components/QuizGate";
import MockExamShell from "@/components/MockExamShell";
import FlashcardShell, { type FlashcardQuestion } from "@/components/FlashcardShell";
import FlashcardErrorBoundary from "@/components/FlashcardErrorBoundary";
import PurchaseGate from "@/components/PurchaseGate";
import QuizSkeleton from "@/components/QuizSkeleton";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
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
  const bank = quebecStudyBank(courseKey);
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
  // Same shell as the rest of the site, in French.
  return <><main className="public-redesign min-h-screen bg-slate-50 text-slate-900" lang="fr">
    <SiteNav currentPath="/quebec" />
    <section className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="text-3xl font-bold tracking-tight">Ce cours n'est pas offert</h1>
      <p className="mt-4 text-lg text-slate-600">Consultez la liste des cours de préparation offerts au Québec.</p>
      <a href="/quebec#find-course" className="mt-6 inline-flex rounded-full bg-blue-700 px-6 py-3 font-semibold text-white hover:bg-blue-800">Voir les cours du Québec</a>
    </section>
  </main><SiteFooter locale="fr" /></>;
}

function QcBankQuiz({ courseKey }: { courseKey: QuebecStudyKey }) {
  const { user, loading } = useAuth();
  const { studyScope, credentialKey, isError, retry } = useQcAccess(courseKey, true, user?.id, loading);
  const bank = quebecStudyBank(courseKey)!;
  usePageMeta({
    title: `${bank.label} - questions de pratique`,
    description: `Questions de pratique originales en français pour le certificat ${bank.certificate}. Préparation indépendante, non affiliée au Ministère.`,
    locale: "fr",
    noindex: true,
  });
  return <>
    {isError && <div className="p-8 text-center" lang="fr" role="alert">Impossible de vérifier votre accès.{" "}
      <button className="underline" onClick={() => void retry()}>Vérifier mon accès</button>
    </div>}
    <div hidden={isError}>
      <QcPracticeBoundary key={credentialKey} courseKey={courseKey} decision={studyScope} />
    </div>
  </>;
}

function QcPracticeBoundary({ courseKey, decision }: { courseKey: QuebecStudyKey; decision: QcStudyScope | undefined }) {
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
  if (!scope) return <QuizSkeleton locale="fr" />;
  return <QcPracticeSession key={JSON.stringify([grant?.owner ?? null, fixedPreview])} courseKey={courseKey} scope={scope} paused={!decision} />;
}

function QcPracticeSession({ courseKey, scope, paused }: { courseKey: QuebecStudyKey; scope: QcPracticeScope; paused: boolean }) {
  const course = getCourseByKey(courseKey)!;
  const bank = quebecStudyBank(courseKey)!;
  const { questions: allQuestions, modules: dbModules, overviews: dbOverviews, formulaLinks, isLoading: bankLoading, dbUnavailable } = useQuestionBank(course.questionBankKey, "lazy");
  const MODULES: ModuleConfig[] = dbModules.map(name => ({ name, icon: "QC", bg: "#EAF2FE", color: "#1757B8" }));
  const session = useQuizSession({ examType: courseKey, allQuestions, qcScope: scope, qcPaused: paused });
  if (paused) return <QuizSkeleton locale="fr" />;
  if (!bankLoading && allQuestions.length > 0 && !session.initialized) session.initialize();
  if (bankLoading) return <QuizSkeleton locale="fr" />;
  if (dbUnavailable) return <QuizSkeleton dbUnavailable locale="fr" />;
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

function QcBankMock({ courseKey }: { courseKey: QuebecStudyKey }) {
  const course = getCourseByKey(courseKey)!;
  const bank = quebecStudyBank(courseKey)!;
  usePageMeta({ title: `${bank.label} - examen de simulation`, description: "Examen de simulation indépendant en français.", locale: "fr", noindex: true });
  const params = new URLSearchParams(useSearch());
  const wastewater = quebecWastewaterBank(courseKey);
  const choices = params.getAll("parcours");
  const profile = choices.length === 1 && !params.has("grade") && !params.has("state") && !params.has("mode")
    ? quebecWastewaterProfile(courseKey, choices[0]) : undefined;
  if (wastewater && !profile) {
    return <div lang="fr"><QuizWorkspacePage currentPath={course.mockExamPath}
      title="Choisissez votre parcours" subtitle={bank.label}
      navigation={<Link className="underline" href={course.quizPath}>Retour à la pratique</Link>}>
      <section className="mx-auto max-w-3xl py-6">
        {(choices.length > 0 || params.has("grade") || params.has("state") || params.has("mode")) &&
          <p role="alert" className="mb-4">Ce lien ne désigne pas un parcours valide pour ce certificat.</p>}
        <p className="mb-5">Vérifiez le parcours indiqué dans votre dossier de qualification.
          {courseKey === "qc-ow1" && " La demande avec diplôme reconnu suit une démarche distincte."}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {wastewater.profiles.map(p => <article className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5" key={p.id}>
            <h2 className="mb-2 text-xl font-semibold">{p.label}</h2>
            <p>{p.id === "rehaussement"
              ? (courseKey === "qc-ow1" ? "Depuis OW-2 ou OW-3, selon votre dossier." : "Depuis OW-3, selon votre dossier.")
              : p.id === "acces" ? "Pour les personnes admises au programme Accès." : "Pour la qualification initiale OW-2."}</p>
            <p className="mb-4 mt-auto pt-4 text-sm">Examen annoncé de {p.publishedQuestionRange.join(" à ")} questions.
              {" "}<a href={p.source} target="_blank" rel="noreferrer" className="underline">Fiche du Québec</a></p>
            <Link className="rounded-xl bg-blue-800 px-3 py-3 text-center font-semibold text-white hover:bg-blue-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-800"
              href={course.mockExamPath + "?parcours=" + p.id}>Simulation de {p.practiceCount} questions</Link>
          </article>)}
        </div>
        <p className="mt-5 text-sm">Simulation indépendante de trois heures. Seuil de réussite de 60 %. Toutes les questions de pratique comptent dans le résultat. Changer de parcours ne suspend pas le chronomètre.</p>
      </section>
    </QuizWorkspacePage></div>;
  }
  return <QcSelectedMock key={profile?.id ?? courseKey} courseKey={courseKey} profile={profile} />;
}

function QcSelectedMock({ courseKey, profile }: {
  courseKey: QuebecStudyKey; profile: ReturnType<typeof quebecWastewaterProfile>;
}) {
  const course = getCourseByKey(courseKey)!;
  const bank = quebecStudyBank(courseKey)!;
  const wastewater = quebecWastewaterBank(courseKey);
  const { modules, isLoading, dbUnavailable } = useMockExamMetadata(course.questionBankKey);
  if (isLoading) return <QuizSkeleton locale="fr" />;
  if (dbUnavailable) return <QuizSkeleton dbUnavailable locale="fr" />;
  return <MockExamShell
    title={`${bank.label} - ${profile?.label ?? "examen de simulation"}`}
    badge={`QUÉBEC · ${bank.certificate} · PRATIQUE INDÉPENDANTE`}
    noindex
    metaDescription={`Séance de pratique d'Échelon. Ce n'est pas l'examen de qualification du Ministère.`}
    qcProfile={profile?.id}
    examQuestions={profile?.practiceCount ?? QC_PRACTICE_MOCK.count}
    examDuration={wastewater ? wastewater.durationMinutes * 60 : QC_PRACTICE_MOCK.duration}
    passThreshold={wastewater ? wastewater.passPercent / 100 : QC_PRACTICE_MOCK.passThreshold}
    moduleTargets={{}}
    moduleCount={modules.length}
    moduleColors={{}}
    productKey={courseKey}
    practicePath={course.quizPath}
    practiceLabel={bank.certificate}
    currentPath={course.mockExamPath}
    // Echelon's own practice settings, deliberately not the Ministry's exam
    // length or passing requirements.
    infoLine={profile ? `Simulation Échelon · ${profile.label} · ${profile.practiceCount} questions. Chaque réponse compte. Le format officiel peut varier.`
      : `Réglages de pratique d'Échelon seulement : ${QC_PRACTICE_MOCK.count} questions. Ce ne sont pas les exigences de l'examen du Ministère.`}
    stream={wastewater ? "wastewater" : "water"}
    showProvinceSelector={false}
    accentColor="#1757B8"
  />;
}

function QcBankFlashcards({ courseKey }: { courseKey: QuebecStudyKey }) {
  const course = getCourseByKey(courseKey)!;
  const bank = quebecStudyBank(courseKey)!;
  usePageMeta({ title: `${bank.label} - cartes mémoire`, description: "Cartes mémoire de pratique indépendantes en français.", locale: "fr", noindex: true });
  return <FlashcardErrorBoundary examName={bank.label} backPath={course.quizPath}>
    <PurchaseGate examType={courseKey} productKey={course.productKey} backPath={course.quizPath}
      renderVerifiedQc={scope => <QcFlashcardReader courseKey={courseKey} scope={scope} />} />
  </FlashcardErrorBoundary>;
}

function QcFlashcardReader({ courseKey, scope }: { courseKey: QuebecStudyKey; scope: QcStudyScope }) {
  const course = getCourseByKey(courseKey)!;
  const bank = quebecStudyBank(courseKey)!;
  const { questions, modules, isLoading, dbUnavailable } = useQuestionBank(course.questionBankKey, "full", "flashcards", scope, courseKey);
  if (isLoading) return <QuizSkeleton locale="fr" />;
  if (dbUnavailable) return <QuizSkeleton dbUnavailable locale="fr" />;
  return <FlashcardShell questions={questions.filter(q => !q.isCalc) as unknown as FlashcardQuestion[]}
    examName={bank.label} examType={courseKey} backPath={course.quizPath} modules={modules} />;
}

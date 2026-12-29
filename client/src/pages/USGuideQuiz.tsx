import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Link, useSearch } from "wouter";
import QuizModeBar, { type QuizMode } from "@/components/QuizModeBar";
import QuizShell from "@/components/QuizShell";
import { backToGuideHref } from "@shared/usGuidePractice";
import type { StudyQuestion } from "@/lib/wastewaterGuides/types";
import { practiceResumeScope } from "@/lib/practiceResume";
import { trpc } from "@/lib/trpc";
import { readGuideRound, saveGuideRound } from "./guideQuick10";

type Props = {
  title: string;
  pool: readonly StudyQuestion[];
  topics?: readonly string[];
  currentPath?: string;
  immediateQuick10?: boolean;
  returnHref?: string;
  challengeLocale?: 'en' | 'fr';
  returnLabel?: string;
  review?: (answers: readonly Answer[]) => ReactNode;
};
type Answer = {
  questionId: number; module: string; correct: boolean; selectedOption: number;
  confidence: number | null; questionObj: {
    id: number; question: string; options: string[]; module: string; correctIndex: number; explanation: string;
  };
};

// Crew submissions follow their own completion rules. Only the deterministic,
// public ten-question guide rounds can be reconstructed in this tab.
export default function USGuideQuiz(props: Props) {
  if (props.challengeLocale || props.pool.length < 10) return <GuideRound {...props} />;
  return <GuideRecovery {...props} />;
}

function GuideRecovery(props: Props) {
  const search = useSearch();
  const account = trpc.auth.me.useQuery(undefined, { retry: false });
  const email = trpc.dashboardAuth.me.useQuery(undefined, { retry: false });
  const checking = account.isPending || email.isPending || account.isFetching || email.isFetching;
  const failed = account.isError || email.isError || account.isPaused || email.isPaused;
  const lastOwner = useRef<string | undefined>(undefined);
  const owner = checking || failed ? lastOwner.current
    : account.data ? "user:" + account.data.id
    : email.data?.email ? "email:" + email.data.email.trim().toLowerCase()
    : account.data === null && email.data !== undefined ? "guest" : undefined;
  useLayoutEffect(() => { lastOwner.current = owner; }, [owner]);
  // The browser key is a digest. Neither credentials nor question material
  // are persisted. A changed choice, order, topic, grade or route is a new set.
  const context = owner && JSON.stringify([owner, globalThis.window?.location.pathname, search, props.currentPath,
    props.returnHref, props.title, props.topics, !!props.immediateQuick10,
    props.pool.map(q => [q.prompt, q.choices, q.correct, q.explanation])]);
  const [scope, setScope] = useState<{ context: string; key: string | null }>();
  useEffect(() => {
    if (!context) return;
    let retired = false;
    void practiceResumeScope(context).then(key => {
      if (!retired) setScope({ context, key: key && "echelon.guide-quick10.v1:" + key });
    });
    return () => { retired = true; };
  }, [context]);
  if ((!owner && checking && !failed) || (context && scope?.context !== context))
    return <p role="status" className="p-4">Preparing practice…</p>;
  // Public material stays available when identity or storage is unavailable.
  if (!owner) return <GuideRound {...props} />;
  const paused = checking || failed;
  return <>
    {paused && (failed ? <p role="alert" className="p-4">We couldn’t verify your account.{" "}
      <button type="button" className="min-h-11 underline" onClick={() => { void account.refetch(); void email.refetch(); }}>Check account again</button>
    </p> : <p role="status" className="p-4">Checking your account…</p>)}
    <div hidden={paused} inert={paused} style={{ display: paused ? "none" : "contents" }}>
      <GuideRound key={scope?.key ?? owner} {...props} storageKey={scope?.key ?? undefined} />
    </div>
  </>;
}

function GuideRound({ title, pool, topics, returnHref, returnLabel, review, challengeLocale, currentPath, immediateQuick10, storageKey }: Props & { storageKey?: string }) {
  const search = useSearch();
  const back = returnHref ?? backToGuideHref(search);
  const label = returnLabel ?? "Study guide";
  const items = pool.map((q, i) => ({ id: i + 1, question: q.prompt, options: q.choices,
    module: topics?.[i] ?? title, correctIndex: q.correct, explanation: q.explanation }));
  const modules = Array.from(new Set(items.map(q => q.module)), name => ({ name }));
  const [restored] = useState(() => storageKey ? readGuideRound(storageKey, items, modules) : null);
  const [ids, setIds] = useState(() => restored?.ids ?? items.map(q => q.id));
  const [module, setModule] = useState<string | null>(restored?.module ?? null);
  const [mode, setMode] = useState<QuizMode>(restored ? "quick10" : "standard");
  const [history, setHistory] = useState<Answer[]>(() => restored?.answers.map(([selectedOption, confidence], index) => {
    const item = items[ids[index] - 1];
    return { questionId: item.id, questionObj: item, module: item.module, selectedOption, confidence, correct: selectedOption === item.correctIndex };
  }) ?? []);
  const [position, setPosition] = useState(restored?.position ?? 0);
  const [selected, select] = useState<number | null>(restored?.selected ?? null);
  const [confidence, rate] = useState<number | null>(restored?.confidence ?? null);
  const [storageFailed, setStorageFailed] = useState(false);
  const current = items[ids[position] - 1];
  const previous = history[position];
  const missed = history.filter(a => !a.correct);
  const french = challengeLocale === 'fr';
  const quick = !challengeLocale && items.filter(q => !module || q.module === module).length >= 10;
  const backLink = <Link className="practice-interactive-link" href={back}>← {label}</Link>;
  useEffect(() => { window.scrollTo(0, 0); }, [search]);
  useLayoutEffect(() => {
    if (!storageKey) return;
    const draft = mode === "quick10" && position < ids.length ? {
      moduleIndex: module === null ? -1 : modules.findIndex(item => item.name === module),
      answers: history.map(answer => [answer.selectedOption, answer.confidence] as const),
      position, selected, confidence,
    } : null;
    setStorageFailed(!saveGuideRound(storageKey, draft));
  }, [storageKey, mode, position, ids, module, history, selected, confidence, previous]);
  function move(index: number) {
    if (index < 0 || index > ids.length) return;
    // A selection belongs to the first unanswered question, even when
    // reviewing a previous explanation. Only a new round or grade clears it.
    setPosition(index);
  }
  function begin(next: string | null = null, mode: QuizMode = "standard") {
    setModule(next);
    setMode(mode);
    const filtered = items.filter(q => !next || next === q.module).map(q => q.id);
    setIds(mode === "missed" ? missed.map(a => a.questionId)
      : mode === "quick10" ? filtered.slice(0, 10) : filtered);
    setHistory([]);
    select(null); rate(null);
    move(0);
  }
  function confirm(answer = selected) {
    if (answer === null || !current || previous) return;
    select(null); rate(null);
    setHistory([...history, { questionId: current.id, questionObj: current, module: current.module,
      selectedOption: answer, correct: answer === current.correctIndex, confidence }]);
  }
  if (!pool.length) return backLink;
  return <QuizShell currentPath={currentPath ?? (challengeLocale ? "/crew-challenge" : "/us/courses")} courseTitle={title} courseSubtitle={title + (french ? " · Pratique gratuite" : " · Free practice")}
    courseLabel={title} history={history} correctCount={history.length - missed.length}
    wrongCount={missed.length} sessionSize={ids.length} modules={modules} selectedModule={module}
    onModuleChange={name => begin(name)} hasCalcOnly={false} calcOnly={false} onCalcOnlyToggle={() => {}}
    current={current} selected={previous ? previous.selectedOption : selected} confirmed={!!previous}
    confidence={previous ? previous.confidence : confidence} onConfidenceChange={rate}
    onSelect={immediateQuick10 && mode === "quick10" ? index => confirm(index) : select}
    onConfirm={() => confirm()} onNext={() => move(position + 1)} onGoBack={() => move(position - 1)}
    onModeChange={quick ? mode => begin(module, mode) : undefined}
    headerExtra={quick && <QuizModeBar examType="" currentMode={mode} standardDescription="Practice the questions in guide order"
      onModeChange={mode => begin(module, mode)} missedCount={missed.length} />}
    onResetSession={() => begin()} tutorOpen={false} showSteps={false}
    onTutorOpen={() => {}} onTutorClose={() => {}} onToggleSteps={() => {}}
    studySession={{
      publicLocale: challengeLocale, missed: missed.length, utilities: null,
      navigation: <div className="mx-auto w-full max-w-[916px] px-5">{backLink}
        {mode === "quick10" && (storageFailed || !storageKey) &&
          <p role="status">Keep this tab open. Refreshing will restart practice.</p>}
      </div>,
      nextLabel: position === ids.length - 1 ? (french ? "Voir les résultats" : "See results") : undefined,
      results: <div className="grid gap-2 text-left">
        {review?.(history)}
        {missed.length > 0 && <button type="button" className="practice-interactive-link" onClick={() => begin(module, "missed")}>
          {french ? "Revoir les erreurs" : "Retry missed questions"} ({missed.length})
        </button>}
        {backLink}
      </div>,
    }} />;
}

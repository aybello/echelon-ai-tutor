import { useLayoutEffect } from "react";
import { readRound, writeRound, type RoundDraft } from "@/lib/nyPrep/round";
import BrowserRevision from "@/components/BrowserRevision";
import { recordAnswer } from "@/lib/browserRevision";
import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link } from "wouter";
import { TRPCClientError } from "@trpc/client";
import { trpc } from "@/lib/trpc";
import { useMetaPracticeStart } from "@/hooks/useMetaPracticeStart";
import { nyStreamPass } from "@/lib/usGradeLinks";
import { watchIdentityChanges } from "@shared/identityChange";
import { signInHref } from "@shared/funnelNavigation";
import { nyPracticeHref, nyStreamTitles, type NYSelection } from "@shared/nyGradePractice";
import { nyExamProfile } from "@shared/nyExamPrep";
import { wastewaterStudyHref } from "@shared/wastewaterPaths";
import { usePageMeta } from "@/hooks/usePageMeta";
import { GradeReader } from "@/components/NYGradeStudy";
import { nyStudyPageHref } from "@shared/nyStudyPages";
import USGuideQuiz from "./USGuideQuiz";
import { chooseIds, defaultFilter, readProgress, type Entry, type Filter, type Mark } from "@/lib/nyPrep/session";
import NYPracticeLink from "@/components/NYPracticeLink";
import QuizShell from "@/components/QuizShell";
import QuizModeBar from "@/components/QuizModeBar";
import QuizSettingsDrawer from "@/components/QuizSettingsDrawer";
import QuizSkeleton from "@/components/QuizSkeleton";
import SiteNav from "@/components/SiteNav";
import AITutor from "@/components/AITutor";

type Client = ReturnType<typeof trpc.useUtils>["client"]["nyGrade"];
type Book = Awaited<ReturnType<Client["open"]["mutate"]>>;
type Page = Awaited<ReturnType<Client["page"]["mutate"]>>;
type Feedback = Awaited<ReturnType<Client["answer"]["mutate"]>>;
type Prompt = Page["items"][number];
type Source = { book: Book; index: Entry[]; restored?: RoundDraft & { history: Graded[] } };
type Props = { selection: NYSelection; sample: boolean };
type Graded = {
  questionId: number; module: string; selectedOption: number | null;
  correct: boolean; confidence: number | null; questionObj: Prompt & Feedback;
};

const roundKey = (book: Book) => ["ny.round.v1", book.path, book.version, book.owner].join(":");

async function restoreRound(book: Book, api: Client, signal: AbortSignal): Promise<Source["restored"]> {
  const draft = readRound(roundKey(book), book.index);
  if (!draft) return;
  try {
    const items = draft.marks.length ? await api.review.mutate({
      path: book.path, version: book.version, owner: book.owner, marks: draft.marks,
    }, { signal }) : [];
    const history = draft.marks.map(({ choice, id, confidence, review }, i) => {
      const row = items[i];
      if (row?.id !== id) throw new Error("Wrong review");
      return { questionId: id, module: row.module, selectedOption: choice,
        correct: choice === row.correctIndex, confidence, questionObj: { ...row, review } };
    });
    return { ...draft, history };
  } catch (error) {
    if (error instanceof TRPCClientError && error.data?.code === "BAD_REQUEST") return;
    throw error;
  }
}

function denied(err: unknown) {
  return err instanceof TRPCClientError && ["UNAUTHORIZED", "FORBIDDEN"].includes(err.data?.code);
}

export default function NYGradeQuiz({ selection, sample }: Props) {
  const { stream, grade } = selection;
  const title = "New York · " + nyStreamTitles[stream] + " · Grade " + grade;
  usePageMeta({ title: title + " | Echelon", description: "Practice New York operator exam questions and review explanations for your grade.", noindex: true });
  if (!sample) return <GradeCourse key={selection.id} selection={selection} />;
  const profile = nyExamProfile(stream, grade);
  return <GradeReader selection={selection}>{guide =>
    <USGuideQuiz title={title} key={selection.id} pool={guide.questions}
      topics={guide.questions.map(q => guide.sections[q.section].title)}
      returnHref={nyStudyPageHref(selection, "plan")} returnLabel={"Grade " + grade + " study plan"}
      review={answers => {
        const focus = guide.sections.map(({ title }, i) => {
          const group = answers.filter(h => h.module === title);
          const errors = group.filter(h => !h.correct).length;
          return { i, title, priority: errors / (group.length || 1) * (profile?.topics[i].count ?? 1) };
        }).sort((a, b) => b.priority - a.priority)[0];
        return <>
          {focus?.priority > 0 && <Link className="practice-interactive-link"
            href={nyStudyPageHref(selection, "plan", { section: focus.i })}>Review {focus.title}</Link>}
          <NYPracticeLink selection={selection} />
        </>;
      }} />}
  </GradeReader>;
}

// A denied read can mean a closed grade release as well as missing access.
// Never tell a learner that buying a stream will open an unavailable bank.
function GradeAccess({ selection }: { selection: NYSelection }) {
  const status = trpc.nyGrade.status.useQuery(undefined, { staleTime: 0, retry: false });
  const released = !status.isFetching && !status.isError && status.data?.enabled === true;
  const pass = new URLSearchParams({
    state: "NY", stream: selection.stream, grade: selection.grade, usProduct: nyStreamPass(selection),
  });
  return <>
    <p role="alert">{released
      ? "Grade practice requires an active pass for this stream. If you already have one, sign in with your checkout email."
      : "We couldn’t confirm access to this grade. Even with an active pass, only released grades are available. You can still use the free study plan."}</p>
    <div className="flex flex-wrap gap-5 font-semibold text-blue-800">
      <Link href={signInHref(nyPracticeHref(selection, "course"))}>Sign in</Link>
      {released && <Link href={"/us/courses?" + pass + "#course-prices"}>Check stream pass</Link>}
    </div>
  </>;
}

function GradeCourse({ selection }: { selection: NYSelection }) {
  const utils = trpc.useUtils();
  const api = useMemo(() => utils.client.nyGrade, [utils]);
  const [loaded, setLoaded] = useState<Source | "denied" | "error">();
  const [retry, setRetry] = useState(0);
  const { grade, id } = selection;
  useEffect(() => { window.scrollTo(0, 0); }, [id]);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function open() {
      try {
        const book = await api.open.mutate({ path: id }, { signal });
        if (book.path !== id || book.index.length !== 1000) throw new Error("Wrong bank");
        if (signal.aborted) return;
        const restored = await restoreRound(book, api, signal);
        if (!signal.aborted) setLoaded({ book, index: book.index, restored });
      } catch (err) {
        if (!signal.aborted) setLoaded(denied(err) ? "denied" : "error");
      }
    }
    function hide() {
      controller.abort();
      flushSync(() => setLoaded(undefined));
    }
    function reload() { hide(); setRetry(n => n + 1); }
    function visibility() { if (document.hidden) hide(); else reload(); }
    function restore(event: PageTransitionEvent) { if (event.persisted) reload(); }
    function storage(event: StorageEvent) { if (event.key === null || event.key === "manus-runtime-user-info") reload(); }
    if (!document.hidden) void open();
    const unsubscribe = watchIdentityChanges(reload);
    window.addEventListener("storage", storage);
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", restore);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      controller.abort();
      unsubscribe();
      window.removeEventListener("storage", storage);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", restore);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [id, api, retry]);
  const back = nyStudyPageHref(selection, "plan");
  if (!loaded) return <QuizSkeleton />;
  if (typeof loaded === "string") return <>
    <SiteNav currentPath="/us/courses" />
    <main className="mx-auto max-w-2xl space-y-5 p-6">
      <h1 className="text-2xl font-bold">New York · {nyStreamTitles[selection.stream]} · Grade {grade}</h1>
      {loaded === "denied" ? <GradeAccess selection={selection} /> :
        <p role="alert">Your quiz could not be loaded. Check your connection and try again.</p>}
      <div className="flex flex-wrap gap-5 font-semibold text-blue-800">
        <Link href={back}>Free study plan</Link>
        <button type="button" onClick={() => { setLoaded(undefined); setRetry(n => n + 1); }}>Try again</button>
      </div>
    </main>
  </>;
  return <Practice key={loaded.book.owner} source={loaded} selection={selection} api={api}
    onDenied={() => setLoaded("denied")} />;
}

type PracticeProps = { source: Source; selection: NYSelection; api: Client; onDenied: () => void };
function Practice(props: PracticeProps) {
  const { book, index } = props.source;
  const slot = ["echelon.study", book.path, book.version, book.owner].join(":");
  const [progress, setProgress] = useState(() => readProgress(slot));
  const [storageWarning, setStorageWarning] = useState(false);
  const [round, setRound] = useState(() => ({
    filter: props.source.restored?.filter ?? defaultFilter, revision: 0,
    ids: props.source.restored?.ids ?? chooseIds(index, progress, defaultFilter),
  }));
  function begin(filter: Filter, ids?: number[]) {
    setRound({ revision: round.revision + 1, filter, ids: ids ?? chooseIds(index, progress, filter) });
  }
  function save(id: number, mark: Mark) {
    const next = { ...progress, [id]: { ...progress[id], ...mark } };
    setProgress(next);
    try { localStorage.setItem(slot, JSON.stringify(next)); }
    catch { setStorageWarning(true); }
  }
  return <Round {...props} draft={round.revision === 0 ? props.source.restored : undefined} key={round.revision} ids={round.ids} progress={progress} save={save}
    filter={round.filter} begin={begin} storageWarning={storageWarning} />;
}

function Round({ source, draft, selection, api, onDenied, ids, progress, filter, begin, save, storageWarning }: PracticeProps & {
  draft?: Source["restored"]; ids: number[]; progress: Record<number, Mark>; filter: Filter; storageWarning: boolean;
  begin: (filter: Filter, ids?: number[]) => void; save: (id: number, mark: Mark) => void;
}) {
  const recordFirstAnswer = useMetaPracticeStart();
  const { index, book } = source;
  const { grade, stream } = selection;
  const { mode, module, settings, calc } = filter;
  const title = "New York · " + nyStreamTitles[stream] + " · Grade " + grade;
  const back = nyStudyPageHref(selection, "plan", { from: "course" });
  const profile = nyExamProfile(stream, grade);
  const mock = profile ? wastewaterStudyHref(profile.track === "collection" ? "collection" : "treatment", "NY") + "&tab=mock&grade=" + grade : undefined;
  const bound = useMemo(() => ({ path: book.path, owner: book.owner, version: book.version }), [book]);
  const [page, setPage] = useState<Page>();
  const [history, setHistory] = useState<Graded[]>(draft?.history ?? []);
  const [pos, setPos] = useState(draft?.pos ?? 0);
  const [selected, select] = useState<number | null>(draft?.selected ?? null);
  const [confidence, rate] = useState<number | null>(draft?.confidence ?? null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showSteps, setSteps] = useState(false);
  const [tutorOpen, setTutor] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const pending = useRef(false);
  const lifetime = useRef<AbortController | undefined>(undefined);
  const id = ids[pos];
  const [roundWarning, setRoundWarning] = useState(false);
  useLayoutEffect(() => {
    const savedRound = writeRound(roundKey(book), {
      ids, pos, filter, selected, confidence, updated: Date.now(),
      marks: history.map(row => ({ id: row.questionId, choice: row.selectedOption,
        confidence: row.confidence, review: row.questionObj.review ?? "" })),
    });
    setRoundWarning(!savedRound);
  }, [book, ids, pos, filter, selected, confidence, history]);
  const previous = history[pos];
  const batch = Math.floor(pos / 20);
  useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (!bound || !ids.length || batch * 20 >= ids.length) return;
    const controller = new AbortController();
    const { signal } = controller;
    const requested = ids.slice(batch * 20, batch * 20 + 20);
    void api.page.mutate({ ...bound, ids: requested }, { signal }).then(value => {
      if (signal.aborted) return;
      if (value.items.length !== requested.length || !value.items.every((q,i) => q.id === requested[i])) throw new Error("Wrong page");
      setPage(value);
    }).catch(err => {
      if (!signal.aborted) denied(err) ? onDenied() : setError(true);
    });
    return () => controller.abort();
  }, [api, ids, bound, batch, retry]);
  const prompt = previous?.questionObj ?? page?.items.find(q => q.id === id);
  const answered = history.filter(h => h.correct).length;
  const missed = history.filter(h => !h.correct);
  const failed = Object.values(progress).filter(m => m.correct === false).length;
  const saved = Boolean(progress[id]?.saved);
  const modules = Array.from(new Set(index.map(q => q.module)), name => ({ name }));
  const current = previous?.questionObj;
  function move(target: number) {
    if (pending.current || target < 0 || target > ids.length) return;
    select(null); rate(null); setTutor(false); setSteps(false); setPos(target);
  }
  async function confirm(choice: number | null) {
    const signal = lifetime.current?.signal;
    if (pending.current || previous || !prompt || !signal || signal.aborted) return;
    pending.current = true;
    setBusy(true);
    try {
      const result = await api.answer.mutate({ ...bound, id, token: page!.token, choice, includeReview: true }, { signal });
      if (signal.aborted) return;
      if (result.id !== id) throw new Error("Wrong question");
      if (choice !== null) recordFirstAnswer();
      const correct = result.correctIndex === choice;
      const prior = progress[id];
      save(id, { correct, low: confidence === 1,
        ...(prior?.correct === undefined || prior.revision ? { revision: recordAnswer(prior?.revision, correct, Date.now()) } : {}),
      });
      setHistory(rows => [...rows, { questionId: id, module: prompt.module, selectedOption: choice,
        correct, confidence, questionObj: { ...prompt, ...result } }]);
    } catch (err) {
      if (!signal.aborted) denied(err) ? onDenied() : setError(true);
    } finally {
      pending.current = false;
      if (!signal.aborted) setBusy(false);
    }
  }
  const studyLink = <Link className="inline-flex min-h-11 items-center font-semibold text-blue-800 underline" href={back}>← Grade {grade} study plan</Link>;
  const controls = <>
    <QuizModeBar examType={selection.id} currentMode={mode} missedCount={failed}
      onModeChange={mode => begin({ ...filter, mode })} onSettingsOpen={() => setSettingsOpen(true)} />
      <p className="mt-3 text-sm">{Object.values(progress).filter(m => m.correct !== undefined).length} of {index.length.toLocaleString("en-US")} answered on this browser</p>
      <div className="mt-2 flex flex-wrap gap-3">
        <button type="button" className="min-h-11 font-semibold text-blue-800" aria-pressed={mode === "bookmarked"}
          onClick={() => begin({ ...filter, mode: "bookmarked" })}>Bookmarks</button>
        <button type="button" className="min-h-11 font-semibold text-blue-800" aria-pressed={mode === "low-confidence"}
          onClick={() => begin({ ...filter, mode: "low-confidence" })}>Low confidence</button>
        {mock && <Link className="inline-flex min-h-11 items-center font-semibold text-blue-800" href={mock}>Mock exam</Link>}
      </div>
      <BrowserRevision items={index.map(item => ({ id: item.id, topic: item.module,
        seen: progress[item.id]?.correct !== undefined, mark: progress[item.id]?.revision }))}
        start={fresh => begin(defaultFilter, [fresh])} />
      {settingsOpen && <QuizSettingsDrawer settings={settings} totalQuestions={index.length} trialUnlocked
        onApply={settings => { setSettingsOpen(false); begin({ ...filter, settings }); }} onClose={() => setSettingsOpen(false)} />}
  </>;
  const results = <div className="grid gap-2 text-left">
    {!!missed.length && <button type="button" className="min-h-11 text-left font-semibold text-blue-800"
      onClick={() => begin({ ...filter, mode: "missed" }, missed.map(h => h.questionId))}>Retry missed questions ({missed.length})</button>}
    {studyLink}
  </div>;
  if (!ids.length || error) return <>
    <SiteNav currentPath="/us/courses" />
    <main className="mx-auto max-w-2xl space-y-3 p-6">
      <h1 className="text-xl font-bold">{title}</h1>
      {error ? <><p role="alert">The question could not be verified. Reload it to try again.</p>
        <button type="button" onClick={() => { setError(false); setPage(undefined); setRetry(n => n + 1); }}>Reload question</button></>
        : <><p role="status">No questions match these practice options yet.</p>
          <button type="button" className="font-semibold text-blue-800" onClick={() => begin(defaultFilter)}>Practice all topics</button></>}
      <div>{studyLink}</div>
    </main>
  </>;
  if (id && !prompt) return <QuizSkeleton />;
  return <QuizShell currentPath="/us/courses" courseLabel={title} courseTitle={title}
    courseSubtitle={title + " · Course practice"}
    history={history} correctCount={answered} wrongCount={history.length - answered} sessionSize={ids.length}
    modules={modules} selectedModule={module} onModuleChange={module => begin({ ...filter, module })}
    hasCalcOnly calcOnly={calc} onCalcOnlyToggle={() => begin({ ...filter, calc: !calc })}
    current={prompt} selected={previous ? previous.selectedOption : selected} confirmed={!!previous}
    confidence={previous ? previous.confidence : confidence} showSteps={showSteps} tutorOpen={tutorOpen}
    onSelect={select} onConfirm={() => confirm(selected)} onNext={() => move(pos + 1)} onGoBack={() => move(pos - 1)}
    onConfidenceChange={rate} onToggleSteps={() => setSteps(v => !v)}
    onTutorOpen={() => setTutor(true)} onTutorClose={() => setTutor(false)}
    onResetSession={() => begin(defaultFilter)} onModeChange={mode => begin({ ...filter, mode })}
    questionStatus={busy ? "loading" : undefined} headerExtra={controls}
    timedSeconds={settings.timedMode ? settings.timedSeconds : 0} onTimeUp={() => confirm(selected)}
    moduleOverviews={Object.keys(book.notes).length ? book.notes : undefined}
    mockExamHref={mock}
    studySession={{ missed: failed, results, notesKey: "ny-" + stream,
      navigation: <div className="mx-auto flex max-w-[920px] flex-wrap items-center justify-between gap-3 px-4">{studyLink}
        {storageWarning && <span role="status">Progress is available in this tab only.</span>}
        {roundWarning && <p role="alert" className="w-full rounded-lg bg-amber-50 p-3 text-sm font-semibold text-amber-950">
          This browser could not save your place. Switching tabs or reloading may restart this round.
        </p>}</div>,
      utilities: <div className="practice-utilities"><button type="button" aria-pressed={saved}
        onClick={() => save(id, { saved: !saved })}>{saved ? "Remove bookmark" : "Bookmark"}</button></div>,
      nextLabel: pos + 1 === ids.length ? "See results" : undefined }}
    renderAITutor={current?.feedback ? close => <AITutor key={id} question={null} history={[]} userAnswer={null}
      patternMode={false} onClose={close} examType={selection.id}
      adapter={{ locale: "en", introduction: "Ask about this question or work through the steps with me.",
        send: async ({ messages }, signal) => {
          try {
            return await api.tutor.mutate({ ...bound, reference: { kind: "practice", id: String(id), feedback: current.feedback! }, messages }, { signal });
          } catch (err) { if (!signal.aborted && denied(err)) onDenied(); throw err; }
        } }} /> : undefined}
  />;
}

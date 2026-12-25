import { useEffect, useState, type ReactNode } from "react";
import { Link, useSearch } from "wouter";
import QuizModeBar, { type QuizMode } from "@/components/QuizModeBar";
import QuizShell from "@/components/QuizShell";
import { backToGuideHref } from "@shared/usGuidePractice";
import type { StudyQuestion } from "@/lib/wastewaterGuides/types";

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

// A guide owns no paid question IDs. It uses Ontario's question page and
// report, with a short in-memory session and no database writes.
export default function USGuideQuiz({ title, pool, topics, returnHref, returnLabel, review, challengeLocale, currentPath, immediateQuick10 }: Props) {
  const search = useSearch();
  const back = returnHref ?? backToGuideHref(search);
  const label = returnLabel ?? "Study guide";
  const items = pool.map((q, i) => ({ id: i + 1, question: q.prompt, options: q.choices,
    module: topics?.[i] ?? title, correctIndex: q.correct, explanation: q.explanation }));
  const [ids, setIds] = useState(() => items.map(q => q.id));
  const [module, setModule] = useState<string | null>(null);
  const [mode, setMode] = useState<QuizMode>("standard");
  const [history, setHistory] = useState<Answer[]>([]);
  const [position, setPosition] = useState(0);
  const [selected, select] = useState<number | null>(null);
  const [confidence, rate] = useState<number | null>(null);
  const current = items[ids[position] - 1];
  const previous = history[position];
  const missed = history.filter(a => !a.correct);
  const modules = Array.from(new Set(items.map(q => q.module)), name => ({ name }));
  const french = challengeLocale === 'fr';
  const quick = !challengeLocale && items.filter(q => !module || q.module === module).length >= 10;
  const backLink = <Link className="practice-interactive-link" href={back}>← {label}</Link>;
  useEffect(() => { window.scrollTo(0, 0); }, [search]);
  function move(index: number) {
    if (index < 0 || index > ids.length) return;
    setPosition(index); select(null); rate(null);
  }
  function begin(next: string | null = null, mode: QuizMode = "standard") {
    setModule(next);
    setMode(mode);
    const filtered = items.filter(q => !next || next === q.module).map(q => q.id);
    setIds(mode === "missed" ? missed.map(a => a.questionId)
      : mode === "quick10" ? filtered.slice(0, 10) : filtered);
    setHistory([]);
    move(0);
  }
  function confirm(answer = selected) {
    if (answer === null || !current || previous) return;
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
      navigation: <div className="mx-auto w-full max-w-[916px] px-5">{backLink}</div>,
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

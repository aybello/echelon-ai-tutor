import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation, useSearch } from "wouter";
import type { CourseEntry } from "@shared/courseRegistry";
import { courseProvinceHref, funnelProvince } from "@shared/funnelNavigation";
import { withUSStudyContext } from "@shared/usStudyContext";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuestionBank } from "@/hooks/useQuestionBank";
import { adaptCourseQuestionsToInteractiveDrills } from "@/lib/courseInteractiveAdapter";
import { getCourseWorkspaceTabs } from "@/lib/courseNavigation";
import FlashcardErrorBoundary from "./FlashcardErrorBoundary";
import { InteractiveDrill } from "./InteractiveDrill";
import PurchaseGate from "./PurchaseGate";
import SiteNav from "./SiteNav";
import "./QuestionBankGames.css";

// These drills use only the current course's authorized practice questions.
// Published games and their saved sessions have a separate delivery path.
const ROUND_SIZE = 10;

function BankActivities({ bankKey, standAlone }: { bankKey: string; standAlone: boolean }) {
  const { questions: loaded, isLoading, dbUnavailable, error } = useQuestionBank(bankKey, "full", "practice");
  // The bank is fetched again when the learner returns to the tab, and a large bank answers with a new
  // random set. Keep the first set for the whole visit, so the question on screen never changes.
  const [questions, keep] = useState(loaded);
  if (!questions?.length && loaded?.length) keep(loaded);
  const examples = useMemo(() => {
    const all = [...adaptCourseQuestionsToInteractiveDrills(questions, { standAloneQuestions: standAlone }).examples];
    // A large deck is dealt in short mixed rounds, in a new order on each visit.
    if (standAlone) for (let i = all.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [all[i], all[j]] = [all[j]!, all[i]!];
    }
    return all;
  }, [questions, standAlone]);
  const [round, setRound] = useState(0);
  const drill = useRef<HTMLDivElement>(null);
  // A new round replaces the whole drill, so keyboard focus follows it to the new question.
  useEffect(() => { if (round > 0) drill.current?.querySelector<HTMLElement>("h2")?.focus(); }, [round]);
  const rounds = Math.max(1, Math.ceil(examples.length / ROUND_SIZE));
  const dealt = useMemo(() => standAlone
    ? examples.slice((round % rounds) * ROUND_SIZE, (round % rounds + 1) * ROUND_SIZE) : examples, [examples, round, rounds, standAlone]);
  if (isLoading && !questions?.length) return <p role="status">Loading activities…</p>;
  if (!questions?.length && dbUnavailable && error) {
    return <div className="bank-games__notice" role="alert">
      <p>We couldn’t load the practice questions for these games.</p>
      <button type="button" onClick={() => window.location.reload()}>Try again</button>
    </div>;
  }
  if (!examples.length) return <p className="bank-games__notice" role="status">
    No questions are available for games in this course right now. Try practice questions or flashcards.
  </p>;
  if (!standAlone) return <InteractiveDrill examples={dealt} />;
  return <div ref={drill}>
    <InteractiveDrill key={round} examples={dealt} hideModeNavigation onNewRound={rounds > 1 ? () => setRound(value => value + 1) : undefined} />
  </div>;
}

type Props = {
  course: CourseEntry;
  /** A matching game built from the course's written cards, offered beside the question drills. */
  matching?: ReactNode;
  /** The bank's questions stand alone, so every text question can be used. See the drill adapter. */
  standAlone?: boolean;
  /** Lines for the paywall, when the course states its own. */
  features?: string[];
};

export default function QuestionBankGames({ course, matching, standAlone = false, features }: Props) {
  const search = useSearch();
  const [, navigate] = useLocation();
  // The choice stays in the address, so a reload reopens the same game.
  const showMatching = Boolean(matching) && new URLSearchParams(search).get("game") === "matching";
  const province = funnelProvince(new URLSearchParams(search).get("province"));
  const backPath = course.examFamily === "ontario"
    ? courseProvinceHref(course.quizPath, course.courseKey, province, search)
    : withUSStudyContext(course.quizPath, course.productKey, search);
  // The header finds the course, and marks its Games tab, from this address.
  const gamesPath = getCourseWorkspaceTabs(course).find(tab => tab.kind === "games")?.href ?? window.location.pathname;
  const choose = (game?: string) => {
    const params = new URLSearchParams(search);
    if (game) params.set("game", game); else params.delete("game");
    navigate(`${gamesPath}${params.size ? `?${params}` : ""}`, { replace: true });
  };
  usePageMeta({
    title: `${course.displayName} Interactive Drills`,
    description: `Quick games based on ${course.displayName} practice questions. Independent exam preparation.`,
    noindex: true,
  });

  return <FlashcardErrorBoundary examName={`${course.displayName} games`} backPath={backPath}>
    <PurchaseGate examType={course.courseKey} productKey={course.productKey} features={features} backPath={backPath}>
      <div className="bank-games">
        {/* The same header and course tabs as practice, flashcards and the mock exam. */}
        <SiteNav currentPath={gamesPath} />
        <main className="bank-games__workspace">
          <header>
            <p>Practice games</p>
            <h1>{course.displayName}</h1>
          </header>
          {matching && <div className="bank-games__choices" role="group" aria-label="Choose a game">
            <button type="button" aria-pressed={!showMatching} onClick={() => choose()}>Rapid Swipe</button>
            <button type="button" aria-pressed={showMatching} onClick={() => choose("matching")}>Matching cards</button>
          </div>}
          {showMatching ? matching : <BankActivities key={course.questionBankKey} bankKey={course.questionBankKey} standAlone={standAlone} />}
        </main>
      </div>
    </PurchaseGate>
  </FlashcardErrorBoundary>;
}

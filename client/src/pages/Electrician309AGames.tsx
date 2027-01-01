import { useMemo, useRef, useState } from "react";
import { useLocation } from "wouter";
import { z } from "zod";
import QuestionBankGames from "@/components/QuestionBankGames";
import { ELECTRICIAN_309A_PASS_FEATURES } from "@/components/electrician309a/course";
import CardsNotice from "@/components/electrician309a/CardsNotice";
import { MatchGame, matchProgressSchema, type MatchProgress } from "@/courseSuite/StudyTools";
import { useElectrician309ACards } from "@/hooks/useElectrician309ACards";
import { dealMatchRounds } from "@/lib/writtenCardRounds";
import { getCourseByKey } from "@shared/courseRegistry";

// Only the deal and the position are saved, in this tab. No card text or answer is stored.
const SAVE_KEY = "echelon_309a_matching";
const savedGameSchema = z.object({ seed: z.number().int().nonnegative(), progress: matchProgressSchema.optional() });
type SavedGame = z.infer<typeof savedGameSchema>;

function readSavedGame(): SavedGame {
  try {
    const saved = savedGameSchema.safeParse(JSON.parse(sessionStorage.getItem(SAVE_KEY) ?? "null"));
    if (saved.success) return saved.data;
  } catch { /* Start a new deal. */ }
  return { seed: Math.floor(Math.random() * 2 ** 31) };
}

function MatchingCards() {
  const [, navigate] = useLocation();
  const { cards, isLoading, locked, unavailable, retry } = useElectrician309ACards();
  const [saved] = useState(readSavedGame);
  // The latest position, so the game reopens where it was if it ever has to close during this visit.
  const latest = useRef(saved.progress);
  const rounds = useMemo(() => dealMatchRounds(cards, saved.seed), [cards, saved.seed]);
  const save = (progress: MatchProgress) => {
    latest.current = progress;
    try { sessionStorage.setItem(SAVE_KEY, JSON.stringify({ seed: saved.seed, progress })); } catch { /* The round still plays. */ }
  };
  if (isLoading) return <p role="status">Loading cards…</p>;
  if (locked || unavailable || !rounds.length) return <CardsNotice locked={locked} onRetry={retry} />;
  return <MatchGame rounds={rounds} initialState={latest.current} onStateChange={save} testId="electrician-match-game"
    exitLabel="Open flashcards" onExit={() => navigate("/electrician-309a-flashcards")} />;
}

export default function Electrician309AGames() {
  const course = getCourseByKey("electrician-309a");
  if (!course?.isActive) return <main><h1>Course unavailable</h1><a href="/#courses">Browse courses</a></main>;
  return <QuestionBankGames course={course} standAlone features={ELECTRICIAN_309A_PASS_FEATURES} matching={<MatchingCards />} />;
}

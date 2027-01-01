import { useMemo, useRef, useState } from "react";
import { useLocation } from "wouter";
import { z } from "zod";
import WrittenCardsNotice from "@/components/WrittenCardsNotice";
import { MatchGame, matchProgressSchema, type MatchProgress } from "@/courseSuite/StudyTools";
import { useWrittenCards } from "@/hooks/useWrittenCards";
import { dealMatchRounds } from "@/lib/writtenCardRounds";
import type { ElectricianCourseKey } from "@shared/electricianCourses";

// Only the deal and the position are saved, in this tab. No card text or answer is stored.
const savedGameSchema = z.object({ seed: z.number().int().nonnegative(), progress: matchProgressSchema.optional() });
type SavedGame = z.infer<typeof savedGameSchema>;

function readSavedGame(saveKey: string): SavedGame {
  try {
    const saved = savedGameSchema.safeParse(JSON.parse(sessionStorage.getItem(saveKey) ?? "null"));
    if (saved.success) return saved.data;
  } catch { /* Start a new deal. */ }
  return { seed: Math.floor(Math.random() * 2 ** 31) };
}

/** A matching game dealt from a course's written cards. `saveKey` keeps each course's round apart. */
export default function WrittenCardMatching({ courseKey, saveKey, flashcardPath }: { courseKey: ElectricianCourseKey; saveKey: string; flashcardPath: string }) {
  const [, navigate] = useLocation();
  const { cards, isLoading, locked, unavailable, retry } = useWrittenCards(courseKey);
  const [saved] = useState(() => readSavedGame(saveKey));
  // The latest position, so the game reopens where it was if it ever has to close during this visit.
  const latest = useRef(saved.progress);
  const rounds = useMemo(() => dealMatchRounds(cards, saved.seed), [cards, saved.seed]);
  const save = (progress: MatchProgress) => {
    latest.current = progress;
    try { sessionStorage.setItem(saveKey, JSON.stringify({ seed: saved.seed, progress })); } catch { /* The round still plays. */ }
  };
  if (isLoading) return <p role="status">Loading cards…</p>;
  if (locked || unavailable || !rounds.length) return <WrittenCardsNotice locked={locked} onRetry={retry} />;
  return <MatchGame rounds={rounds} initialState={latest.current} onStateChange={save} testId="electrician-match-game"
    exitLabel="Open flashcards" onExit={() => navigate(flashcardPath)} />;
}

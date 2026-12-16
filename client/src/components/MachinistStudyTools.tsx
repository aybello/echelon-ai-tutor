import { useMemo } from 'react';
import { z } from 'zod';
import { buildStudyDeck, buildStudyRounds, type StudyLesson } from '@shared/courseSuite';
import * as Tools from '@/courseSuite/StudyTools';
import { MACHINIST_FLASHCARDS } from './machinistFlashcardDeck';

// Compatibility entry points for the existing 429A tools and saved fixtures.
export type { Flashcard, MatchPair, MatchRound, StudyLesson } from '@shared/courseSuite';
export { matchLayout, matchProgressSchema } from '@/courseSuite/StudyTools';
export const flashcardProgressSchema = Tools.flashcardProgressSchema.extend({ reviewLater: z.array(z.string().regex(/^[A-H]-card-[1-9]$/)).max(64) });
export function buildFlashcards(lessons: readonly StudyLesson[]) { return buildStudyDeck(lessons, MACHINIST_FLASHCARDS); }
export function buildMatchRounds(lessons: readonly StudyLesson[]) { return buildStudyRounds(lessons, buildFlashcards(lessons)); }
export function FlashcardDeck({ lessons, ...props }: Tools.ToolProps<Tools.FlashcardProgress> & { lessons: readonly StudyLesson[] }) {
  const deck = useMemo(() => buildFlashcards(lessons), [lessons]);
  return <Tools.FlashcardDeck {...props} deck={deck} testId='machinist-flashcards' />;
}
export function MatchGame({ lessons, ...props }: Tools.ToolProps<Tools.MatchProgress> & { lessons: readonly StudyLesson[] }) {
  const rounds = useMemo(() => buildMatchRounds(lessons), [lessons]);
  return <Tools.MatchGame {...props} rounds={rounds} testId='machinist-match-game' />;
}
export function StudyNotes(props: { lessons: readonly StudyLesson[]; answered: number; total: number }) {
  return <Tools.StudyNotes {...props} testId='machinist-notes' intro={`Study ${props.lessons.length} section lessons and work through ${props.total} practice items. The four-hour mock uses a separate set of 135 items.`} />;
}

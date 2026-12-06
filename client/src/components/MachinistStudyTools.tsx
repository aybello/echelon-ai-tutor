import { useMemo, useState } from 'react';
import { z } from 'zod';
import { MACHINIST_FLASHCARDS } from './machinistFlashcardDeck';

// Study tools for the free 429A course. They use only the eight lesson texts the
// workspace already shows to learners. Practice and mock answer keys are never read
// here, so these tools cannot reveal reserved mock content or practice keys.

export type StudyLesson = {
  area: string;
  title: string;
  objectives: string[];
  lesson: string[];
  workedExample: string;
  takeaway: string;
};

export type Flashcard = { id: string; area: string; front: string; back: string };

const card = 'min-w-0 space-y-4 rounded-xl border border-slate-300 bg-white p-4 shadow-sm sm:p-6';
const button = 'machinist-button min-h-11 rounded-md bg-blue-900 px-4 py-2 font-semibold text-white hover:bg-blue-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800 disabled:bg-slate-600 disabled:opacity-75';
const quiet = 'min-h-11 rounded-md border border-slate-500 bg-white px-4 py-2 font-semibold text-slate-950 hover:bg-slate-100 disabled:opacity-60';

/** Authored deck: six study cards per section (formulas, short calculations, terms, decisions and common errors). */
export function buildFlashcards(lessons: readonly StudyLesson[]): Flashcard[] {
  const areas = new Set(lessons.map(lesson => lesson.area));
  return lessons.flatMap(lesson => MACHINIST_FLASHCARDS.filter(card => card.area === lesson.area))
    .filter(card => areas.has(card.area)).map(card => ({ ...card }));
}

export type MatchPair = { id: string; area: string; prompt: string; answer: string };
export type MatchRound = { number: number; pairs: MatchPair[] };

/** Six rounds of eight question-answer pairs from the study cards: round n uses card n from every section. */
export function buildMatchRounds(lessons: readonly StudyLesson[]): MatchRound[] {
  const deck = buildFlashcards(lessons);
  const bySection = lessons.map(lesson => deck.filter(card => card.area === lesson.area));
  const rounds = bySection.length ? Math.min(...bySection.map(cards => cards.length)) : 0;
  return Array.from({ length: rounds }, (_, index) => ({
    number: index + 1,
    pairs: bySection.map(cards => cards[index]!).map(card => ({ id: card.id, area: card.area, prompt: card.front, answer: card.back })),
  }));
}

/** Reproducible shuffle (small LCG), so a round looks the same after a reload. */
function seededOrder(count: number, seed: number): number[] {
  const order = Array.from({ length: count }, (_, i) => i);
  let state = seed >>> 0 || 1;
  for (let i = count - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order;
}

/** Both columns shuffled per round; no question sits in the same row as its own answer. */
export function matchLayout(count: number, round: number): { left: number[]; right: number[] } {
  const left = seededOrder(count, 7919 * round + 11);
  let right = seededOrder(count, 104729 * round + 3);
  for (let k = 0; k < count && right.some((pair, row) => pair === left[row]); k++) right = [...right.slice(1), right[0]!];
  return { left, right };
}


const cursor = z.number().int().nonnegative();
const pairIndices = z.array(cursor).max(8);
export const flashcardProgressSchema = z.object({
  index: cursor, revealed: z.boolean(), reviewing: z.boolean(),
  reviewLater: z.array(z.string().regex(/^[A-H]-card-[1-9]$/)).max(64),
});
export const matchProgressSchema = z.object({
  roundIndex: cursor, picked: cursor.nullable(), matched: pairIndices, misses: pairIndices,
});
type FlashcardProgress = z.infer<typeof flashcardProgressSchema>;
type MatchProgress = z.infer<typeof matchProgressSchema>;
type ToolProps<T> = { lessons: readonly StudyLesson[]; onExit: () => void; initialState?: T; onStateChange?: (state: T) => void };

function clampIndex(index: number, length: number) {
  return Number.isSafeInteger(index) ? Math.max(0, Math.min(index, length - 1)) : 0;
}

// Report progress once per learner action, not on mount or callback identity changes.
function useProgress<T extends object>(initial: () => T, onStateChange?: (state: T) => void) {
  const [state, setState] = useState<T>(initial);
  function update(patch: Partial<T>) {
    const next = { ...state, ...patch };
    setState(next);
    onStateChange?.(next);
  }
  return [state, update] as const;
}

export function FlashcardDeck({ lessons, onExit, initialState, onStateChange }: ToolProps<FlashcardProgress>) {
  const deck = useMemo(() => buildFlashcards(lessons), [lessons]);
  const [{ index, revealed, reviewLater, reviewing }, update] = useProgress<FlashcardProgress>(() => {
    const reviewLater = deck.filter(c => initialState?.reviewLater.includes(c.id)).map(c => c.id);
    const reviewing = initialState?.reviewing === true && reviewLater.length > 0;
    const index = clampIndex(initialState?.index ?? 0, reviewing ? reviewLater.length : deck.length);
    const revealed = initialState?.revealed === true && initialState.index === index && initialState.reviewing === reviewing;
    return { index, revealed, reviewLater, reviewing };
  }, onStateChange);
  const cards = reviewing ? deck.filter(c => reviewLater.includes(c.id)) : deck;
  const current = cards[index];
  const go = (next: number) => update({ index: next, revealed: false });
  if (!current) return <section className={card}><p>No flashcards are available yet.</p></section>;
  const nextIndex = Math.min(index + 1, cards.length - 1);
  const markReview = () => update({
    reviewLater: reviewLater.includes(current.id) ? reviewLater : [...reviewLater, current.id],
    index: nextIndex, revealed: false,
  });
  return (
    <section className={card} aria-labelledby="flashcard-heading" data-testid="machinist-flashcards">
      <h2 id="flashcard-heading" className="text-xl font-semibold">Card deck</h2>
      <p className="text-sm text-slate-700">{reviewing ? 'Review card' : 'Card'} {index + 1} of {cards.length}. Recall the answer before you reveal it. These cards come from the section notes, not from exam questions.</p>
      <div className="rounded-lg border-2 border-blue-900 bg-slate-50 p-4 sm:p-6" aria-live="polite">
        {(revealed || !current.id.includes('-objective-')) && <p className="text-xs font-semibold uppercase tracking-wide text-blue-900">Section {current.area}</p>}
        <p className="mt-2 text-lg font-semibold text-slate-950" data-testid="flashcard-front">{current.front}</p>
        {revealed ? <p className="mt-4 whitespace-pre-line text-slate-900" data-testid="flashcard-back">{current.back}</p> : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {!revealed
          ? <button type="button" className={button} onClick={() => update({ revealed: true })}>Reveal answer</button>
          : <>
              {!reviewing && <button type="button" className={quiet} onClick={markReview}>Review again</button>}
              <button type="button" className={button} onClick={() => go(nextIndex)} disabled={index >= cards.length - 1}>Got it, next</button>
            </>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={quiet} onClick={() => go(Math.max(index - 1, 0))} disabled={index === 0}>Previous card</button>
        <button type="button" className={quiet} onClick={() => go(0)} disabled={index === 0}>Start over</button>
        {reviewing
          ? <button type="button" className={quiet} onClick={() => update({ reviewing: false, index: deck.length - 1, revealed: false })}>Back to full deck</button>
          : index === deck.length - 1 && reviewLater.length > 0 && <button type="button" className={button} onClick={() => update({ reviewing: true, index: 0, revealed: false })}>Review marked cards</button>}
        <button type="button" className={quiet} onClick={onExit}>Back to notes</button>
      </div>
      <p className="text-sm text-slate-700">Marked to review in this tab: {reviewLater.length} of {deck.length}.</p>
    </section>
  );
}

export function MatchGame({ lessons, onExit, initialState, onStateChange }: ToolProps<MatchProgress>) {
  const rounds = useMemo(() => buildMatchRounds(lessons), [lessons]);
  const [{ roundIndex, picked, matched, misses }, update] = useProgress<MatchProgress>(() => {
    const roundIndex = clampIndex(initialState?.roundIndex ?? 0, rounds.length);
    const saved = initialState?.roundIndex === roundIndex ? initialState : undefined;
    const indices = rounds[roundIndex]?.pairs.map((_, i) => i) ?? [];
    const matched = indices.filter(i => saved?.matched.includes(i));
    const misses = indices.filter(i => saved?.misses.includes(i));
    const pick = saved?.picked ?? null;
    return { roundIndex, matched, misses, picked: pick !== null && indices.includes(pick) && !matched.includes(pick) ? pick : null };
  }, onStateChange);
  const firstTry = matched.filter(i => !misses.includes(i)).length;
  const [message, setMessage] = useState(picked !== null ? 'Now choose the matching answer.' : matched.length ? 'Matched.' : 'Pick a question, then its answer.');
  const round = rounds[roundIndex];
  const pairs = round?.pairs ?? [];
  const layout = useMemo(() => matchLayout(pairs.length, roundIndex + 1), [pairs.length, roundIndex]);
  const finished = matched.length === pairs.length && pairs.length > 0;
  if (!round) return <section className={card}><p>No match game is available yet.</p></section>;

  const resetRound = (nextRound: number) => {
    update({ roundIndex: nextRound, picked: null, matched: [], misses: [] });
    setMessage('Pick a question, then its answer.');
  };
  const chooseSection = (pairIndex: number) => {
    if (picked === null) { setMessage('Choose a question first.'); return; }
    if (picked === pairIndex) {
      update({ matched: [...matched, picked], picked: null });
      setMessage('Matched.');
    } else {
      if (!misses.includes(picked)) update({ misses: [...misses, picked] });
      setMessage('Not that answer. Try again.');
    }
  };

  return (
    <section className={card} aria-labelledby="match-heading" data-testid="machinist-match-game">
      <h2 id="match-heading" className="text-xl font-semibold">Match each question to its answer</h2>
      <p className="text-sm text-slate-700">Round {round.number} of {rounds.length}. Each question has exactly one answer. The questions and answers come from the study cards.</p>
      <p role="status" className="font-semibold text-slate-900">{finished ? `Round complete. ${firstTry} of ${pairs.length} matched on the first try.` : message}</p>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <h3 className="font-semibold">Questions</h3>
          {layout.left.map(i => {
            const pair = pairs[i]!;
            const done = matched.includes(i);
            return <button type="button" key={pair.id} disabled={done} aria-pressed={picked === i}
              onClick={() => { update({ picked: i }); setMessage('Now choose the matching answer.'); }}
              className={`block min-h-11 w-full rounded-md border p-3 text-left text-slate-950 ${done ? 'border-green-700 bg-green-50' : picked === i ? 'border-blue-900 bg-blue-50' : 'border-slate-400 bg-white hover:bg-slate-50'}`}>
              {pair.prompt}
            </button>;
          })}
        </div>
        <div className="space-y-2">
          <h3 className="font-semibold">Answers</h3>
          {layout.right.map(pairIndex => {
            const pair = pairs[pairIndex]!;
            const done = matched.includes(pairIndex);
            return <button type="button" key={pair.id} disabled={done || finished} onClick={() => chooseSection(pairIndex)}
              className={`block min-h-11 w-full rounded-md border p-3 text-left text-slate-950 ${done ? 'border-green-700 bg-green-50' : 'border-slate-400 bg-white hover:bg-slate-50'}`}>
              {pair.answer}
            </button>;
          })}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {finished && roundIndex < rounds.length - 1 && <button type="button" className={button} onClick={() => resetRound(roundIndex + 1)}>Next round</button>}
        {finished && <button type="button" className={quiet} onClick={() => resetRound(roundIndex)}>Play this round again</button>}
        {!finished && <button type="button" className={quiet} onClick={() => resetRound(roundIndex)}>Restart round</button>}
        <button type="button" className={quiet} onClick={onExit}>Back to notes</button>
      </div>
    </section>
  );
}

/** Study notes: one collapsible section per lesson, with objectives, teaching notes, worked example and takeaway. */
export function StudyNotes({ lessons, answered, total }: { lessons: readonly StudyLesson[]; answered: number; total: number }) {
  return (
    <section className={card} aria-labelledby="notes-heading" data-testid="machinist-notes">
      <h2 id="notes-heading" className="text-xl font-semibold">Study notes</h2>
      <p className="text-sm text-slate-700">Study eight section lessons and work through 115 practice items. The four-hour mock uses a separate set of 135 items.</p>
      <p>{answered} / {total} practice questions answered.</p>
      {lessons.map(lesson => <details key={lesson.area} className="rounded-md border border-slate-200 p-3">
        <summary className="cursor-pointer font-semibold">Section {lesson.area}: {lesson.title}</summary>
        <div className="space-y-3 pt-3">
          <h4 className="font-semibold">Objectives</h4>
          <ul className="list-disc pl-5">{lesson.objectives.map((line, i) => <li key={i}>{line}</li>)}</ul>
          {lesson.lesson.map((line, i) => <p key={i}>{line}</p>)}
          <p><strong>Worked example: </strong>{lesson.workedExample}</p>
          <p><strong>Takeaway: </strong>{lesson.takeaway}</p>
        </div>
      </details>)}
    </section>
  );
}

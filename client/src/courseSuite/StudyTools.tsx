import { useMemo, useState } from 'react';
import { z } from 'zod';
import { MAX_SUITE_CARDS, suiteItemId, type StudyLesson, type Flashcard, type MatchRound } from '@shared/courseSuite';

const card = 'min-w-0 space-y-4 rounded-xl border border-slate-300 bg-white p-4 shadow-sm sm:p-6';
const button = 'machinist-button min-h-11 rounded-md bg-blue-900 px-4 py-2 font-semibold text-white hover:bg-blue-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800 disabled:bg-slate-600 disabled:opacity-75';
const quiet = 'min-h-11 rounded-md border border-slate-500 bg-white px-4 py-2 font-semibold text-slate-950 hover:bg-slate-100 disabled:opacity-60';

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
export function matchLayout(count: number, round: number): { left: number[]; right: number[] } {
  const left = seededOrder(count, 7919 * round + 11);
  let right = seededOrder(count, 104729 * round + 3);
  for (let k = 0; k < count && right.some((pair, row) => pair === left[row]); k++) right = [...right.slice(1), right[0]!];
  if (count > 1 && right.some((pair, row) => pair === left[row])) right = [...left.slice(1), left[0]!];
  return { left, right };
}

const cursor = z.number().int().nonnegative();
const pairIndices = z.array(cursor).max(8);
export const flashcardProgressSchema = z.object({
  index: cursor, revealed: z.boolean(), reviewing: z.boolean(), reviewLater: z.array(suiteItemId).max(MAX_SUITE_CARDS),
});
export const matchProgressSchema = z.object({ roundIndex: cursor, picked: cursor.nullable(), matched: pairIndices, misses: pairIndices });
export type FlashcardProgress = z.infer<typeof flashcardProgressSchema>;
export type MatchProgress = z.infer<typeof matchProgressSchema>;
export type ToolProps<T> = { onExit: () => void; initialState?: T; onStateChange?: (state: T) => void; testId?: string };

function clampIndex(index: number, length: number) {
  return Number.isSafeInteger(index) ? Math.max(0, Math.min(index, length - 1)) : 0;
}
function useProgress<T extends object>(initial: () => T, onStateChange?: (state: T) => void) {
  const [state, setState] = useState<T>(initial);
  function update(patch: Partial<T>) {
    const next = { ...state, ...patch };
    setState(next); onStateChange?.(next);
  }
  return [state, update] as const;
}

export function FlashcardDeck({ deck, onExit, initialState, onStateChange, testId }: ToolProps<FlashcardProgress> & { deck: readonly Flashcard[] }) {
  const [{ index, revealed, reviewLater, reviewing }, update] = useProgress<FlashcardProgress>(() => {
    const marked = new Set(initialState?.reviewLater);
    const reviewLater = deck.filter(c => marked.has(c.id)).map(c => c.id);
    const reviewing = initialState?.reviewing === true && reviewLater.length > 0;
    const index = clampIndex(initialState?.index ?? 0, reviewing ? reviewLater.length : deck.length);
    const revealed = initialState?.revealed === true && initialState.index === index && initialState.reviewing === reviewing;
    return { index, revealed, reviewLater, reviewing };
  }, onStateChange);
  const cards = reviewing ? deck.filter(c => reviewLater.includes(c.id)) : deck;
  const current = cards[index];
  const go = (next: number) => update({ index: next, revealed: false });
  if (!current) return <section className={card}><p role='alert'>Course unavailable: missing study deck.</p></section>;
  const nextIndex = Math.min(index + 1, cards.length - 1);
  const markReview = () => update({ reviewLater: reviewLater.includes(current.id) ? reviewLater : [...reviewLater, current.id], index: nextIndex, revealed: false });
  return (
    <section className={card} aria-labelledby='flashcard-heading' data-testid={testId}>
      <h2 id='flashcard-heading' className='text-xl font-semibold'>Card deck</h2>
      <p className='text-sm text-slate-700'>{reviewing ? 'Review card' : 'Card'} {index + 1} of {cards.length}. Recall the answer before you reveal it. These cards come from the section notes, not from exam questions.</p>
      <div className='rounded-lg border-2 border-blue-900 bg-slate-50 p-4 sm:p-6' aria-live='polite'>
        <p className='text-xs font-semibold uppercase tracking-wide text-blue-900'>Section {current.area}</p>
        <p className='mt-2 text-lg font-semibold text-slate-950' data-testid='flashcard-front'>{current.front}</p>
        {revealed ? <p className='mt-4 whitespace-pre-line text-slate-900' data-testid='flashcard-back'>{current.back}</p> : null}
      </div>
      <div className='flex flex-wrap items-center gap-2'>
        {!revealed
          ? <button type='button' className={button} onClick={() => update({ revealed: true })}>Reveal answer</button>
          : <>{!reviewing && <button type='button' className={quiet} onClick={markReview}>Review again</button>}
              <button type='button' className={button} onClick={() => go(nextIndex)} disabled={index >= cards.length - 1}>Got it, next</button></>}
      </div>
      <div className='flex flex-wrap items-center gap-2'>
        <button type='button' className={quiet} onClick={() => go(Math.max(index - 1, 0))} disabled={index === 0}>Previous card</button>
        <button type='button' className={quiet} onClick={() => go(0)} disabled={index === 0}>Start over</button>
        {reviewing
          ? <button type='button' className={quiet} onClick={() => update({ reviewing: false, index: deck.length - 1, revealed: false })}>Back to full deck</button>
          : index === deck.length - 1 && reviewLater.length > 0 && <button type='button' className={button} onClick={() => update({ reviewing: true, index: 0, revealed: false })}>Review marked cards</button>}
        <button type='button' className={quiet} onClick={onExit}>Back to notes</button>
      </div>
      <p className='text-sm text-slate-700'>Marked to review in this tab: {reviewLater.length} of {deck.length}.</p>
    </section>
  );
}

export function MatchGame({ rounds, onExit, initialState, onStateChange, testId }: ToolProps<MatchProgress> & { rounds: readonly MatchRound[] }) {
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
  if (!round || pairs.length < 2) return <section className={card}><p role='alert'>Course unavailable: no playable matching round.</p></section>;
  const resetRound = (nextRound: number) => {
    update({ roundIndex: nextRound, picked: null, matched: [], misses: [] }); setMessage('Pick a question, then its answer.');
  };
  const chooseSection = (pairIndex: number) => {
    if (picked === null) { setMessage('Choose a question first.'); return; }
    if (picked === pairIndex) { update({ matched: [...matched, picked], picked: null }); setMessage('Matched.'); }
    else { if (!misses.includes(picked)) update({ misses: [...misses, picked] }); setMessage('Not that answer. Try again.'); }
  };
  return (
    <section className={card} aria-labelledby='match-heading' data-testid={testId}>
      <h2 id='match-heading' className='text-xl font-semibold'>Match each question to its answer</h2>
      <p className='text-sm text-slate-700'>Round {round.number} of {rounds.length}. Each question has exactly one answer. The questions and answers come from the study cards.</p>
      <p role='status' className='font-semibold text-slate-900'>{finished ? `Round complete. ${firstTry} of ${pairs.length} matched on the first try.` : message}</p>
      <div className='grid gap-4 md:grid-cols-2'>
        <div className='space-y-2'><h3 className='font-semibold'>Questions</h3>
          {layout.left.map(i => {
            const pair = pairs[i]!, done = matched.includes(i);
            return <button type='button' key={pair.id} disabled={done} aria-pressed={picked === i}
              onClick={() => { update({ picked: i }); setMessage('Now choose the matching answer.'); }}
              className={`block min-h-11 w-full rounded-md border p-3 text-left text-slate-950 ${done ? 'border-green-700 bg-green-50' : picked === i ? 'border-blue-900 bg-blue-50' : 'border-slate-400 bg-white hover:bg-slate-50'}`}>{pair.prompt}</button>;
          })}
        </div>
        <div className='space-y-2'><h3 className='font-semibold'>Answers</h3>
          {layout.right.map(i => {
            const pair = pairs[i]!, done = matched.includes(i);
            return <button type='button' key={pair.id} disabled={done || finished} onClick={() => chooseSection(i)}
              className={`block min-h-11 w-full rounded-md border p-3 text-left text-slate-950 ${done ? 'border-green-700 bg-green-50' : 'border-slate-400 bg-white hover:bg-slate-50'}`}>{pair.answer}</button>;
          })}
        </div>
      </div>
      <div className='flex flex-wrap items-center gap-2'>
        {finished && roundIndex < rounds.length - 1 && <button type='button' className={button} onClick={() => resetRound(roundIndex + 1)}>Next round</button>}
        {finished && <button type='button' className={quiet} onClick={() => resetRound(roundIndex)}>Play this round again</button>}
        {!finished && <button type='button' className={quiet} onClick={() => resetRound(roundIndex)}>Restart round</button>}
        <button type='button' className={quiet} onClick={onExit}>Back to notes</button>
      </div>
    </section>
  );
}

export function StudyNotes({ lessons, answered, total, intro, testId }: { lessons: readonly StudyLesson[]; answered: number; total: number; intro: string; testId?: string }) {
  return (
    <section className={card} aria-labelledby='notes-heading' data-testid={testId}>
      <h2 id='notes-heading' className='text-xl font-semibold'>Study notes</h2><p className='text-sm text-slate-700'>{intro}</p>
      <p>{answered} / {total} practice questions answered.</p>
      {lessons.map(lesson => <details key={lesson.area} className='rounded-md border border-slate-200 p-3'>
        <summary className='cursor-pointer font-semibold'>Section {lesson.area}: {lesson.title}</summary>
        <div className='space-y-3 pt-3'><h4 className='font-semibold'>Objectives</h4>
          <ul className='list-disc pl-5'>{lesson.objectives.map((line, i) => <li key={i}>{line}</li>)}</ul>
          {lesson.lesson.map((line, i) => <p key={i}>{line}</p>)}
          <p><strong>Worked example: </strong>{lesson.workedExample}</p><p><strong>Takeaway: </strong>{lesson.takeaway}</p>
        </div>
      </details>)}
    </section>
  );
}

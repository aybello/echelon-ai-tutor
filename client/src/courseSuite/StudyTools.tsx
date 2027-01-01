import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, BookOpen, Check, RotateCcw, X } from 'lucide-react';
import { z } from 'zod';
import './MatchGame.css';
import { StudyNotesBook } from './SectionNotes';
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
export type ToolProps<T> = { onExit: () => void; initialState?: T; onStateChange?: (state: T) => void; testId?: string; exitLabel?: string };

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

export function FlashcardDeck({ deck, onExit, initialState, onStateChange, testId, persistProgress }: ToolProps<FlashcardProgress> & { deck: readonly Flashcard[]; persistProgress?: boolean }) {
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
      <p className='text-sm text-slate-700'>Marked to review in this {persistProgress ? 'browser' : 'tab'}: {reviewLater.length} of {deck.length}.</p>
    </section>
  );
}

export function MatchGame({ rounds, onExit, initialState, onStateChange, testId, exitLabel = 'Back to notes' }: ToolProps<MatchProgress> & { rounds: readonly MatchRound[] }) {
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
  const [wrong, setWrong] = useState<number | null>(null);
  const round = rounds[roundIndex];
  const pairs = round?.pairs ?? [];
  const layout = useMemo(() => matchLayout(pairs.length, roundIndex + 1), [pairs.length, roundIndex]);
  const finished = matched.length === pairs.length && pairs.length > 0;

  // The selected question disappears on phones, and a matched answer becomes disabled.
  // Move keyboard focus to the next playable card only after a deliberate action.
  const game = useRef<HTMLElement>(null);
  const focusAfter = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (!focusAfter.current) return;
    const target = game.current?.querySelector<HTMLButtonElement>(focusAfter.current);
    target?.focus();
    // Keep the prompt visible with the first answer when a tall list changes to a single phone panel.
    const guide = game.current?.querySelector('.match-guide');
    if (picked !== null && target && guide && target.getBoundingClientRect().bottom - guide.getBoundingClientRect().top < window.innerHeight - 24) {
      guide.scrollIntoView({ block: 'nearest' });
    }
    focusAfter.current = null;
  }, [picked, matched, roundIndex]);

  if (!round || pairs.length < 2) return <section className={card}><p role='alert'>Course unavailable: no playable matching round.</p></section>;
  const resetRound = (nextRound: number) => {
    focusAfter.current = '[data-question]';
    setWrong(null);
    update({ roundIndex: nextRound, picked: null, matched: [], misses: [] });
  };
  const chooseQuestion = (index: number | null) => {
    focusAfter.current = index === null ? `[data-question="${picked}"]` : '[data-answer]:enabled';
    setWrong(null);
    update({ picked: index });
  };
  const chooseAnswer = (index: number) => {
    if (picked === null) return;
    if (index !== picked) {
      setWrong(index);
      if (!misses.includes(picked)) update({ misses: [...misses, picked] });
      return;
    }
    focusAfter.current = matched.length + 1 === pairs.length ? '.match-actions button' : '[data-question]:enabled';
    setWrong(null);
    update({ matched: [...matched, picked], picked: null });
  };
  const numberFor = (i: number) => layout.left.indexOf(i) + 1;
  return (
    <section ref={game} className='study-match' aria-labelledby='match-heading' data-testid={testId} data-picking={picked !== null}>
      <div className='match-meta'>
        <span>Round {round.number} of {rounds.length}.</span>
        <span>{matched.length} of {pairs.length} matched</span>
      </div>
      <progress value={matched.length} max={pairs.length} aria-label='Pairs matched this round' />
      <h2 id='match-heading'>Match each question to its answer</h2>
      <div className='match-guide' data-tone={wrong !== null ? 'retry' : matched.length && picked === null ? 'success' : 'guide'}>
        <div role='status' aria-atomic='true'>
          {finished ? `Round complete. ${firstTry} of ${pairs.length} matched on the first try.`
            : picked !== null ? <>
              <strong>{wrong !== null ? 'Not that answer. Try again.' : 'Choose the matching answer.'}</strong>
              <span>{pairs[picked]!.prompt}</span>
            </> : matched.length ? 'Matched. Choose another question.' : 'Choose a question, then find its answer among the study cards.'}
        </div>
        {picked !== null && <button type='button' onClick={() => chooseQuestion(null)}>Change question</button>}
      </div>
      {!finished && <div className='match-board'>
        <div className='match-questions'>
          <h3>Questions</h3>
          {layout.left.map(i => {
            const pair = pairs[i]!, done = matched.includes(i);
            return <button type='button' key={pair.id} data-question={i} disabled={done} aria-pressed={picked === i}
              data-state={done ? 'matched' : picked === i ? 'selected' : undefined} onClick={() => chooseQuestion(picked === i ? null : i)}>
              <span aria-hidden='true' data-label={numberFor(i)} />
              <span>{pair.prompt}</span>
              {done ? <Check aria-hidden='true' /> : picked === i && <ArrowRight aria-hidden='true' />}
            </button>;
          })}
        </div>
        <div className='match-answers'>
          <h3>Answers</h3>
          {layout.right.map((i, position) => {
            const pair = pairs[i]!, done = matched.includes(i);
            return <button type='button' key={pair.id} data-answer={position} disabled={done || picked === null}
              data-state={done ? 'matched' : wrong === i ? 'retry' : undefined} onClick={() => chooseAnswer(i)}>
              <span aria-hidden='true' data-label={done ? numberFor(i) : String.fromCharCode(65 + position)} />
              <span>{pair.answer}</span>
              {done ? <Check aria-hidden='true' /> : wrong === i && <X aria-hidden='true' />}
            </button>;
          })}
        </div>
      </div>}
      <div className='match-actions'>
        {finished && roundIndex < rounds.length - 1 && <button type='button' onClick={() => resetRound(roundIndex + 1)}>Next round <ArrowRight aria-hidden='true' /></button>}
        {finished && roundIndex > 0 && roundIndex === rounds.length - 1 && <button type='button' onClick={() => resetRound(0)}>Start from round 1</button>}
        <button type='button' onClick={() => resetRound(roundIndex)}><RotateCcw aria-hidden='true' />{finished ? 'Play this round again' : 'Restart round'}</button>
        <button type='button' onClick={onExit}><BookOpen aria-hidden='true' />{exitLabel}</button>
      </div>
      {finished && <div className='match-review'>
        <h3>Review your matches</h3>
        <dl>{layout.left.map(i => <div key={pairs[i]!.id}>
          <dt>{pairs[i]!.prompt}{misses.includes(i) && <small>Matched after a retry</small>}</dt>
          <dd>{pairs[i]!.answer}</dd>
        </div>)}</dl>
      </div>}
    </section>
  );
}

/** Study notes: a list of sections, each opening as revision notes. */
export function StudyNotes(props: Parameters<typeof StudyNotesBook>[0]) {
  return <StudyNotesBook {...props} />;
}

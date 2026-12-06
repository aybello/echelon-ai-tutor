import { useMemo, useState } from 'react';
import { z } from 'zod';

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

/** Deterministic deck: per section a takeaway card, one card per objective, and a worked-example card. */
export function buildFlashcards(lessons: readonly StudyLesson[]): Flashcard[] {
  return lessons.flatMap(lesson => {
    const label = `Section ${lesson.area}: ${lesson.title}`;
    const objectives = lesson.objectives.map((objective, i): Flashcard => ({
      id: `${lesson.area}-objective-${i + 1}`, area: lesson.area,
      front: `Which section covers this objective? ${objective}`, back: label,
    }));
    return [
      { id: `${lesson.area}-takeaway`, area: lesson.area, front: `${label}: what is the key takeaway?`, back: lesson.takeaway },
      ...objectives,
      { id: `${lesson.area}-example`, area: lesson.area,
        front: `${label} — worked example: ${lesson.workedExample.split('Step 1:', 1)[0]!.trim()} What would you calculate and check?`,
        back: lesson.workedExample },
    ];
  });
}

export type MatchPair = { objective: string; area: string; section: string };
export type MatchRound = { number: number; pairs: MatchPair[] };

/** Three rounds of eight pairs. Round n uses objective n from every section, so each objective appears once. */
export function buildMatchRounds(lessons: readonly StudyLesson[]): MatchRound[] {
  const rounds = Math.max(0, ...lessons.map(lesson => lesson.objectives.length));
  return Array.from({ length: rounds }, (_, index) => ({
    number: index + 1,
    pairs: lessons.flatMap(lesson => lesson.objectives[index] === undefined ? [] : [{
      objective: lesson.objectives[index], area: lesson.area, section: `Section ${lesson.area}: ${lesson.title}`,
    }]),
  }));
}

/** Fixed, reproducible order so the right-hand column is not in section order. */
function rotate<T>(items: readonly T[], by: number): T[] {
  if (items.length === 0) return [];
  const offset = by % items.length;
  return [...items.slice(offset), ...items.slice(0, offset)];
}

const cursor = z.number().int().nonnegative();
const pairIndices = z.array(cursor).max(8);
export const flashcardProgressSchema = z.object({
  index: cursor, revealed: z.boolean(), reviewing: z.boolean(),
  reviewLater: z.array(z.string().regex(/^[A-H]-(?:takeaway|example|objective-[1-3])$/)).max(40),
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
      <h2 id="flashcard-heading" className="text-xl font-semibold">Flashcards</h2>
      <p className="text-sm text-slate-700">{reviewing ? 'Review card' : 'Card'} {index + 1} of {cards.length}. Recall the answer before you reveal it. These cards come from the section lessons, not from exam questions.</p>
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
        <button type="button" className={quiet} onClick={onExit}>Back to lessons</button>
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
  const [message, setMessage] = useState(picked !== null ? 'Now choose the matching section.' : matched.length ? 'Matched.' : 'Pick an objective, then the section it belongs to.');
  const round = rounds[roundIndex];
  const pairs = round?.pairs ?? [];
  const sections = useMemo(() => rotate(pairs.map((_, i) => i), roundIndex + 1), [pairs, roundIndex]);
  const finished = matched.length === pairs.length && pairs.length > 0;
  if (!round) return <section className={card}><p>No match game is available yet.</p></section>;

  const resetRound = (nextRound: number) => {
    update({ roundIndex: nextRound, picked: null, matched: [], misses: [] });
    setMessage('Pick an objective, then the section it belongs to.');
  };
  const chooseSection = (pairIndex: number) => {
    if (picked === null) { setMessage('Choose an objective first.'); return; }
    if (picked === pairIndex) {
      update({ matched: [...matched, picked], picked: null });
      setMessage('Matched.');
    } else {
      if (!misses.includes(picked)) update({ misses: [...misses, picked] });
      setMessage('Not that section. Try again.');
    }
  };

  return (
    <section className={card} aria-labelledby="match-heading" data-testid="machinist-match-game">
      <h2 id="match-heading" className="text-xl font-semibold">Match the objective to its section</h2>
      <p className="text-sm text-slate-700">Round {round.number} of {rounds.length}. Each objective matches exactly one section.</p>
      <p role="status" className="font-semibold text-slate-900">{finished ? `Round complete. ${firstTry} of ${pairs.length} matched on the first try.` : message}</p>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <h3 className="font-semibold">Objectives</h3>
          {pairs.map((pair, i) => {
            const done = matched.includes(i);
            return <button type="button" key={pair.area} disabled={done} aria-pressed={picked === i}
              onClick={() => { update({ picked: i }); setMessage('Now choose the matching section.'); }}
              className={`block min-h-11 w-full rounded-md border p-3 text-left text-slate-950 ${done ? 'border-green-700 bg-green-50' : picked === i ? 'border-blue-900 bg-blue-50' : 'border-slate-400 bg-white hover:bg-slate-50'}`}>
              {pair.objective}
            </button>;
          })}
        </div>
        <div className="space-y-2">
          <h3 className="font-semibold">Sections</h3>
          {sections.map(pairIndex => {
            const pair = pairs[pairIndex]!;
            const done = matched.includes(pairIndex);
            return <button type="button" key={pair.area} disabled={done || finished} onClick={() => chooseSection(pairIndex)}
              className={`block min-h-11 w-full rounded-md border p-3 text-left text-slate-950 ${done ? 'border-green-700 bg-green-50' : 'border-slate-400 bg-white hover:bg-slate-50'}`}>
              {pair.section}
            </button>;
          })}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {finished && roundIndex < rounds.length - 1 && <button type="button" className={button} onClick={() => resetRound(roundIndex + 1)}>Next round</button>}
        {finished && <button type="button" className={quiet} onClick={() => resetRound(roundIndex)}>Play this round again</button>}
        {!finished && <button type="button" className={quiet} onClick={() => resetRound(roundIndex)}>Restart round</button>}
        <button type="button" className={quiet} onClick={onExit}>Back to lessons</button>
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

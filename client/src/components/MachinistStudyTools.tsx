import { useMemo, useState } from 'react';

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
      { id: `${lesson.area}-example`, area: lesson.area, front: `${label}: work through the worked example.`, back: lesson.workedExample },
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

export function FlashcardDeck({ lessons, onExit }: { lessons: readonly StudyLesson[]; onExit: () => void }) {
  const deck = useMemo(() => buildFlashcards(lessons), [lessons]);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [reviewLater, setReviewLater] = useState<string[]>([]);
  const current = deck[index];
  const go = (next: number) => { setIndex(next); setRevealed(false); };
  if (!current) return <section className={card}><p>No flashcards are available yet.</p></section>;
  const markReview = (id: string) => setReviewLater(previous => previous.includes(id) ? previous : [...previous, id]);
  return (
    <section className={card} aria-labelledby="flashcard-heading" data-testid="machinist-flashcards">
      <h2 id="flashcard-heading" className="text-xl font-semibold">Flashcards</h2>
      <p className="text-sm text-slate-700">Card {index + 1} of {deck.length}. Recall the answer before you reveal it. These cards come from the section lessons, not from exam questions.</p>
      <div className="rounded-lg border-2 border-blue-900 bg-slate-50 p-4 sm:p-6" aria-live="polite">
        <p className="text-xs font-semibold uppercase tracking-wide text-blue-900">Section {current.area}</p>
        <p className="mt-2 text-lg font-semibold text-slate-950" data-testid="flashcard-front">{current.front}</p>
        {revealed ? <p className="mt-4 whitespace-pre-line text-slate-900" data-testid="flashcard-back">{current.back}</p> : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {!revealed
          ? <button type="button" className={button} onClick={() => setRevealed(true)}>Reveal answer</button>
          : <>
              <button type="button" className={quiet} onClick={() => { markReview(current.id); go(Math.min(index + 1, deck.length - 1)); }}>Review again</button>
              <button type="button" className={button} onClick={() => go(Math.min(index + 1, deck.length - 1))} disabled={index >= deck.length - 1}>Got it, next</button>
            </>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={quiet} onClick={() => go(Math.max(index - 1, 0))} disabled={index === 0}>Previous card</button>
        <button type="button" className={quiet} onClick={() => go(0)} disabled={index === 0}>Start over</button>
        <button type="button" className={quiet} onClick={onExit}>Back to lessons</button>
      </div>
      <p className="text-sm text-slate-700">Marked to review in this tab: {reviewLater.length} of {deck.length}.</p>
    </section>
  );
}

export function MatchGame({ lessons, onExit }: { lessons: readonly StudyLesson[]; onExit: () => void }) {
  const rounds = useMemo(() => buildMatchRounds(lessons), [lessons]);
  const [roundIndex, setRoundIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [matched, setMatched] = useState<number[]>([]);
  const [firstTry, setFirstTry] = useState<number>(0);
  const [misses, setMisses] = useState<Record<number, true>>({});
  const [message, setMessage] = useState('Pick an objective, then the section it belongs to.');
  const round = rounds[roundIndex];
  const pairs = round?.pairs ?? [];
  const sections = useMemo(() => rotate(pairs.map((_, i) => i), roundIndex + 1), [pairs, roundIndex]);
  const finished = matched.length === pairs.length && pairs.length > 0;
  if (!round) return <section className={card}><p>No match game is available yet.</p></section>;

  const resetRound = (nextRound: number) => { setRoundIndex(nextRound); setPicked(null); setMatched([]); setMisses({}); setFirstTry(0); setMessage('Pick an objective, then the section it belongs to.'); };
  const chooseSection = (pairIndex: number) => {
    if (picked === null) { setMessage('Choose an objective first.'); return; }
    if (picked === pairIndex) {
      setMatched(previous => [...previous, picked]);
      if (!misses[picked]) setFirstTry(count => count + 1);
      setMessage('Matched.');
      setPicked(null);
    } else {
      setMisses(previous => ({ ...previous, [picked]: true }));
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
              onClick={() => { setPicked(i); setMessage('Now choose the matching section.'); }}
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

import type { GamePlayEvent } from "@shared/gameAnalytics";
import type { AssessmentActivityEvent } from "@shared/assessmentActivity";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { CAUSE_EFFECT_DIRECTION_LABELS, causeEffectDirections, scoreCauseEffect, type CauseEffectDirection, type CauseEffectEffect } from "@shared/interactiveCauseEffect";
import "./InteractiveDrill.css";

/** Each item needs a stable, unique id across the examples array. */
export type DrillMode =
  | "rapid-swipe"
  | "speed-match"
  | "odd-one-out"
  | "cause-effect"
  | "tap-the-flaw"
  | "before-after";

interface DrillBase {
  id: string;
  prompt: string;
  /** Optional context or directions shown below the prompt. */
  instruction?: string;
}

export interface RapidSwipeExample extends DrillBase {
  mode: "rapid-swipe";
  /** Bank drills present an unchanged source question and a candidate to evaluate. */
  source?: { question: string; options: readonly string[]; candidate: number; decision: string };
  /** True means Yes / swipe right; false means No / swipe left. */
  correctAnswer: boolean;
  explanation: string;
}

export interface DrillMatchPair {
  /** Unique within this matching activity. */
  id: string;
  left: string;
  right: string;
}

export interface SpeedMatchExample extends DrillBase {
  mode: "speed-match";
  /** Each pair associates its left and right labels; supply at least two pairs. */
  pairs: readonly DrillMatchPair[];
  explanation?: string;
}

export interface DrillOption {
  /** Unique within this question. */
  id: string;
  label: string;
}

export interface ChoiceDrillExample extends DrillBase {
  mode: "odd-one-out" | "cause-effect" | "tap-the-flaw";
  /** Supply at least two choices, including the correctOptionId. */
  options: readonly DrillOption[];
  correctOptionId: string;
  explanation: string;
}

/** A stated change, then the direction of each explicitly named parameter. */
export interface CauseEffectExample extends DrillBase {
  mode: "cause-effect";
  /** Operating assumptions, including what is held constant. */
  assumptions?: string;
  /** One to four parameters; every one must be answered to score the activity. */
  effects: readonly CauseEffectEffect[];
}

interface BeforeAfterBase extends DrillBase {
  mode: "before-after";
  explanation: string;
}

/** Legacy direction question, or a question asking which of two supplied labels fits.
 * Frame the prompt and instruction without either option label or any answer hint.
 * Correct answers match one option after whitespace normalization and case-folding.
 */
export type BeforeAfterExample = BeforeAfterBase & (
  | { options?: never; correctAnswer: "before" | "after" }
  | { options: readonly string[]; correctAnswer: string }
);

export type DrillExample =
  | RapidSwipeExample
  | SpeedMatchExample
  | ChoiceDrillExample
  | CauseEffectExample
  | BeforeAfterExample;

export interface InteractiveDrillProps {
  /** Parent-provided content only. Examples are grouped by mode in their original order. */
  examples: readonly DrillExample[];
  className?: string;
  /** Optional controlled mode; never substitutes another mode's examples. */
  selectedMode?: DrillMode;
  onModeChange?: (mode: DrillMode) => void;
  /** Navigation can advertise modes independent of a single-mode working set. */
  availableModes?: readonly DrillMode[];
  hideModeNavigation?: boolean;
  /** null disables timed swipe rounds; omitted retains the introductory 30s round. */
  timerSeconds?: 30 | 60 | 90 | null;
  /** Ask the course parent for a fresh server-selected round after the last activity. */
  onNewRound?: () => void;
  /** Renew a terminal delivery without changing preview navigation labels. */
  onRenewDelivery?: () => void;
  /** Called once per finished activity so a parent can save it. Not called for skipped activities. */
  onResult?: (result: DrillResult) => void;
  /** Course-game engagement only; independent of signed-in saved progress. */
  onPlay?: (event: GamePlayEvent) => void;
  /** Supplemental observed actions; omitted for the unassigned introductory demo. */
  onActivity?: (event: DrillActivity) => void;
  /** Replaces the "Practice · not saved" pill text, for example when results are being saved. */
  saveNote?: string;
}

export type DrillActivity = Pick<AssessmentActivityEvent, "action"> & Partial<Pick<AssessmentActivityEvent, "itemId" | "stepId" | "chosenAnswer" | "observedCorrect">>;

/** One finished activity. For speed match, correct means every pair was matched without a wrong pick. */
export interface DrillResult { exampleId: string; mode: DrillMode; correct: boolean }

export const DRILL_MODES: readonly { id: DrillMode; label: string; description: string }[] = [
  { id: "rapid-swipe", label: "Rapid Swipe", description: "Make a quick call" },
  { id: "speed-match", label: "Speed-Match", description: "Connect the right pairs" },
  { id: "odd-one-out", label: "Odd-One-Out", description: "Spot what does not belong" },
  { id: "cause-effect", label: "Cause Effect", description: "Predict how a parameter responds" },
  { id: "tap-the-flaw", label: "Tap-the-Flaw", description: "Find the incorrect statement" },
  { id: "before-after", label: "Before/After", description: "Put things in order" },
];

type Feedback = { correct: boolean; text: string };
type Selection = { side: "left" | "right"; pairId: string };
const DIRECTION_SYMBOLS: Record<CauseEffectDirection, string> = { increase: "↑", decrease: "↓", unchanged: "＝", depends: "?" };

const normalizeLabel = (value: string) => value.trim().replace(/\s+/g, " ").toLowerCase();
const normalizedLabel = (value: string) => value.normalize("NFKC").trim().replace(/\s+/gu, " ").toLowerCase();
// Deterministic presentation only, not a secret or a source of grading information.
// Seed from the activity's stable identity, never from the answer or option IDs.
function shuffleChoices<T>(choices: readonly T[], mode: DrillMode, activityId: string): T[] {
  let state = 2166136261;
  for (const char of JSON.stringify([mode, activityId])) {
    state = Math.imul(state ^ char.codePointAt(0)!, 16777619);
  }
  const shuffled = [...choices];
  for (let i = shuffled.length - 1; i > 0; i--) {
    // Mulberry32 produces a stable sequence for a given activity identity.
    state = (state + 0x6D2B79F5) | 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    const j = Math.floor(((value ^ (value >>> 14)) >>> 0) / 4294967296 * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}
// Match the server's visible-label check: short labels need Unicode word boundaries;
// longer labels use conservative substring matching.
const containsVisibleLabel = (visible: string, label: string) => {
  if (Array.from(label).length > 3) return visible.includes(label);
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[^\\p{L}\\p{M}\\p{N}_])${escaped}(?=$|[^\\p{L}\\p{M}\\p{N}_])`, "u").test(visible);
};

function isValidExample(example: DrillExample): boolean {
  if (example.mode === "speed-match") {
    return example.pairs.length >= 2 && new Set(example.pairs.map(pair => pair.id)).size === example.pairs.length &&
      example.pairs.every(pair => pair.left.trim() && pair.right.trim()) &&
      new Set(example.pairs.map(pair => normalizedLabel(pair.left))).size === example.pairs.length &&
      new Set(example.pairs.map(pair => normalizedLabel(pair.right))).size === example.pairs.length;
  }
  if (example.mode === "rapid-swipe") return true;
  if (example.mode === "before-after") {
    if (example.options === undefined) return example.correctAnswer === "before" || example.correctAnswer === "after";
    if (!Array.isArray(example.options) || example.options.length !== 2 ||
        typeof example.correctAnswer !== "string" ||
        !example.options.every(option => typeof option === "string" && option.trim().length > 0)) return false;
    const labels = example.options.map(normalizeLabel);
    const visiblePrompt = normalizeLabel(`${example.prompt} ${example.instruction ?? ""}`);
    const visibleConservative = normalizedLabel(`${example.prompt} ${example.instruction ?? ""}`);
    return labels[0] !== labels[1] && labels.filter(label => label === normalizeLabel(example.correctAnswer)).length === 1 &&
      example.options.every(label => !containsVisibleLabel(visiblePrompt, normalizeLabel(label)) &&
        !containsVisibleLabel(visibleConservative, normalizedLabel(label)));
  }
  if ("effects" in example) {
    return example.effects.length >= 1 && example.effects.length <= 4 &&
      new Set(example.effects.map(effect => effect.id)).size === example.effects.length &&
      new Set(example.effects.map(effect => normalizedLabel(effect.parameter))).size === example.effects.length &&
      example.effects.every(effect => effect.parameter.trim() && effect.explanation.trim() && causeEffectDirections.includes(effect.direction));
  }
  return example.options.length >= 2 &&
    new Set(example.options.map(option => option.id)).size === example.options.length &&
    example.options.some(option => option.id === example.correctOptionId);
}

interface ActivityProps {
  example: DrillExample;
  index: number;
  count: number;
  onPrevious: () => void;
  onNext: (focus?: boolean) => void;
  onRestart: () => void;
  onNewRound?: () => void;
  onStartRound: () => void;
  onResult?: (result: DrillResult) => void;
  onActivity?: (event: DrillActivity) => void;
  onFinished?: () => void;
  saveNote?: string;
  timerSeconds: 30 | 60 | 90 | null;
  focusHeadingIfRequested: (heading: HTMLHeadingElement | null) => void;
}

function SwipeOptions({ source }: { source: NonNullable<RapidSwipeExample["source"]> }) {
  return <>
    <ol className="interactive-drill__source-options" aria-label="Question choices">
      {source.options.map((option, index) =>
        <li key={index} data-candidate={source.candidate === index || undefined}>
          <span>{String.fromCharCode(65 + index)}</span>{option}
        </li>
      )}
    </ol>
    <p className="interactive-drill__decision">{source.decision}</p>
  </>;
}

function Activity({ example, index, count, onPrevious, onNext, onRestart, onNewRound, onStartRound, onResult, onActivity, onFinished, saveNote, timerSeconds, focusHeadingIfRequested }: ActivityProps) {
  const titleId = useId();
  const instructionId = useId();
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [answered, setAnswered] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<"correct" | "incorrect" | null>(null);
  const answeredRef = useRef(false);
  const wrongPairs = useRef(0);
  const [selected, setSelected] = useState<Selection | null>(null);
  const [matched, setMatched] = useState<string[]>([]);
  const [directions, setDirections] = useState<Record<string, CauseEffectDirection>>({});
  const [effectResults, setEffectResults] = useState<Record<string, boolean> | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const focusFeedback = useRef(false);
  const swipeStart = useRef<{ id: number; x: number; y: number; element: HTMLDivElement } | null>(null);
  const valid = isValidExample(example);
  const source = example.mode === "rapid-swipe" ? example.source : undefined;
  const nextRef = useRef(onNext);
  nextRef.current = onNext;
  const navigatedRef = useRef(false);
  const [autoPaused, setAutoPaused] = useState(false);
  const advance = (automatic = false) => {
    if (navigatedRef.current) return;
    navigatedRef.current = true;
    nextRef.current(!automatic);
  };
  useEffect(() => {
    if (example.mode !== "rapid-swipe" || !answered || outcome !== "correct" || index + 1 >= count || autoPaused || typeof document === "undefined") return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      globalThis.clearTimeout(timer);
      if (!document.hidden) timer = globalThis.setTimeout(() => advance(true), 900);
    };
    schedule();
    document.addEventListener("visibilitychange", schedule);
    return () => { globalThis.clearTimeout(timer); document.removeEventListener("visibilitychange", schedule); };
  }, [answered, outcome, autoPaused, example.mode, index, count]);


  useEffect(() => {
    let mounted = true;
    // Parent's capability hook initializes after child effects. StrictMode's
    // discarded mount must not manufacture another presentation.
    queueMicrotask(() => { if (mounted && valid) onActivity?.({ action: "item_presented", itemId: example.id }); });
    return () => { mounted = false; };
  }, []);
  useEffect(() => {
    // Automatic worked feedback is shown, not evidence it was read. Pair-match
    // nudges are not explanations; only the actual final explanation qualifies.
    if (answered && feedback && (example.mode !== "speed-match" || example.explanation)) {
      onActivity?.({ action: "explanation_opened", itemId: example.id });
    }
    if (answered) onFinished?.();
  }, [answered]);

  useLayoutEffect(() => {
    focusHeadingIfRequested(headingRef.current);
  }, []);

  useLayoutEffect(() => {
    if (feedback && focusFeedback.current) {
      focusFeedback.current = false;
      feedbackRef.current?.focus();
    }
  }, [feedback]);

  const clearSwipe = () => {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (start) {
      start.element.style.removeProperty("--drag");
      start.element.style.removeProperty("--pull");
      try {
        if (start.element.hasPointerCapture(start.id)) start.element.releasePointerCapture(start.id);
      } catch {
        // Synthetic events and already-ended pointers may not have capture.
      }
    }
  };

  const answer = (correct: boolean, correctLabel: string, explanation: string, pickedKey?: string, answerAlias = pickedKey) => {
    if (answeredRef.current) return;
    answeredRef.current = true;
    focusFeedback.current = true;
    clearSwipe();
    setPicked(pickedKey ?? null);
    setOutcome(correct ? "correct" : "incorrect");
    if (answerAlias !== undefined) onActivity?.({ action: "answer_submitted", itemId: example.id, chosenAnswer: answerAlias, observedCorrect: correct });
    onResult?.({ exampleId: example.id, mode: example.mode, correct });
    setFeedback({
      correct,
      text: correct ? explanation : `The correct answer is ${correctLabel}. ${explanation}`,
    });
    setAnswered(true);
  };

  // Every listed parameter must be answered; the activity is correct only when all match.
  const checkEffects = () => {
    if (!("effects" in example) || answeredRef.current || example.effects.some(effect => !directions[effect.id])) return;
    const score = scoreCauseEffect(example.effects, directions);
    answeredRef.current = true;
    focusFeedback.current = true;
    example.effects.forEach((effect, effectIndex) => onActivity?.({ action: "step_answer", itemId: example.id, stepId: `effect:${effectIndex}`, chosenAnswer: directions[effect.id], observedCorrect: directions[effect.id] === effect.direction }));
    setOutcome(score.correct ? "correct" : "incorrect");
    onResult?.({ exampleId: example.id, mode: example.mode, correct: score.correct });
    setEffectResults(Object.fromEntries(score.results.map(result => [result.id, result.correct])));
    setFeedback({
      correct: score.correct,
      text: example.effects.map(effect => `${effect.parameter}: ${CAUSE_EFFECT_DIRECTION_LABELS[effect.direction]}. ${effect.explanation}`).join("\n"),
    });
    setAnswered(true);
  };

  const handleSwipeStart = (event: PointerEvent<HTMLDivElement>) => {
    if ((event.pointerType !== "touch" && event.pointerType !== "pen") || !event.isPrimary || event.button !== 0 || answered || swipeStart.current) return;
    const element = event.currentTarget;
    swipeStart.current = { id: event.pointerId, x: event.clientX, y: event.clientY, element };
    try {
      element.setPointerCapture(event.pointerId);
    } catch {
      // Untrusted synthetic pointer events have no active pointer to capture.
    }
  };

  const handleSwipeEnd = (event: PointerEvent<HTMLDivElement>) => {
    const start = swipeStart.current;
    if (!start || start.id !== event.pointerId) return;
    clearSwipe();
    if (answered || example.mode !== "rapid-swipe") return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) >= 55 && Math.abs(dx) > Math.abs(dy)) {
      const choice = dx > 0;
      answer(choice === example.correctAnswer, example.correctAnswer ? "Yes" : "No", example.explanation, choice ? "yes" : "no");
    }
  };

  // Live drag: the token follows the finger and the zone tints toward Yes or No. Grading still happens only on release.
  const handleSwipeMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = swipeStart.current;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    // Vertical gestures belong to native page scrolling, not an answer preview.
    if (Math.abs(dx) <= Math.abs(dy)) {
      start.element.style.removeProperty("--drag");
      start.element.style.removeProperty("--pull");
      return;
    }
    start.element.style.setProperty("--drag", `${Math.max(-120, Math.min(120, dx))}px`);
    start.element.style.setProperty("--pull", String(Math.max(-1, Math.min(1, dx / 90))));
  };

  const handleSwipeCancel = (event: PointerEvent<HTMLDivElement>) => {
    if (swipeStart.current?.id === event.pointerId) clearSwipe();
  };

  const selectPair = (side: "left" | "right", pairId: string) => {
    if (example.mode !== "speed-match" || answered || matched.includes(pairId)) return;
    if (!selected || selected.side === side) {
      setSelected(selected?.side === side && selected.pairId === pairId ? null : { side, pairId });
      setFeedback(null);
      return;
    }
    setSelected(null);
    const leftId = side === "left" ? pairId : selected.pairId;
    const rightId = side === "right" ? pairId : selected.pairId;
    onActivity?.({ action: "step_answer", itemId: example.id, stepId: `pair:${example.pairs.findIndex(pair => pair.id === leftId)}`, chosenAnswer: String(example.pairs.findIndex(pair => pair.id === rightId)), observedCorrect: leftId === rightId });
    if (selected.pairId !== pairId) {
      wrongPairs.current += 1;
      setFeedback({ correct: false, text: "Those do not match. Try another pair." });
      return;
    }
    focusFeedback.current = true;
    const nextMatched = [...matched, pairId];
    setMatched(nextMatched);
    if (nextMatched.length === example.pairs.length) {
      setAnswered(true);
      onResult?.({ exampleId: example.id, mode: example.mode, correct: wrongPairs.current === 0 });
      setFeedback({ correct: true, text: example.explanation || "You matched all the pairs." });
    } else {
      setFeedback({ correct: true, text: "Pair matched. Keep going." });
    }
  };

  /** Marks the right answer once answered, and the learner's wrong pick, so colour and a mark can show both. */
  const choiceState = (key: string, correctKey: string): "correct" | "wrong" | undefined =>
    !answered ? undefined : key === correctKey ? "correct" : key === picked ? "wrong" : undefined;

  // Independently permute each board: a fixed one-row rotation gives every
  // answer away once the learner notices the pattern. Pair IDs still grade it.
  const rightPairs = example.mode === "speed-match" && example.pairs.length > 1
    ? shuffleChoices(example.pairs, example.mode, `${example.id}:right`)
    : [];

  return (
    <section className="interactive-drill__activity" data-mode={example.mode} data-outcome={outcome ?? undefined} aria-labelledby={titleId}>
      <div className="interactive-drill__meta">
        <span>Activity {index + 1} of {count}</span>
        <span className="interactive-drill__pill">{saveNote ?? "Practice · not saved"}</span>
      </div>
      <div className="interactive-drill__track" aria-hidden="true">
        <span style={{ width: `${((index + 1) / count) * 100}%` }} />
      </div>
      <div className="interactive-drill__content">
        <h2 id={titleId} ref={headingRef} tabIndex={-1}>{!valid && example.mode === "before-after" && example.options !== undefined ? "Before/After activity unavailable" : source?.question ?? example.prompt}</h2>
        {source && <SwipeOptions source={source} />}
        <p id={instructionId} className="interactive-drill__instruction">
          {(!valid && example.mode === "before-after" && example.options !== undefined ? undefined : example.instruction) || (example.mode === "rapid-swipe"
            ? "Choose No or Yes, or swipe."
            : example.mode === "speed-match"
              ? "Choose one item from each column to make a pair."
              : "effects" in example
                ? "Choose how each listed parameter responds, then check your answer."
                : "Choose one answer.")}
        </p>
        {!valid ? (
          <p className="interactive-drill__invalid" role="status">This activity is unavailable because its content is incomplete or ambiguous.</p>
        ) : example.mode === "rapid-swipe" ? (
          <>
            <div className="interactive-drill__swipe" data-picked={picked ?? undefined} onPointerDown={handleSwipeStart} onPointerMove={handleSwipeMove} onPointerUp={handleSwipeEnd} onPointerCancel={handleSwipeCancel} onLostPointerCapture={handleSwipeCancel}>
              <span aria-hidden="true">← No</span>
              <span className="interactive-drill__swipe-token">Swipe to choose</span>
              <span aria-hidden="true">Yes →</span>
            </div>
            <div className="interactive-drill__options interactive-drill__options--two" aria-describedby={instructionId}>
              <button type="button" data-choice="no" data-state={choiceState("no", example.correctAnswer ? "yes" : "no")} disabled={answered} onClick={() => answer(!example.correctAnswer, example.correctAnswer ? "Yes" : "No", example.explanation, "no")}>No</button>
              <button type="button" data-choice="yes" data-state={choiceState("yes", example.correctAnswer ? "yes" : "no")} disabled={answered} onClick={() => answer(example.correctAnswer, example.correctAnswer ? "Yes" : "No", example.explanation, "yes")}>Yes</button>
            </div>
          </>
        ) : example.mode === "speed-match" ? (
          <div className="interactive-drill__matching" aria-describedby={instructionId}>
            <div className="interactive-drill__column" role="group" aria-label="First items">
              {example.pairs.map(pair => (
                <button key={pair.id} type="button" data-pair={matched.includes(pair.id) ? matched.indexOf(pair.id) % 6 : undefined} className={matched.includes(pair.id) ? "is-matched" : selected?.side === "left" && selected.pairId === pair.id ? "is-selected" : ""} disabled={matched.includes(pair.id)} aria-pressed={selected?.side === "left" && selected.pairId === pair.id} onClick={() => selectPair("left", pair.id)}>
                  {pair.left}{matched.includes(pair.id) && <span className="interactive-drill__matched-label"> · Matched</span>}
                </button>
              ))}
            </div>
            <div className="interactive-drill__column" role="group" aria-label="Second items">
              {rightPairs.map(pair => (
                <button key={pair.id} type="button" data-pair={matched.includes(pair.id) ? matched.indexOf(pair.id) % 6 : undefined} className={matched.includes(pair.id) ? "is-matched" : selected?.side === "right" && selected.pairId === pair.id ? "is-selected" : ""} disabled={matched.includes(pair.id)} aria-pressed={selected?.side === "right" && selected.pairId === pair.id} onClick={() => selectPair("right", pair.id)}>
                  {pair.right}{matched.includes(pair.id) && <span className="interactive-drill__matched-label"> · Matched</span>}
                </button>
              ))}
            </div>
          </div>
        ) : example.mode === "before-after" ? (
          <div className={`interactive-drill__options ${example.options ? "interactive-drill__options--ordering" : "interactive-drill__options--two"}`} role="group" aria-label="Answer choices" aria-describedby={instructionId}>
            {(example.options ? shuffleChoices(example.options, example.mode, example.id) : ["Before", "After"]).map(choice => (
              <button key={choice} type="button" data-state={choiceState(normalizeLabel(choice), normalizeLabel(example.correctAnswer))} disabled={answered} onClick={() => {
                const correct = normalizeLabel(choice) === normalizeLabel(example.correctAnswer);
                const correctLabel = (example.options ?? ["Before", "After"]).find(label => normalizeLabel(label) === normalizeLabel(example.correctAnswer)) ?? "";
                answer(correct, correctLabel, example.explanation, normalizeLabel(choice), example.options ? String(example.options.indexOf(choice)) : normalizeLabel(choice));
              }}>{choice}</button>
            ))}
          </div>
        ) : "effects" in example ? (
          <div className="interactive-drill__effects" aria-describedby={instructionId}>
            {example.assumptions && <p className="interactive-drill__assumptions"><strong>Assume:</strong> {example.assumptions}</p>}
            {example.effects.map(effect => (
              <div key={effect.id} className="interactive-drill__effect" role="group" aria-label={`${effect.parameter}: choose a direction`}>
                <p className="interactive-drill__effect-parameter">
                  {effect.parameter}
                  {effectResults && <span className={effectResults[effect.id] ? "is-correct" : "is-incorrect"}> · {effectResults[effect.id] ? "Correct" : "Not quite"}</span>}
                </p>
                <div className="interactive-drill__options interactive-drill__options--directions">
                  {causeEffectDirections.map(direction => (
                    <button key={direction} type="button" data-state={effectResults ? (direction === effect.direction ? "correct" : directions[effect.id] === direction ? "wrong" : undefined) : undefined} disabled={answered} aria-pressed={directions[effect.id] === direction} className={directions[effect.id] === direction ? "is-selected" : ""} onClick={() => {
                      if (answeredRef.current) return;
                      onActivity?.({ action: "selection_changed", itemId: example.id, stepId: `effect:${example.effects.findIndex(item => item.id === effect.id)}`, chosenAnswer: direction });
                      setDirections(previous => ({ ...previous, [effect.id]: direction }));
                    }}>
                      <span aria-hidden="true">{DIRECTION_SYMBOLS[direction]} </span>{CAUSE_EFFECT_DIRECTION_LABELS[direction]}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <button type="button" className="interactive-drill__primary interactive-drill__check" disabled={answered || example.effects.some(effect => !directions[effect.id])} onClick={checkEffects}>Check answer</button>
          </div>
        ) : (
          <div className="interactive-drill__options" aria-describedby={instructionId}>
            {shuffleChoices(example.options, example.mode, example.id).map(option => (
              <button key={option.id} type="button" data-state={choiceState(option.id, example.correctOptionId)} disabled={answered} onClick={() => answer(option.id === example.correctOptionId, example.options.find(item => item.id === example.correctOptionId)?.label ?? "", example.explanation, option.id, String(example.options.findIndex(item => item.id === option.id)))}>{option.label}</button>
            ))}
          </div>
        )}
        <div ref={feedbackRef} tabIndex={-1} className="interactive-drill__feedback-region" role="status" aria-live="polite" aria-atomic="true">
          {feedback && <div className={`interactive-drill__feedback ${feedback.correct ? "is-correct" : "is-incorrect"}`}><strong>{feedback.correct ? "Correct" : "Not quite"}</strong><span>{feedback.text}</span></div>}
        </div>
        {example.mode === "rapid-swipe" && answered && outcome === "correct" && index + 1 < count && <button type="button" className="interactive-drill__secondary" aria-pressed={autoPaused} onClick={() => setAutoPaused(value => !value)}>{autoPaused ? "Resume automatic next" : "Pause automatic next"}</button>}
        <div className="interactive-drill__controls">
          <button type="button" className="interactive-drill__secondary" disabled={index === 0} onClick={() => { navigatedRef.current = true; onPrevious(); }}>Previous</button>
          {index + 1 < count ? (
            <button type="button" className="interactive-drill__primary" title={!answered ? "Continue without answering this activity" : undefined} onClick={() => {
              if (!answeredRef.current && !answered) onActivity?.({ action: "item_skipped", itemId: example.id });
              advance();
            }}>Next activity →</button>
          ) : (
            <button type="button" className="interactive-drill__primary" onClick={onNewRound ?? onRestart}>{onNewRound ? "Next round →" : "Start again"}</button>
          )}
        </div>
        {/* An extra, so it comes after the statement, its two answers and Next. */}
        {valid && example.mode === "rapid-swipe" && timerSeconds !== null && <button type="button" className="interactive-drill__round-start interactive-drill__secondary" onClick={onStartRound}>Start {timerSeconds}-second round</button>}
      </div>
    </section>
  );
}

type RoundAnswer = { example: RapidSwipeExample; choice: boolean; correct: boolean };
/** Timed rounds never invent material: they cycle through the supplied statements. */
function RapidSwipeRound({ examples, onExit, timerSeconds, onResult, onComplete, onActivity, saveNote }: { examples: readonly RapidSwipeExample[]; onExit: () => void; timerSeconds: 30 | 60 | 90; onResult?: (result: DrillResult) => void; onComplete?: () => void; onActivity?: (event: DrillActivity) => void; saveNote?: string }) {
  type Phase = "answer" | "feedback" | "finished";
  const [phase, setPhase] = useState<Phase>("answer");
  const [remaining, setRemaining] = useState<number>(timerSeconds);
  const [answers, setAnswers] = useState<RoundAnswer[]>([]);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [lastAnswer, setLastAnswer] = useState<RoundAnswer | null>(null);
  // Mutable clock and phase guard are updated synchronously, before React renders.
  const clock = useRef<{ phase: Phase; left: number; started: number | null }>({
    phase: "answer", left: timerSeconds * 1000, started: document.hidden ? null : performance.now(),
  });
  const headingRef = useRef<HTMLHeadingElement>(null);
  const promptRef = useRef<HTMLHeadingElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const swipeStart = useRef<{ id: number; x: number; y: number; element: HTMLDivElement } | null>(null);
  const current = phase === "feedback" && lastAnswer ? lastAnswer.example : examples[answers.length % examples.length];
  const transitionPending = useRef(false);
  const focusNextPrompt = useRef(true);
  const currentItem = useRef(current.id);
  currentItem.current = current.id;

  useEffect(() => {
    let mounted = true;
    queueMicrotask(() => {
      if (!mounted) return;
      if (phase === "answer") onActivity?.({ action: "item_presented", itemId: current.id });
      else if (phase === "feedback" && lastAnswer) onActivity?.({ action: "explanation_opened", itemId: lastAnswer.example.id });
    });
    return () => { mounted = false; };
  }, [phase, answers.length]);

  const clearSwipe = () => {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (start) {
      start.element.style.removeProperty("--drag");
      start.element.style.removeProperty("--pull");
      try { if (start.element.hasPointerCapture(start.id)) start.element.releasePointerCapture(start.id); } catch { /* Pointer already ended. */ }
    }
  };
  // Settle the precise elapsed active time, not the rounded display value.
  const settleClock = () => {
    const state = clock.current;
    if (state.started !== null) {
      const now = performance.now();
      state.left = Math.max(0, state.left - Math.max(0, now - state.started));
      state.started = now;
    }
    setRemaining(Math.ceil(state.left / 1000));
    return state.left;
  };
  const finish = (timedOut = false) => {
    if (clock.current.phase === "finished") return;
    clock.current.phase = "finished";
    clock.current.started = null;
    clearSwipe();
    if (timedOut) onActivity?.({ action: "timed_out", itemId: currentItem.current });
    setPhase("finished");
    onComplete?.();
  };

  useLayoutEffect(() => { headingRef.current?.focus(); }, []);
  useLayoutEffect(() => {
    if (phase === "feedback") feedbackRef.current?.focus();
    else if (phase === "finished") headingRef.current?.focus();
  }, [phase]);
  useEffect(() => {
    const tick = () => {
      if (clock.current.phase === "answer" && settleClock() <= 0) finish(true);
    };
    const onVisibilityChange = () => {
      const state = clock.current;
      if (state.phase !== "answer") return;
      if (document.hidden) {
        if (settleClock() <= 0) { finish(true); return; }
        state.started = null;
        clearSwipe();
      } else if (state.started === null) {
        state.started = performance.now();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    const timer = window.setInterval(tick, 200);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      clearSwipe();
    };
  }, []);

  const choose = (choice: boolean) => {
    const state = clock.current;
    if (transitionPending.current || state.phase !== "answer" || document.hidden || state.started === null) return;
    if (settleClock() <= 0) { finish(true); return; }
    state.phase = "feedback";
    state.started = null;
    clearSwipe();
    const correct = choice === current.correctAnswer;
    onActivity?.({ action: "answer_submitted", itemId: current.id, chosenAnswer: choice ? "yes" : "no", observedCorrect: correct });
    onResult?.({ exampleId: current.id, mode: "rapid-swipe", correct });
    const result = { example: current, choice, correct };
    const nextStreak = correct ? streak + 1 : 0;
    setAnswers(previous => [...previous, result]);
    setStreak(nextStreak);
    setBestStreak(previous => Math.max(previous, nextStreak));
    setLastAnswer(result);
    setPhase("feedback");
  };
  const next = (automatic = false) => {
    const state = clock.current;
    if (state.phase !== "feedback" || transitionPending.current) return;
    transitionPending.current = true;
    focusNextPrompt.current = !automatic;
    setLastAnswer(null);
    setPhase("answer");
  };
  const [autoPaused, setAutoPaused] = useState(false);
  const nextRef = useRef(next);
  nextRef.current = next;
  useEffect(() => {
    if (phase !== "feedback" || autoPaused) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      globalThis.clearTimeout(timer);
      if (!document.hidden) timer = globalThis.setTimeout(() => nextRef.current(true), 900);
    };
    schedule();
    document.addEventListener("visibilitychange", schedule);
    return () => { globalThis.clearTimeout(timer); document.removeEventListener("visibilitychange", schedule); };
  }, [phase, answers.length, autoPaused]);
  useLayoutEffect(() => {
    // Re-enable input only after the new prompt and handlers have committed.
    if (phase === "answer" && transitionPending.current && clock.current.phase !== "finished") {
      transitionPending.current = false;
      clock.current.phase = "answer";
      clock.current.started = document.hidden ? null : performance.now();
      if (focusNextPrompt.current) promptRef.current?.focus();
    }
  }, [phase, answers.length]);
  const onSwipeStart = (event: PointerEvent<HTMLDivElement>) => {
    if (clock.current.phase !== "answer" || document.hidden || swipeStart.current || !event.isPrimary || event.button !== 0 || (event.pointerType !== "touch" && event.pointerType !== "pen")) return;
    const element = event.currentTarget;
    swipeStart.current = { id: event.pointerId, x: event.clientX, y: event.clientY, element };
    try { element.setPointerCapture(event.pointerId); } catch { /* Synthetic event. */ }
  };
  const onSwipeEnd = (event: PointerEvent<HTMLDivElement>) => {
    const start = swipeStart.current;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    clearSwipe();
    if (Math.abs(dx) >= 55 && Math.abs(dx) > Math.abs(dy)) choose(dx > 0);
  };
  const onSwipeCancel = (event: PointerEvent<HTMLDivElement>) => { if (swipeStart.current?.id === event.pointerId) clearSwipe(); };
  const onSwipeMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = swipeStart.current;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    start.element.style.setProperty("--drag", `${Math.max(-120, Math.min(120, dx))}px`);
    start.element.style.setProperty("--pull", String(Math.max(-1, Math.min(1, dx / 90))));
  };
  /** Marks the right answer and a wrong pick once feedback shows. Decorative styling only. */
  const roundState = (key: "yes" | "no"): "correct" | "wrong" | undefined => {
    if (phase !== "feedback" || !lastAnswer) return undefined;
    if ((key === "yes") === lastAnswer.example.correctAnswer) return "correct";
    return (key === "yes") === lastAnswer.choice ? "wrong" : undefined;
  };
  const correctCount = answers.filter(answer => answer.correct).length;
  return (
    <section className="interactive-drill__activity" data-mode="rapid-swipe" data-outcome={phase === "feedback" && lastAnswer ? (lastAnswer.correct ? "correct" : "incorrect") : undefined} aria-labelledby={titleId} onPointerDownCapture={event => {
      if (event.detail > 1) {
        event.preventDefault();
        if (clock.current.phase === "feedback") feedbackRef.current?.focus();
      }
    }} onKeyDown={event => {
      if (event.repeat && (event.key === "ArrowLeft" || event.key === "ArrowRight" || event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        return;
      }
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        if (clock.current.phase === "answer") choose(event.key === "ArrowRight");
      }
    }}>
      <div className="interactive-drill__meta"><span>Rapid Swipe round</span><span className="interactive-drill__pill">{saveNote ?? "Practice · not saved"}</span></div>
      {phase !== "finished" && <div className="interactive-drill__track interactive-drill__track--timer" aria-hidden="true" data-low={remaining <= 5 ? "true" : undefined}><span style={{ width: `${Math.max(0, Math.min(100, (remaining / timerSeconds) * 100))}%` }} /></div>}
      <div className="interactive-drill__content interactive-drill__round">
        <h2 id={titleId} ref={headingRef} tabIndex={-1}>{phase === "finished" ? "Round complete" : `${timerSeconds}-second round`}</h2>
        <p>Time: {remaining}s · Correct: {correctCount}/{answers.length} · Streak: {streak} · Best combo: {bestStreak}</p>
        {phase === "finished" ? <>
          <p role="status">Round complete. {correctCount} correct out of {answers.length} answered. Best combo: {bestStreak}.</p>
          <div className="interactive-drill__stats" aria-hidden="true">
            <div><strong>{answers.length ? Math.round((correctCount / answers.length) * 100) : 0}%</strong><span>accuracy</span></div>
            <div><strong>{correctCount}</strong><span>correct</span></div>
            <div><strong>{bestStreak}</strong><span>best combo</span></div>
          </div>
          {answers.length > 0 && <><h3>Answer review</h3><ol className="interactive-drill__review">{answers.map((answer, index) => <li key={index}>
            <strong>{answer.example.source?.question ?? answer.example.prompt}</strong>
            {answer.example.source ? <SwipeOptions source={answer.example.source} /> : <br />}
            {answer.correct ? "Correct" : "Not quite"} · Your answer: {answer.choice ? "Yes" : "No"} · Correct answer: {answer.example.correctAnswer ? "Yes" : "No"}. {answer.example.explanation}
          </li>)}</ol></>}
          <button type="button" className="interactive-drill__primary" onClick={onExit}>Back to practice</button>
        </> : <>
          <p className="interactive-drill__instruction">Swipe or use ← No / Yes →. Statements repeat.</p>
          <>
            <h3 ref={promptRef} tabIndex={-1}>{current.source?.question ?? current.prompt}</h3>
            {current.source && <SwipeOptions source={current.source} />}
            {current.instruction && <p>{current.instruction}</p>}
            <div className="interactive-drill__swipe" data-picked={phase === "feedback" && lastAnswer ? (lastAnswer.choice ? "yes" : "no") : undefined} onPointerDown={onSwipeStart} onPointerMove={onSwipeMove} onPointerUp={onSwipeEnd} onPointerCancel={onSwipeCancel} onLostPointerCapture={onSwipeCancel}>
              <span aria-hidden="true">← No</span><span className="interactive-drill__swipe-token">Swipe to choose</span><span aria-hidden="true">Yes →</span>
            </div>
            <div className="interactive-drill__options interactive-drill__options--two">
              <button type="button" data-choice="no" data-state={roundState("no")} disabled={phase !== "answer"} onClick={event => { if (event.detail <= 1) choose(false); }}>No</button><button type="button" data-choice="yes" data-state={roundState("yes")} disabled={phase !== "answer"} onClick={event => { if (event.detail <= 1) choose(true); }}>Yes</button>
            </div>
          </>
          <div ref={feedbackRef} tabIndex={-1} role="status" aria-live="polite" aria-atomic="true" className="interactive-drill__feedback-region">
            {lastAnswer && <div className={`interactive-drill__feedback ${lastAnswer.correct ? "is-correct" : "is-incorrect"}`}><strong>{lastAnswer.correct ? "Correct" : "Not quite"}</strong><span>Correct answer: {lastAnswer.example.correctAnswer ? "Yes" : "No"}. {lastAnswer.example.explanation}</span></div>}
          </div>
          {phase === "feedback" && <button type="button" className="interactive-drill__secondary" aria-pressed={autoPaused} onClick={() => setAutoPaused(value => !value)}>{autoPaused ? "Resume automatic next" : "Pause automatic next"}</button>}
          {phase === "feedback" && <button type="button" className="interactive-drill__primary interactive-drill__round-next" onClick={event => { if (event.detail <= 1) next(); }}>Next →</button>}
          <button type="button" className="interactive-drill__secondary interactive-drill__round-end" onClick={() => { if (clock.current.phase === "answer") settleClock(); finish(); }}>End round</button>
        </>}
      </div>
    </section>
  );
}

/** A local-only practice UI. Switching activities resets their temporary state. */
export function InteractiveDrill({ examples, className, selectedMode, onModeChange, availableModes: suppliedModes, hideModeNavigation = false, timerSeconds = 30, onNewRound, onRenewDelivery, onResult, onPlay, onActivity, saveNote }: InteractiveDrillProps) {
  const availableModes = DRILL_MODES.filter(mode => suppliedModes ? suppliedModes.includes(mode.id) : examples.some(example => example.mode === mode.id));
  const [requestedMode, setRequestedMode] = useState<DrillMode | null>(null);
  const [requestedIndex, setRequestedIndex] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [round, setRound] = useState(false);
  const [renewingDelivery, setRenewingDelivery] = useState(false);
  const headingFocusRequested = useRef(false);
  const play = useRef({ round: 0, timed: false, sequence: 0, answered: new Set<string>(), completed: false });
  const activityState = useRef({ started: false, completed: false, answered: new Set<string>(), steps: new Set<string>() });
  const activity = (event: DrillActivity) => {
    const state = activityState.current;
    if (state.completed) return;
    if (!state.started) { state.started = true; onActivity?.({ action: "started" }); }
    if (event.action === "answer_submitted" && event.itemId) {
      if (state.answered.has(event.itemId)) onActivity?.({ action: "retry", itemId: event.itemId });
      state.answered.add(event.itemId);
    } else if (event.action === "step_answer" && event.itemId && event.stepId) {
      const key = `${event.itemId}/${event.stepId}`;
      if (state.steps.has(key)) onActivity?.({ action: "retry", itemId: event.itemId, stepId: event.stepId });
      state.steps.add(key);
    }
    onActivity?.(event);
  };
  const finishActivity = () => {
    if (activityState.current.completed) return;
    activityState.current.completed = true;
    onActivity?.({ action: "completed" });
  };
  const leaveUntimedRound = () => {
    // All cards answered is not an exit: Previous still supports genuine retries
    // and explanation review. Seal this delivery only when leaving the round.
    if (modeExamples.every(item => play.current.answered.has(item.id))) finishActivity();
    const renew = onRenewDelivery ?? onNewRound;
    if (renew) {
      setRenewingDelivery(true);
      renew();
    } else {
      // The standalone introductory demo has no server activity capability.
      resetPlay(false);
      changeIndex(0);
    }
  };
  const exitTimedRound = () => {
    const renew = onRenewDelivery ?? onNewRound;
    if (renew) {
      // A completed capability is terminal. The course parent must deliver a
      // fresh server-selected round; never locally reopen the old capability.
      setRenewingDelivery(true);
      renew();
      return;
    }
    resetPlay(false);
    setRound(false);
    changeIndex(0);
  };
  const resetPlay = (timed: boolean) => {
    play.current = { round: play.current.round + 1, timed, sequence: 0, answered: new Set(), completed: false };
  };
  const completePlay = () => {
    const state = play.current;
    if (!state.sequence || state.completed) return;
    state.completed = true;
    onPlay?.({ round: state.round, timed: state.timed, event: { kind: "complete" } });
  };
  const result = (value: DrillResult) => {
    onResult?.(value);
    const state = play.current;
    // Browsing back/repeated callbacks are one answer per delivered item; timed
    // cycling deliberately counts each distinct presented attempt.
    if (!state.timed && state.answered.has(value.exampleId)) return;
    state.answered.add(value.exampleId);
    onPlay?.({ round: state.round, timed: state.timed, event: { kind: "answer", itemId: value.exampleId, sequence: state.sequence++ } });
    if (!state.timed && modeExamples.every(item => state.answered.has(item.id))) completePlay();
  };
  const activeMode = selectedMode !== undefined
    ? DRILL_MODES.find(mode => mode.id === selectedMode)
    : availableModes.find(mode => mode.id === requestedMode) ?? availableModes[0];
  const modeExamples = activeMode ? examples.filter(example => example.mode === activeMode.id) : [];
  const index = Math.min(requestedIndex, Math.max(0, modeExamples.length - 1));
  const example = modeExamples[index];

  const chooseMode = (mode: DrillMode) => {
    resetPlay(false);
    headingFocusRequested.current = true;
    setRound(false);
    setRequestedMode(mode);
    setRequestedIndex(0);
    setAttempt(value => value + 1);
    onModeChange?.(mode);
  };
  const changeIndex = (next: number, focus = true) => {
    headingFocusRequested.current = focus;
    setRequestedIndex(next);
    setAttempt(value => value + 1);
  };
  const focusHeadingIfRequested = (heading: HTMLHeadingElement | null) => {
    if (headingFocusRequested.current && heading) {
      headingFocusRequested.current = false;
      heading.focus();
    }
  };

  return (
    <div className={["interactive-drill", className].filter(Boolean).join(" ")}>
        <div className={`interactive-drill__layout${hideModeNavigation ? " interactive-drill__layout--activity-only" : ""}`}>
          {!hideModeNavigation && availableModes.length > 0 && <nav className="interactive-drill__nav" aria-label="Choose a practice mode">
            {availableModes.map(mode => (
              <button type="button" key={mode.id} data-mode={mode.id} className={mode.id === activeMode?.id ? "is-active" : ""} aria-current={mode.id === activeMode?.id ? "true" : undefined} onClick={() => chooseMode(mode.id)}>
                <span>{mode.label}</span><small>{mode.description}</small>
              </button>
            ))}
          </nav>}
          {renewingDelivery ? <p className="interactive-drill__empty" role="status">Loading your practice round…</p> : !example ? <p className="interactive-drill__empty" role="status">No practice activities are available yet.</p> : round && activeMode?.id === "rapid-swipe" && timerSeconds !== null ? (
            <RapidSwipeRound key={JSON.stringify([modeExamples, timerSeconds])} timerSeconds={timerSeconds} onResult={result} onActivity={activity} onComplete={() => { completePlay(); finishActivity(); }} saveNote={saveNote} examples={modeExamples.filter((item): item is RapidSwipeExample => item.mode === "rapid-swipe")} onExit={exitTimedRound} />
          ) : (
            <Activity key={`${selectedMode ?? activeMode?.id}-${example.id}-${attempt}-${timerSeconds}`} timerSeconds={timerSeconds} example={example} index={index} count={modeExamples.length} onPrevious={() => changeIndex(index - 1)} onNext={focus => changeIndex(index + 1, focus)} onRestart={leaveUntimedRound} onNewRound={onNewRound ? leaveUntimedRound : undefined} onResult={result} onActivity={activity} saveNote={saveNote} onStartRound={() => { resetPlay(true); setRound(true); }} focusHeadingIfRequested={focusHeadingIfRequested} />
          )}
        </div>
    </div>
  );
}

export default InteractiveDrill;

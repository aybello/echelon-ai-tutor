import { useLayoutEffect, useMemo, useReducer } from "react";
import {
  MAX_SUITE_CARDS,
  type Flashcard,
  type MatchRound,
} from "@shared/courseSuite";
import {
  flashcardProgressSchema,
  matchProgressSchema,
  type FlashcardProgress,
  type MatchProgress,
} from "../courseSuite/StudyTools";
import type { Paper } from "./papers";
import { checkPaperId } from "./practiceTopics";
import { syllabus } from "./topics";

type Scope = {
  ownerKey: string;
  paper: Paper;
  version: string;
  mode: "paid" | "preview";
};
type Study = {
  deck: readonly Pick<Flashcard, "id" | "area">[];
  rounds: readonly {
    number: number;
    pairs: readonly Pick<MatchRound["pairs"][number], "id" | "area">[];
  }[];
};
const unavailable =
  "You can keep studying. Your place may be lost if you refresh.";

// The shared tools store positions within an ordered deck and round.
// Restore them only against the exact authorized study layout.
function identity(
  { ownerKey, paper, version, mode }: Scope,
  { deck, rounds }: Study
) {
  if (
    !ownerKey.trim() ||
    !version.trim() ||
    !Object.hasOwn(syllabus, paper) ||
    (mode !== "paid" && mode !== "preview") ||
    !deck.length ||
    deck.length > MAX_SUITE_CARDS
  )
    throw new Error("Invalid study scope");
  const available = new Map<string, string>();
  const cards = deck.map(({ id, area }) => {
    checkPaperId(paper, id, "F");
    if (available.has(id) || !area.trim())
      throw new Error("Invalid study deck");
    available.set(id, area);
    return [id, area];
  });
  const games = rounds.map(({ number, pairs }, i) => {
    if (number !== i + 1 || pairs.length < 2 || pairs.length > 8)
      throw new Error("Invalid study round");
    return pairs.map(({ id, area }) => {
      if (available.get(id) !== area || !available.delete(id))
        throw new Error("Mismatched study pair");
      return id;
    });
  });
  if (available.size) throw new Error("Incomplete study rounds");
  return (
    "pe:study:" + JSON.stringify([ownerKey, paper, version, mode, cards, games])
  );
}

function openProgress(key: string, { deck, rounds }: Study) {
  const ids = new Set(deck.map(c => c.id));
  const cards = flashcardProgressSchema
    .strict()
    .refine(
      s =>
        s.index < (s.reviewing ? s.reviewLater.length : deck.length) &&
        new Set(s.reviewLater).size === s.reviewLater.length &&
        s.reviewLater.every(id => ids.has(id))
    );
  const games = matchProgressSchema.strict().refine(s => {
    const size = rounds[s.roundIndex]?.pairs.length;
    const valid = (i: number) => i < size;
    return (
      !!size &&
      [s.matched, s.misses].every(
        group => new Set(group).size === group.length && group.every(valid)
      ) &&
      (s.picked === null || (valid(s.picked) && !s.matched.includes(s.picked)))
    );
  });

  function checkpoint<T>(name: string, schema: { parse(value: unknown): T }) {
    const slot = key + ":" + name;
    let value: T | undefined;
    let warning: string | undefined;
    try {
      const raw = sessionStorage.getItem(slot);
      if (raw !== null) value = schema.parse(JSON.parse(raw));
    } catch {
      warning =
        "We couldn’t restore your place in " + name + ". You can start again.";
    }
    return {
      get value() {
        return value;
      },
      get warning() {
        return warning;
      },
      save(next: T) {
        value = schema.parse(next);
        try {
          sessionStorage.setItem(slot, JSON.stringify(value));
          warning = undefined;
        } catch {
          warning = unavailable;
          try {
            sessionStorage.removeItem(slot);
          } catch {
            /* Storage is disabled. */
          }
        }
      },
    };
  }
  return {
    active: false,
    cards: checkpoint<FlashcardProgress>("flashcards", cards),
    games: checkpoint<MatchProgress>("games", games),
  };
}

// Mount only while the host has verified access. Bind key to the subtree
// containing the two shared tools, which consume their initial state at mount.
export function useStudyProgress(scope: Scope, study: Study) {
  const key = identity(scope, study);
  // Equivalent layouts share a checkpoint even if the host rebuilt the arrays.
  const state = useMemo(() => openProgress(key, study), [key]);
  const [, refresh] = useReducer(n => n + 1, 0);
  useLayoutEffect(() => {
    state.active = true;
    return () => {
      state.active = false;
    };
  }, [state]);
  return {
    key,
    flashcards: state.cards.value,
    game: state.games.value,
    warning: state.cards.warning ?? state.games.warning,
    onFlashcards(next: FlashcardProgress) {
      if (!state.active) return;
      state.cards.save(next);
      refresh();
    },
    onGame(next: MatchProgress) {
      if (!state.active) return;
      state.games.save(next);
      refresh();
    },
  };
}

import { describe, expect, it } from "vitest";
import { ELECTRICIAN_309A_TASKS } from "@shared/electrician309aBlueprint";
import { dealMatchRounds } from "./writtenCardRounds";

// The real deck is private. This one has its shape: six cards for each of the 28 tasks.
const deck = ELECTRICIAN_309A_TASKS.flatMap(task => Array.from({ length: 6 }, (_, i) => ({
  id: `${task.code}-${i}`, module: task.module, task: task.code, front: `Front ${task.code} ${i}`, back: `Back ${task.code} ${i}`,
})));

describe("matching rounds from written cards", () => {
  it.each([1, 7, 20270101, 2 ** 31 - 1])("deals every 309A card exactly once for seed %s", seed => {
    const rounds = dealMatchRounds(deck, seed);
    const ids = rounds.flatMap(round => round.pairs.map(pair => pair.id));
    expect(ids).toHaveLength(deck.length);
    expect(new Set(ids).size).toBe(deck.length);
    for (const [index, { number, pairs }] of rounds.entries()) {
      expect(number).toBe(index + 1);
      expect(pairs.length).toBeGreaterThanOrEqual(2);
      expect(pairs.length).toBeLessThanOrEqual(5);
      expect(new Set(pairs.map(pair => pair.prompt)).size).toBe(pairs.length);
      expect(new Set(pairs.map(pair => pair.answer)).size).toBe(pairs.length);
      // Mixed sections keep the answers in a round distinct.
      expect(new Set(pairs.map(pair => pair.area)).size).toBeGreaterThanOrEqual(2);
      const tasks = pairs.map(pair => deck.find(card => card.id === pair.id)!.task);
      expect(new Set(tasks).size, `round ${number}`).toBe(tasks.length);
    }
  });

  it("restores the same deal from its seed and varies between seeds", () => {
    expect(dealMatchRounds(deck, 42)).toEqual(dealMatchRounds(deck, 42));
    expect(dealMatchRounds(deck, 42)).not.toEqual(dealMatchRounds(deck, 43));
  });

  it("never leaves one card alone in the last round", () => {
    for (let size = 2; size <= 31; size++) {
      const rounds = dealMatchRounds(deck.slice(0, size), 3);
      expect(rounds.flatMap(round => round.pairs)).toHaveLength(size);
      expect(Math.min(...rounds.map(round => round.pairs.length)), `${size} cards`).toBeGreaterThanOrEqual(2);
    }
    expect(dealMatchRounds([], 3)).toEqual([]);
  });
});

import type { MatchRound } from "@shared/courseSuite";

/** A card belongs to an exam task, or else to a section of the code book. */
type Card = { id: string; module: string; task?: string; section?: string; front: string; back: string };
const topicOf = (card: Card) => card.task ?? card.section ?? "";
const ROUND_SIZE = 5;

/** The same seed always deals the same rounds, so a reload can restore one. */
function shuffled<T>(items: readonly T[], next: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = next() % (i + 1);
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

/**
 * Deals every card once into matching rounds. Each section is spread evenly from the first round to the last,
 * and its tasks or code sections take turns, so a round rarely holds two cards on one topic.
 */
export function dealMatchRounds(cards: readonly Card[], seed: number): MatchRound[] {
  let state = seed >>> 0 || 1;
  const next = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) >>> 8;
  const placed = [...new Set(cards.map(card => card.module))].flatMap(module => {
    const inModule = cards.filter(card => card.module === module);
    const tasks = shuffled([...new Set(inModule.map(topicOf))], next)
      .map(task => shuffled(inModule.filter(card => topicOf(card) === task), next));
    const depth = Math.max(...tasks.map(task => task.length));
    const turns = Array.from({ length: depth }, (_, i) => tasks.flatMap(task => task[i] ?? [])).flat();
    return turns.map((card, i) => ({ card, position: (i + .5) / turns.length }));
  }).sort((a, b) => a.position - b.position).map(({ card }) => card);

  const rounds: MatchRound[] = [];
  for (let i = 0; i < placed.length;) {
    // Never leave a single card for the last round: it would have nothing to match against.
    const size = placed.length - i === ROUND_SIZE + 1 ? ROUND_SIZE - 1 : ROUND_SIZE;
    rounds.push({
      number: rounds.length + 1,
      pairs: placed.slice(i, i + size).map(card => ({ id: card.id, area: card.module, prompt: card.front, answer: card.back })),
    });
    i += size;
  }
  return rounds;
}

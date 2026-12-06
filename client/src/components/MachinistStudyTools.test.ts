import { describe, expect, it } from 'vitest';
import lessonsJson from '../../../server/private/machinist429aLessons.json';
import { buildFlashcards, buildMatchRounds, type StudyLesson } from './MachinistStudyTools';

const lessons = lessonsJson as StudyLesson[];

describe('machinist study tools', () => {
  it('builds a deterministic deck from the eight lessons only', () => {
    const deck = buildFlashcards(lessons);
    expect(lessons).toHaveLength(8);
    // Per section: one takeaway, one card per objective, one worked example.
    expect(deck).toHaveLength(lessons.reduce((total, lesson) => total + lesson.objectives.length + 2, 0));
    expect(new Set(deck.map(card => card.id)).size).toBe(deck.length);
    expect(buildFlashcards(lessons)).toEqual(deck);
    expect(deck.every(card => card.front.trim() && card.back.trim())).toBe(true);
  });

  it('gives three match rounds of eight pairs, covering every objective exactly once', () => {
    const rounds = buildMatchRounds(lessons);
    expect(rounds).toHaveLength(3);
    for (const round of rounds) {
      expect(round.pairs).toHaveLength(8);
      expect(new Set(round.pairs.map(pair => pair.area)).size).toBe(8);
    }
    const covered = rounds.flatMap(round => round.pairs.map(pair => pair.objective)).sort();
    expect(covered).toEqual(lessons.flatMap(lesson => lesson.objectives).sort());
  });

  it('never reads practice or mock answer keys', () => {
    // The helpers accept lesson text only; no key or explanation field is consumed.
    const deck = buildFlashcards(lessons);
    expect(JSON.stringify(deck)).not.toMatch(/"key"|"explanation"|"options"/);
  });
});

import { describe, expect, it } from 'vitest';
import lessonsJson from '../../../server/private/machinist429aLessons.json';
import { buildFlashcards, buildMatchRounds, matchLayout, type StudyLesson } from './MachinistStudyTools';

const lessons = lessonsJson as StudyLesson[];

describe('machinist study tools', () => {
  it('builds an authored deck of six study cards per section, in lesson order', () => {
    const deck = buildFlashcards(lessons);
    expect(lessons).toHaveLength(8);
    expect(deck).toHaveLength(48);
    expect(new Set(deck.map(card => card.id)).size).toBe(deck.length);
    expect(buildFlashcards(lessons)).toEqual(deck);
    expect(deck.map(card => card.area)).toEqual(lessons.flatMap(lesson => Array(6).fill(lesson.area)));
    expect(deck.every(card => card.front.trim().endsWith('?') && card.back.trim().length > 10)).toBe(true);
    expect(new Set(deck.map(card => card.front)).size).toBe(deck.length);
    expect(new Set(deck.map(card => card.back)).size).toBe(deck.length);
  });

  it('asks real study questions, never which section a statement belongs to', () => {
    const labels = new Set(lessons.map(lesson => `Section ${lesson.area}: ${lesson.title}`));
    for (const card of buildFlashcards(lessons)) {
      expect(card.front).not.toMatch(/which section/i);
      expect(labels.has(card.back)).toBe(false);
    }
  });

  it('keeps the calculation cards consistent with the notes', () => {
    const backs = buildFlashcards(lessons).map(card => card.back).join('\n');
    for (const result of ['0.10 mm', '5.0 mm', '796 rpm', '0.40 mm', '4 mm', '360 mm/min', '23.6 m/s', '15 seconds']) expect(backs).toContain(result);
  });

  it('keeps machine safety conditions with the affected instructions', () => {
    const section = (area: string) => lessons.find(l => l.area === area)!;
    const cnc = section('H');
    for (const text of [cnc.lesson.join(' '), cnc.workedExample]) {
      expect(text).toContain('controller-approved simulation without machine motion');
      expect(text).not.toMatch(/with the spindle off/i);
      expect(text).toMatch(/feed-per-minute mode[^.]*linear move.*15 seconds/i);
    }
    expect(section('D').lesson.join(' ')).toContain('secured to the table against cutting torque');
    for (const area of ['D', 'F']) {
      const text = section(area).lesson.join(' ');
      expect(text).toContain('only approved machine methods');
      expect(text).toContain('wait for all motion to stop, then use a suitable chip brush');
    }
    const grinding = section('G');
    expect(grinding.lesson.join(' ')).not.toMatch(/use plenty of coolant/i);
    expect(grinding.lesson.join(' ')).toContain('Never apply coolant to a hot, dry wheel');
    for (const text of [grinding.lesson.join(' '), grinding.workedExample]) {
      expect(text).toMatch(/approved wet-grinding setup[^.]*prescribed coolant procedure/i);
    }
  });

  it('gives six rounds of eight question-answer pairs, one card per section per round, using every card once', () => {
    const rounds = buildMatchRounds(lessons);
    expect(rounds).toHaveLength(6);
    for (const round of rounds) {
      expect(round.pairs).toHaveLength(8);
      expect(new Set(round.pairs.map(pair => pair.area)).size).toBe(8);
    }
    expect(rounds.flatMap(round => round.pairs.map(pair => pair.id)).sort()).toEqual(buildFlashcards(lessons).map(card => card.id).sort());
  });

  it('shuffles both columns reproducibly so a question never sits beside its own answer', () => {
    const identity = Array.from({ length: 8 }, (_, i) => i);
    for (let round = 1; round <= 6; round++) {
      const { left, right } = matchLayout(8, round);
      expect([...left].sort()).toEqual(identity);
      expect([...right].sort()).toEqual(identity);
      expect(left.every((pair, row) => right[row] !== pair)).toBe(true);
      expect(matchLayout(8, round)).toEqual({ left, right });
    }
    expect(matchLayout(8, 1).left).not.toEqual(identity);
  });

  it('never reads practice or mock answer keys', () => {
    // The helpers accept lesson text only; no key or explanation field is consumed.
    const deck = buildFlashcards(lessons);
    expect(JSON.stringify(deck)).not.toMatch(/"key"|"explanation"|"options"/);
  });
});

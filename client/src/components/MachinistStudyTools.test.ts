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

  it('puts each worked setup and a task on the front, with the full solution on the back', () => {
    const deck = buildFlashcards(lessons);
    expect(deck).toHaveLength(40);
    for (const lesson of lessons) {
      const example = deck.find(c => c.id === `${lesson.area}-example`)!;
      expect(example.front).toContain(lesson.workedExample.split('Step 1:', 1)[0]!.trim());
      expect(example.front.endsWith('?')).toBe(true);
      expect(example.front).not.toContain('Step 1:');
      expect(example.back).toBe(lesson.workedExample);
    }
    const grinding = deck.find(card => card.id === 'G-example')!;
    expect(grinding.front).toContain('300 mm');
    expect(grinding.front).toContain('1500 rpm');
    expect(grinding.front).toContain('35 m/s');
    expect(grinding.front).not.toContain('23.6 m/s');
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

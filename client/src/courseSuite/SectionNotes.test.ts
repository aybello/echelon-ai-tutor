import { describe, expect, it } from 'vitest';
import lessonsJson from '../../../server/private/machinist429aLessons.json';
import { workedExampleSteps, type StudyLesson } from '@shared/courseSuite';

const lessons = lessonsJson as StudyLesson[];
const section = (area: string) => lessons.find(l => l.area === area)!;
const notesText = (l: StudyLesson) => JSON.stringify([l.summary, l.keyFacts, l.formulas, l.topics, l.table, l.mistakes]);

describe('machinist study notes', () => {
  it('gives every section revision notes, not only lesson text', () => {
    for (const l of lessons) {
      expect(l.summary?.length ?? 0).toBeGreaterThan(60);
      expect(l.keyFacts?.length ?? 0).toBeGreaterThanOrEqual(4);
      expect(l.topics?.length ?? 0).toBeGreaterThanOrEqual(4);
      expect(l.mistakes?.length ?? 0).toBeGreaterThanOrEqual(3);
      if (l.table) expect(l.table.rows.every(row => row.length === l.table!.columns.length)).toBe(true);
      for (const topic of l.topics!) expect(topic.points.length).toBeGreaterThanOrEqual(2);
      // Notes are for scanning: short points, not paragraphs.
      for (const point of l.topics!.flatMap(t => t.points)) expect(point.length).toBeLessThan(220);
    }
  });

  it('splits each worked example into a problem and numbered steps', () => {
    for (const l of lessons) {
      const { problem, steps } = workedExampleSteps(l.workedExample);
      expect(problem.length).toBeGreaterThan(20);
      expect(steps.length).toBeGreaterThanOrEqual(3);
      expect(steps.every(s => !/^Step \d/.test(s))).toBe(true);
    }
    expect(workedExampleSteps('No steps here.')).toEqual({ problem: 'No steps here.', steps: [] });
  });

  it('keeps the machine safety conditions in the short notes too', () => {
    for (const area of ['D', 'F']) {
      expect(notesText(section(area))).toContain('only approved machine methods');
      expect(notesText(section(area))).toContain('wait for all motion to stop, then use a suitable chip brush');
    }
    expect(notesText(section('D'))).toContain('secured to the table against cutting torque');
    expect(notesText(section('G'))).toContain('Never apply coolant to a hot, dry wheel');
    expect(notesText(section('G'))).toMatch(/approved wet-grinding setups[^"]*prescribed coolant procedure/);
    expect(notesText(section('H'))).toContain('controller-approved simulation without machine motion');
    expect(notesText(section('H'))).not.toMatch(/spindle off/i);
  });

  it('matches the stated goals and corrects the earlier slips', () => {
    expect(section('A').objectives.join(' ')).not.toMatch(/pump/);
    expect(section('B').objectives.join(' ')).not.toMatch(/pump|pressing/);
    expect(section('F').lesson.join(' ')).not.toContain('slot drill for holes');
    expect(section('C').workedExample).toContain('6 TPI');
    // The calculations the flashcards rely on are still taught.
    const all = lessons.map(l => notesText(l) + l.lesson.join(' ') + l.workedExample).join(' ');
    for (const value of ['0.10 mm', '5.0 mm', '796 rpm', '0.40 mm', '360 mm/min', '23.6 m/s', '15 seconds']) expect(all).toContain(value);
  });
});

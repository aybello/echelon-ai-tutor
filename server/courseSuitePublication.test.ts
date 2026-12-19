import { describe, expect, it } from 'vitest';
import { courseSuiteRegistry, createCourseSuiteRegistry, type CourseSuiteDefinition } from '../shared/courseSuite';
import { validateRegisteredCourseSuites } from './courseSuitePublication';
import { catalog, MACHINIST_SUITE_METADATA } from './machinistReview';
import bank from './private/machinist429aBank.json';
import lessons from './private/machinist429aLessons.json';
import { MACHINIST_FLASHCARDS } from '../client/src/components/machinistFlashcardDeck';

const key = 'machinist-429a';
const def = courseSuiteRegistry.byKey(key);
function binding() {
  return { metadata: MACHINIST_SUITE_METADATA, practice: bank.filter(q => q.pool === 'practice'),
    mock: bank.filter(q => q.pool === 'mock'), lessons, cards: MACHINIST_FLASHCARDS };
}
function publishDeclaration(changed: CourseSuiteDefinition) {
  return validateRegisteredCourseSuites(undefined, createCourseSuiteRegistry([changed]));
}

describe('registered course publication completeness', () => {
  it('validates actual private sources for every registered suite without exporting the reserved pool', () => {
    expect(validateRegisteredCourseSuites()).toEqual(courseSuiteRegistry.definitions.map(d => ({ key: d.key, version: d.version })));
  });
  it('rejects a signed-split locale the host cannot open', () => {
    expect(() => publishDeclaration({ ...def, locale: 'fr' })).toThrow(/unsupported locale fr/);
  });
  it('fails publication if any declared course has no source binding', () => {
    expect(() => validateRegisteredCourseSuites({})).toThrow(/missing server source binding/);
  });
  it('catalogs the independent authority, four source references and served exam profile', () => {
    expect(catalog('fixture').suite).toEqual({
      key, version: '429a-2026-12-v1', authority: 'machinistCourse',
      sources: { practice: '429a.practice', mock: '429a.reserved', lessons: '429a.lessons', cards: '429a.study-cards' },
      exam: { questions: 135, poolSize: 135, durationMinutes: 240, passPercent: 70, pool: 'reserved' },
    });
  });
  it('does not accept a key lookup in place of a matching identity and authority', () => {
    const source = binding();
    expect(() => validateRegisteredCourseSuites({ [key]: { ...source, metadata: { ...source.metadata, key: 'other-course' } } })).toThrow(/key\/version\/authority mismatch/);
    expect(() => publishDeclaration({ ...def, version: 'different-version' })).toThrow(/key\/version\/authority mismatch/);
    expect(() => publishDeclaration({ ...def, access: { ...def.access, authority: 'otherAuthority' } })).toThrow(/key\/version\/authority mismatch/);
  });
  it('rejects stale declared source references against the actual server binding', () => {
    for (const name of ['practice', 'mock', 'lessons', 'cards'] as const) {
      expect(() => publishDeclaration({ ...def, sources: { ...def.sources, [name]: `unbound.${name}` } })).toThrow(/source reference mismatch/);
    }
  });
  it('rejects a different question count even within pool size, and other exam profile skew', () => {
    for (const exam of [
      { ...def.exam, questions: def.exam.questions - 1 }, { ...def.exam, poolSize: def.exam.poolSize + 1 },
      { ...def.exam, durationMinutes: 25 }, { ...def.exam, passPercent: 80 }, { ...def.exam, pool: 'shared' as const },
    ]) expect(() => publishDeclaration({ ...def, exam })).toThrow(/exam profile mismatch/);
  });
  for (const pool of ['practice', 'mock'] as const) {
    it(`rejects an out-of-range key on a complete four-option ${pool} row`, () => {
      const source = binding(), row = source[pool][0]!;
      source[pool][0] = { ...row, key: row.options.length };
      expect(() => validateRegisteredCourseSuites({ [key]: source }, createCourseSuiteRegistry([def]))).toThrow(/Private course content/);
    });
    it(`rejects three nonblank options even with a valid key in ${pool}`, () => {
      const source = binding(), row = source[pool][0]!;
      source[pool][0] = { ...row, options: row.options.slice(0, 3), key: 0 };
      expect(() => validateRegisteredCourseSuites({ [key]: source }, createCourseSuiteRegistry([def]))).toThrow();
    });
  }
  it('requires usable explanation and steps on the actual graded rows', () => {
    for (const edit of [{ explanation: '   ' }, { steps: ['  '] }]) {
      const source = binding();
      source.mock[0] = { ...source.mock[0]!, ...edit };
      expect(() => validateRegisteredCourseSuites({ [key]: source }, createCourseSuiteRegistry([def]))).toThrow(/Private course content/);
    }
    const source = binding();
    source.mock[0] = { ...source.mock[0]!, steps: [] };
    expect(() => validateRegisteredCourseSuites({ [key]: source }, createCourseSuiteRegistry([def]))).not.toThrow();
  });
});

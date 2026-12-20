import { describe, expect, it } from 'vitest';
import { validateActiveMock, validateSubmittedMock } from './SignedAssessments';

function prompt(i: number) {
  return { id: 'item-' + i, area: 'Operations', stem: 'Choose a reading.', options: ['A', 'B', 'C', 'D'] };
}

function report() {
  // Ten groups of eleven. The first in each group is unscored.
  const items = Array.from({ length: 110 }, (_, i) => {
    const unscored = i % 11 === 0;
    const index = i - Math.floor(i / 11) - 1;
    return {
      ...prompt(i), area: unscored ? 'Trial only' : index < 40 ? 'Operations' : 'Lab',
      ...(unscored ? { unscored: true } : {}),
      selected: unscored ? (i % 22 === 0 ? 1 : null) : index < 70 ? 1 : index < 95 ? 0 : null,
      key: 1, explanation: 'Use the second reading.', steps: [],
    };
  });
  return {
    status: 'submitted' as const, ticket: 'receipt', items, total: 100, correct: 70, passed: true, unanswered: 5,
    breakdown: [{ area: 'Operations', correct: 40, total: 40 }, { area: 'Lab', correct: 30, total: 60 }],
  };
}

describe('signed mock scoring boundaries', () => {
  it('rejects trial markers on live questions, including false markers', () => {
    const items = Array.from({ length: 110 }, (_, i) => prompt(i));
    const active = { status: 'active' as const, ticket: 'attempt', serverNow: 0, deadline: 180 * 60000, items };
    expect(() => validateActiveMock(active, 110, 180)).not.toThrow();
    for (const unscored of [true, false]) {
      const flagged = items.map((item, i) => i === 37 ? { ...item, unscored } : item);
      expect(() => validateActiveMock({ ...active, items: flagged }, 110, 180)).toThrow(/inconsistent mock packet/);
    }
  });

  it('excludes trial selections and omissions at the pass boundary and preserves all-scored forms', () => {
    const graded = report();
    expect(() => validateSubmittedMock(graded, 110, 70, 10)).not.toThrow();
    const scored = graded.items.filter(item => !item.unscored);
    expect(() => validateSubmittedMock({ ...graded, items: scored }, 100, 70)).not.toThrow();
    expect(() => validateSubmittedMock(graded, 110, 70)).toThrow(/inconsistent submitted report/);
  });

  it('rejects altered totals, incomplete trial reviews and extra or missing markers', () => {
    const graded = report();
    const changed = (index: number, patch: Partial<typeof graded.items[number]>) =>
      graded.items.map((item, i) => i === index ? { ...item, ...patch } : item);
    for (const invalid of [
      { total: 110 }, { correct: 75 }, { unanswered: 10 }, { passed: false },
      { breakdown: [...graded.breakdown, { area: 'Trial only', correct: 5, total: 10 }] },
      { items: changed(0, { explanation: '' }) }, { items: changed(0, { key: 4 }) },
      { items: changed(1, { unscored: false }) }, { items: changed(1, { unscored: true }) },
      { items: [promptReviewWithoutMarker(), ...graded.items.slice(1)] },
    ]) {
      expect(() => validateSubmittedMock({ ...graded, ...invalid }, 110, 70, 10)).toThrow(/inconsistent submitted report/);
    }
  });
});

function promptReviewWithoutMarker() {
  return { ...prompt(0), key: 1, selected: 1, explanation: 'Use the second reading.', steps: [] };
}

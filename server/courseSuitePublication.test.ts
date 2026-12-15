import { describe, expect, it } from 'vitest';
import { courseSuiteRegistry } from '../shared/courseSuite';
import { validateRegisteredCourseSuites } from './courseSuitePublication';

describe('registered course publication completeness', () => {
  it('validates actual private sources for every registered suite without exporting the reserved pool', () => {
    expect(validateRegisteredCourseSuites()).toEqual(courseSuiteRegistry.definitions.map(d => ({ key: d.key, version: d.version })));
  });
  it('fails publication if any declared course has no source binding', () => {
    expect(() => validateRegisteredCourseSuites({})).toThrow(/missing server source binding/);
  });
});

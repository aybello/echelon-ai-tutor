import { describe, expect, it } from 'vitest';
import { COURSE_SUITE_FEATURES, MACHINIST_429A_SUITE, courseSuiteRegistry, courseSuiteTabs, createCourseSuiteRegistry, defineCourseSuite, prepareCourseStudy, validateCourseSuiteSources } from './courseSuite';

const def = defineCourseSuite({ key: 'meter-study', version: 'meter-v2', route: '/meter-study', displayName: 'Meter study', locale: 'en', subject: 'electrical', tutorIntroduction: 'Ask about meter readings.', family: 'signed-split', access: { authority: 'meters', label: 'Test course' }, sources: { practice: 'exercises', mock: 'test', lessons: 'chapters', cards: 'deck' }, sections: ['range', 'units'], practiceCount: 92, exam: { questions: 6, poolSize: 8, durationMinutes: 25, passPercent: 80, pool: 'reserved' } });
function sources() {
  const items = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => ({ id: `${prefix}/${i}`, area: def.sections[i % 2]!, stem: `Read meter ${i}.`, options: ['One', 'Two', 'Three', 'Four'] }));
  return { practice: items('p', 92), mock: items('m', 8), lessons: def.sections.map(area => ({ area, title: `About ${area}`, objectives: ['Identify the scale'], lesson: [`Read ${area}.`], workedExample: 'Use the labelled scale.', takeaway: 'Check the units.' })), cards: def.sections.map(area => ({ area, id: `study:${area}`, front: `Identify ${area}`, back: `Example of ${area}` })) };
}
describe('course suite declarations are not entitlements', () => {
  it('looks up only registered routes and canonical keys; keeps the saved Notes page and tutor out of navigation', () => {
    const registry = createCourseSuiteRegistry([MACHINIST_429A_SUITE, def]);
    expect(registry.byRoute(def.route)).toBe(registry.byKey(def.key));
    expect(courseSuiteRegistry.byKey('machinist-429a').exam).toEqual({ questions: 135, poolSize: 135, durationMinutes: 240, passPercent: 70, pool: 'reserved' });
    expect(() => registry.byKey('unknown')).toThrow(/unregistered/);
    expect(() => registry.byRoute('/unknown')).toThrow(/unregistered/);
    expect(() => createCourseSuiteRegistry([def, def])).toThrow(/duplicate key/);
    expect(() => createCourseSuiteRegistry([def, { ...def, key: 'another' }])).toThrow(/duplicate route/);
    expect(COURSE_SUITE_FEATURES).toEqual(['practice', 'mock', 'notes', 'flashcards', 'games', 'tutor']);
    expect(courseSuiteTabs('en').map(t => t.id)).toEqual(['practice', 'mock', 'flashcards', 'games', 'home']);
  });
  it('rejects incomplete declarations rather than manufacturing defaults', () => {
    for (const k of Object.keys(def) as (keyof typeof def)[]) expect(() => defineCourseSuite({ ...def, [k]: undefined })).toThrow();
    for (const k of Object.keys(def.sources)) expect(() => defineCourseSuite({ ...def, sources: { ...def.sources, [k]: '' } })).toThrow();
    expect(() => defineCourseSuite({ ...def, practiceCount: 5 })).toThrow(/100/);
    expect(() => defineCourseSuite({ ...def, exam: { ...def.exam, durationMinutes: 0 } })).toThrow(/durationMinutes/);
    expect(() => defineCourseSuite({ ...def, exam: { ...def.exam, questions: 10 } })).toThrow(/length/);
    expect(() => defineCourseSuite({ ...def, sources: { ...def.sources, mock: def.sources.practice } })).toThrow(/separate/);
    expect(() => defineCourseSuite({ ...def, hasTutor: false })).toThrow();
  });
  it('reserves the unfiltered practice section ID only for signed-split declarations', () => {
    const sections = ['all', 'units'];
    expect(() => defineCourseSuite({ ...def, sections })).toThrow(/reserved section ID all/);
    expect(defineCourseSuite({ ...def, family: 'standard', locale: 'fr', sections }).sections).toEqual(sections);
  });
  it('validates disjoint actual pools, stable IDs and usable linked material', () => {
    expect(() => validateCourseSuiteSources(def, sources())).not.toThrow();
    type Source = ReturnType<typeof sources>;
    const cases: [string, (s: Source) => void, RegExp][] = [
      ['practice count', s => s.practice.pop(), /practice source/], ['mock count', s => s.mock.pop(), /mock source/],
      ['overlap', s => { s.mock[0]!.id = s.practice[0]!.id; }, /overlaps/],
      ['duplicate ID', s => { s.mock[1]!.id = s.mock[0]!.id; }, /duplicate mock/],
      ['blank prompt', s => { s.practice[0]!.stem = ' '; }, /practice prompt/], ['unknown section', s => { s.mock[0]!.area = 'off-list'; }, /outside/],
      ['missing lesson', s => s.lessons.pop(), /lessons/], ['duplicate lesson', s => { s.lessons[1] = s.lessons[0]!; }, /duplicate or unlinked/],
      ['blank lesson', s => { s.lessons[1]!.lesson = ['  ']; }, /incomplete lesson/], ['empty deck', s => { s.cards = []; }, /deck/],
      ['duplicate card', s => { s.cards[1]!.id = s.cards[0]!.id; }, /duplicate card/], ['orphan card', s => { s.cards[1]!.area = 'lost'; }, /unlinked study card/],
      ['ambiguous answers', s => { s.cards[1]!.back = ` ${s.cards[0]!.back.toUpperCase()} `; }, /ambiguous answer/],
      ['ambiguous prompts', s => { s.cards[1]!.front = s.cards[0]!.front; }, /ambiguous prompt/],
    ];
    for (const [name, mutate, error] of cases) { const s = sources(); mutate(s); expect(() => validateCourseSuiteSources(def, s), name).toThrow(error); }
    const s = sources(); s.mock[0]!.id = s.practice[0]!.id;
    expect(() => validateCourseSuiteSources({ ...def, exam: { ...def.exam, pool: 'shared' } }, s)).toThrow(/100 distinct/);
  });
  it('requires four options in both full signed-split sources, not in standard sources', () => {
    for (const pool of ['practice', 'mock'] as const) for (const options of [['One', 'Two', 'Three'], ['One', 'Two', 'Three', 'Four', 'Five']]) {
      const s = sources(); s[pool][0]!.options = options;
      expect(() => validateCourseSuiteSources(def, s)).toThrow(new RegExp(`${pool} requires four options`));
      expect(() => validateCourseSuiteSources({ ...def, family: 'standard' }, s)).not.toThrow();
    }
  });
  it('deals every card into playable rounds, even with more than eight sections', () => {
    const sections = Array.from({ length: 9 }, (_, i) => `station-${i}`);
    const course = defineCourseSuite({ ...def, sections });
    const s = sources();
    const lessons = sections.map(area => ({ ...s.lessons[0]!, area, title: area }));
    const cards = sections.map(area => ({ id: `deck/${area}`, area, front: `Question ${area}`, back: `Answer ${area}` }));
    const { rounds } = prepareCourseStudy(course, s.practice.map((q, i) => ({ ...q, area: sections[i % sections.length]! })), lessons, cards);
    expect(rounds.every(r => r.pairs.length >= 2 && r.pairs.length <= 8)).toBe(true);
    expect(rounds.flatMap(r => r.pairs.map(p => p.id))).toEqual(cards.map(c => c.id));
  });
});

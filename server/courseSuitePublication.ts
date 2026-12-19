import { banks, validateWastewaterGrades } from './wastewaterCourses/banks';
import { courseSuiteRegistry, validateCourseSuiteSources, type CourseSuiteDefinition, type CourseSuiteRegistry } from '../shared/courseSuite';
import bank from './private/machinist429aBank.json';
import lessons from './private/machinist429aLessons.json';
import { MACHINIST_FLASHCARDS } from '../client/src/components/machinistFlashcardDeck';
import { MACHINIST_SUITE_METADATA, validateMachinistGradedSources } from './machinistReview';

type Sources = Parameters<typeof validateCourseSuiteSources>[1];
type Metadata = Pick<CourseSuiteDefinition, 'key' | 'version' | 'sources' | 'exam'> & { authority: string };
type Binding = Sources & { metadata: Metadata };
const practice = bank.filter(q => q.pool === 'practice');
const mock = bank.filter(q => q.pool === 'mock');
if (practice.length + mock.length !== bank.length) throw new Error('Course suite: unbound rows in machinist bank');
const registeredSources: Readonly<Record<string, Binding>> = {
  ...banks,
  [MACHINIST_SUITE_METADATA.key]: {
    metadata: MACHINIST_SUITE_METADATA, practice, mock, lessons, cards: MACHINIST_FLASHCARDS,
  },
};
const graders = new Map<string, { family: CourseSuiteDefinition['family']; validate: (source: Sources) => void }>([
  ['wastewaterCourse', { family: 'signed-split', validate: validateWastewaterGrades }],
  [MACHINIST_SUITE_METADATA.authority, { family: 'signed-split', validate: validateMachinistGradedSources }],
]);

function checkBinding(def: CourseSuiteDefinition, binding: Binding) {
  const m = binding.metadata;
  if (!m || m.key !== def.key || m.version !== def.version || m.authority !== def.access.authority) {
    throw new Error(`Course suite: server key/version/authority mismatch for ${def.key}`);
  }
  for (const name of ['practice', 'mock', 'lessons', 'cards'] as const) {
    if (m.sources[name] !== def.sources[name]) throw new Error(`Course suite: ${name} source reference mismatch for ${def.key}`);
  }
  for (const field of ['questions', 'poolSize', 'durationMinutes', 'passPercent', 'pool'] as const) {
    if (m.exam[field] !== def.exam[field]) throw new Error(`Course suite: exam profile mismatch (${field}) for ${def.key}`);
  }
  const grader = graders.get(m.authority);
  if (!grader || grader.family !== def.family) throw new Error(`Course suite: no matching server grader for ${def.key}`);
  if (def.family === 'signed-split' && def.locale !== 'en') throw new Error(`Course suite: unsupported locale ${def.locale} for signed-split`);
  validateCourseSuiteSources(def, binding);
  grader.validate(binding);
}

/** Server-only publication gate. Returns identifiers, never private question rows.
 * CI exercises this against every registry entry. The public router also calls
 * it at module startup so an incomplete suite cannot silently ship. */
export function validateRegisteredCourseSuites(bindings: Readonly<Record<string, Binding>> = registeredSources, registry: CourseSuiteRegistry = courseSuiteRegistry) {
  return registry.definitions.map(def => {
    const source = Object.prototype.hasOwnProperty.call(bindings, def.key) ? bindings[def.key] : undefined;
    if (!source) throw new Error(`Course suite: missing server source binding for ${def.key}`);
    checkBinding(def, source);
    return { key: def.key, version: def.version };
  });
}

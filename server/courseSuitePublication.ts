import { courseSuiteRegistry, validateCourseSuiteSources } from '../shared/courseSuite';
import bank from './private/machinist429aBank.json';
import lessons from './private/machinist429aLessons.json';
import { MACHINIST_FLASHCARDS } from '../client/src/components/machinistFlashcardDeck';

type Sources = Parameters<typeof validateCourseSuiteSources>[1];
const registeredSources: Readonly<Record<string, Sources>> = {
  'machinist-429a': {
    practice: bank.filter(q => q.pool === 'practice'),
    mock: bank.filter(q => q.pool === 'mock'),
    lessons,
    cards: MACHINIST_FLASHCARDS,
  },
};

/** Server-only publication gate. Returns identifiers, never private question rows.
 * CI exercises this against every registry entry. The public router also calls
 * it at module startup so an incomplete suite cannot silently ship. */
export function validateRegisteredCourseSuites(bindings: Readonly<Record<string, Sources>> = registeredSources) {
  return courseSuiteRegistry.definitions.map(def => {
    const source = Object.prototype.hasOwnProperty.call(bindings, def.key) ? bindings[def.key] : undefined;
    if (!source) throw new Error(`Course suite: missing server source binding for ${def.key}`);
    validateCourseSuiteSources(def, source);
    return { key: def.key, version: def.version };
  });
}

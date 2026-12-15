# Add a course with the complete study suite

New courses should use `shared/courseSuite.ts` and `CourseSuiteHost`. The host always provides practice, a timed mock, notes, flashcards, matching games and an item-linked AI Tutor. These are working tools, not optional feature flags. Existing product-backed water courses keep their existing assessment and access systems. They are not migrated by this change.

## Content and declaration

Create one `defineCourseSuite` declaration and register it in `courseSuiteRegistry`. Supply a stable key (maximum 64 characters), version, route, language, subject, sections, public content references and the actual mock profile. Keep the course version aligned with its server authority. Do not add a commerce product merely to make the suite render.

Supply real practice prompts, a lesson for every section and an authored concept-based flashcard deck covering every section. Calculation cards should teach the method without copying exact numbers. Games are built from the same approved cards. At least 100 distinct practice and mock question IDs are required. A reserved mock must have a separate, disjoint pool. Do not copy mock questions into notes, cards or the client bundle.

Add the server-only source binding to `server/courseSuitePublication.ts`. `validateRegisteredCourseSuites` checks every registered declaration against its actual source material. The real public course router runs this check at module startup and the normal CI test suite runs `server/courseSuitePublication.test.ts`. Missing bindings, mismatched counts, empty lessons or cards, unplayable matching rounds and overlapping reserved IDs fail the gate.

## Bind the existing authority once

Use `bindCourseSuite` with the registered key and version, verified owner, the route's authority ID, its declared mock source, a real assessment authority and an imperative tutor transport. The binder rejects missing sources, assessment operations, driver components or tutor transport. Never treat the declaration or a client-provided owner as permission.

`signedSplitDriver` supports the existing signed practice/mock protocol with four choices per prompt. Its practice and mock views, confirmation rules, timer, result review and tutor placement come from the shared driver. A different assessment engine needs a compatible driver, not duplicate tool implementations. A course may supply its own verified progress owner while using the same host.

Keep answer keys, scoring, attempt deadlines, first-submission locks and review receipts on the server. Tutor context must be resolved from a practice ID or a verified submitted-review receipt. Do not mount the tutor during an active mock. Receipts belong only in private POST data, not URLs, React keys, logs or caches.

## Access, accounting and release

The suite does not grant paid access, create a price, activate a certification or change team entitlements. Bind the appropriate existing server access policy separately. The free machinist adapter retains no-sign-in access and the existing ten lifetime free tutor messages per course. Provider failures release the existing reservation; a concise retry shares the original reservation.

Run the publication test, `shared/courseSuite.test.ts`, the real course route tests and browser interactions through the actual host. `client/src/courseSuite/courseSuite.browser.test.ts` demonstrates a second course with different section IDs, counts and a 25-minute mock using the same assessment driver and study tools. It is an isolated fixture, not a new sellable course. Run both TypeScript projects. Follow normal independent review, hosted Quality/Privacy and publication gates. Content still needs editorial and educational review; the suite does not invent or certify course material.

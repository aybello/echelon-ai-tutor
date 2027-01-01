# Add a course with the complete study suite

New courses should use `shared/courseSuite.ts` and `CourseSuiteHost`. The host always provides practice, a timed mock, notes, flashcards, matching games and an item-linked AI Tutor. These are working tools, not optional feature flags. Existing product-backed water courses keep their existing assessment and access systems. They are not migrated by this change.

## Content and declaration

Create one `defineCourseSuite` declaration and register it in `courseSuiteRegistry`. Supply a stable key (maximum 64 characters), version, route, language, subject, sections, public content references and the actual mock profile. Keep the course version aligned with its server authority. Do not add a commerce product merely to make the suite render.

Supply real practice prompts, a lesson for every section and an authored concept-based flashcard deck covering every section. Calculation cards should teach the method without copying exact numbers. Games are built from the same approved cards. At least 100 distinct practice and mock question IDs are required. A reserved mock must have a separate, disjoint pool. Do not copy mock questions into notes, cards or the client bundle.

Add the server-only source binding to `server/courseSuitePublication.ts`, with independently declared source references, version, authority and exam profile. Do not echo the client declaration as evidence of a matching authority. `validateRegisteredCourseSuites` checks every registered declaration against its actual source material and the assessment engine's graded-row rules. The real public course router runs this check at module startup and the normal CI test suite runs `server/courseSuitePublication.test.ts`. Missing bindings, malformed answer keys, mismatched counts or references, empty lessons or cards, unplayable matching rounds and overlapping reserved IDs must fail the gate.

## Bind the existing authority once

Use `bindCourseSuite` with the registered key and version, verified owner, independently returned server metadata, a real assessment authority and an imperative tutor transport. The binder must reject mismatched server identity, source references or exam settings, as well as missing sources, assessment operations, driver components or tutor transport. Never treat the declaration or a client-provided owner as permission.

`signedSplitDriver` supports the existing signed practice/mock protocol with four choices per prompt. The new shared signed-split views support English only for now; reject a French registration instead of offering partly translated controls. Existing French Quebec courses retain their own supported engine. Practice and mock views, confirmation rules, timer, result review and tutor placement come from the shared driver. A different assessment engine needs a compatible driver, not duplicate tool implementations. A course may supply its own verified progress owner while using the same host. Validate active and submitted packets before saving editable state. Retain an accepted delayed start only for its matching owner and pending operation, including when the initiating view has unmounted.

Keep answer keys, scoring, attempt deadlines, first-submission locks and review receipts on the server. Practice feedback must issue a short-lived signed tutor proof bound to the owner, version, item and accepted choice. The tutor verifies it before reserving quota and derives the selection from that proof. Mock help uses a verified submitted-review receipt and exact item membership. Do not mount the tutor during an active mock. Tutor proofs and receipts belong only in private POST data and component closures, not URLs, React keys, DOM attributes, logs or mutation caches. Existing mock attempt and submission receipts retain their narrowly scoped tab-storage recovery behavior.

For signed-split courses, `all` is reserved for the unfiltered practice view and cannot be a section ID. The server publication gate also rejects unsupported locales. A resumed active packet must match its saved ticket. Submitted reports must agree with their item selections, declared pass threshold and complete unique per-section counts. Reject inconsistent packets rather than replacing the server's grade. Progress adapters must refuse stale mock writes after a matching accepted receipt and return false so the controller does not send an unnecessary finish retry; explicit discard remains available.

## Place the course in a trade

A new exam track does not compile until [the trade list](../shared/trades.ts) says which trade it belongs to. Use `isWaterCourse` or `tradeForCourse` for anything that depends on the trade, such as guides, labs, wording or counts. Use the course key only for behaviour that belongs to that one exam. Products, prices, access and team seats do not read the trade, apart from old All-Access passes, which open water courses only.

## Access, accounting and release

The suite does not grant paid access, create a price, activate a certification or change team entitlements. Bind the appropriate existing server access policy separately. The free machinist adapter retains no-sign-in access and the existing ten lifetime free tutor messages per course. Provider failures release the existing reservation; a concise retry shares the original reservation.

The new free suite opts into a server-only quota ledger marker while retaining the existing tutor analytics event. Its pending and completed messages do not consume paid daily or legacy preview slots. Do not expose the marker as a client option, change historic accounting or rename the event used by learning reports. Preserve the marker when completing the reservation.

Run the publication test, `shared/courseSuite.test.ts`, the real course route tests and browser interactions through the actual host. `client/src/courseSuite/courseSuite.browser.test.ts` demonstrates a second course with different section IDs, counts and a 25-minute mock using the same assessment driver and study tools. It is an isolated fixture, not a new sellable course. Run both TypeScript projects. Follow normal independent review, hosted Quality/Privacy and publication gates. Content still needs editorial and educational review; the suite does not invent or certify course material.

# Power engineering references

These standalone study references have no public route, registration, link from an existing course, storefront, access grant or server dependency. Keep them disconnected until the Power Engineering handoff and release are approved. The shared private delivery path requires a separate, course-specific validation. The paper inventory describes planned coverage. It does not indicate availability or measure completed practice content.

## Review locally

Use a clean checkout with dependencies and Playwright Chromium installed. Run the isolated tests with Node 22.

```sh
env -i PATH="$PATH" HOME=/tmp NODE_ENV=test node --require ./scripts/test-safety.cjs ./node_modules/vitest/vitest.mjs run client/src/powerEngineering --maxWorkers=1 --minWorkers=1
```

The browser fixture renders `StudyTools` in memory with the network blocked. No content package is required. It covers pressure entry, phase boundaries, switching between the boiler and table, both Fourth Class papers and separate provincial rules. `BoilerDrawing` renders the natural-circulation diagram without the study commentary. The saturation curve supports 0–350 °C. Superheated steam uses absolute pressure up to 16000 kPa and temperature up to 800 °C. The interpolation example uses local IF97 rows and the displayed properties use the equations directly.

## Standalone calculation and written practice

Use one calculator instance per learner and attempt. Its expression, previous result and angle mode live in memory and disappear on unmount. The numeric parser supports explicit multiplication, signed exponents, trigonometry in degrees or radians and a single previous result. It uses JavaScript floating-point arithmetic. A displayed value can be rounded while subsequent operations use the stored precision.

The written rules operate on trusted snapshots. The eventual server host must authorize every read and write, validate the paper and class, bind work references to the learner and attempt, supply a trusted clock and atomically compare revisions. A failed conditional write requires reloading the current snapshot and rechecking expiry. Never trust a browser deadline, store a marking guide in the prompt payload or infer a pass from the practice score. Self-marking requires a submitted attempt. The Nunavut target is a separate study guidepost.

## Scope and sources

- [SOPEEC exam information](https://www.sopeec.org/exam-information/) and [Fourth Class syllabus](https://www.sopeec.org/media/b34fhmra/syllabusfourthclass.pdf) define topic scope. Practice allocations are an editorial choice. The numbering systems in 4A refer to the same sections.
- [IAPWS R7-97(2012)](https://iapws.org/documents/release/IF97-Rev) defines the water and steam properties and the check values. Calculations are for study. For plant decisions use site procedures and applicable engineering references.
- The jurisdiction entries include dated sources. Confirm uncertain rules with the regulator. Québec follows its own qualification system. Keep national enrolment separate.

## Content boundary and rollback

The pilot manifest describes a proposed review package. Its count and SHA-256 refer to the exact uncompressed bank file. Do not put packages, keys, review logs or screenshots of restricted material in this repository. Keep private inputs outside the checkout. The ignore rule is a secondary safeguard.

There is no importer in this change. Nothing should be loaded into a database from this branch. Future integration needs separate approval and a vetted server-only path. Validate the manifest and unique IDs in isolation, rehearse the approved import and ID-scoped rollback against a disposable database, and confirm Canadian access and preview limits before any release. Keep reserved material server-side. Leave the course unregistered to keep it off. Dropping this standalone change requires no data rollback.

## Reviewing the inventory

The dated inventory contains package hashes and per-paper counts and hashes. Compare the outer ZIP digest before reading an archive and the member digest before using any payload. Count Stage 0 once alongside Stage 1. A missing bank has a zero count and no digest. The tests validate the record without private inputs. The inventory describes editorial progress only. A complete count does not establish syllabus coverage, approval or release readiness.

## Written workspace

The application does not mount `WrittenPractice`. Rotate `scopeKey` whenever the learner, access scope, paper or version changes. The browser sends requests through `WrittenHost`. It estimates the time left and requests a fresh snapshot on return. Hiding a tab triggers an immediate save of an eligible draft. After a missing acknowledgement, reconcile both media with the host. A changed entry revision can indicate a deliberate clear even when the text is blank again. Require an explicit decision before replacing a competing edit. Closing or evicting a tab can still discard unconfirmed changes. Self-assessment stays in memory.

`bindWrittenHost` is a standalone transaction adapter. A future authenticated server must provide the owner, First Class paper, immutable content version, attempt ID, trusted clock and matching content callbacks. It must check Canadian availability and entitlement on every operation. The store must lock an existing record under that full key, run the transition once, and commit the attempt and both media together. Retain seven entries in prompt order, including blanks. The adapter checks the deadline inside the lock and retrieves guides for attempted items only after the submission commits. Keep all guide callbacks and data on the server.

Tests supply an in-memory browser fixture and a disposable Node SQLite fixture using two independent connections. Neither is a production store or fallback. Real service recovery, mobile OS suspension and practice under an authenticated grant require separate verification. The sketch pad makes no claim about how an exam centre collects drawings.

In the jurisdiction reference, choose a province and then an exam paper where national participation is established. The overview keeps local rules separate from study suggestions and unresolved details. Changing province clears the selected paper. Québec has a separate French overview without a national paper picker.

The optional section callback uses the same immutable version and paper as the guide. It runs for attempted items after submission commits. Self-assessment groups marks by syllabus section, with 20 possible marks per started item. Unfilled places reduce the paper total but are never assigned to a topic. The suggested review section has the lowest percentage below full marks, with ties resolved in syllabus order. Missing or inconsistent metadata leaves the paper total available without section suggestions.

The British Columbia guide identifies the dates of the two consolidations consulted and displays the required source notice. Retain the notice with any separate reproduction. The older rewrite provision needs current confirmation. Ontario regular rewrites and reinstatement follow separate rules in the supplied map.

## Offline course checks

Use `resolveSyllabus` to look up a national paper against the reviewed inventory. Carry the class edition between papers. A revision to a package, its member hashes or its counts requires a fresh comparison with the applicable syllabus before updating that class’s digest. The digest covers the JSON serialization of the class’s inventory records in stage order. The Fourth Class printing and its effective date differ. First Class keeps one edition across the change in exam format. A mapped paper can still be empty.

`server/powerEngineering/study.ts` adapts lesson notes to the existing study tools and checks a complete multiple-choice paper offline. Use the numbered section as the area and retain the syllabus key as the topic. Fourth Class uses the local section label for both. Keep learner-facing titles in words. Validate figure references separately against the exact private package and keep reserved images with the reserved pool. Neither an accepted subject nor a successful check registers a course. The paper version, authorization, answer mapping and figure delivery still need independent server checks.

`server/powerEngineering/tutor.ts` supplies paper-specific instructions for future use. It makes no provider calls. Bind the existing server identity, grant, attempt state and verified review context before using it. Keep the tutor unavailable during a timed paper.

Use `practiceTopics(paper, practice)` on an already authorized multiple-choice practice list. It groups by exact syllabus topic and provides a title and count for each available choice. Use the title on screen. For a selected topic, bind the returned set to the shared session’s `practiceFocus` and the selected code to `quick10.topic`. A focus takes precedence over the saved section. Clear or rebind selection when the account, version, paper or grant changes. An empty set means the selection is unavailable. Keep it empty until the learner picks another topic or explicitly clears the filter. The server must still enforce the same fixed preview list for every request. Never send a complete paid source to a preview client for filtering.

Use `reserveSelector` on the server for the multiple-choice papers. It checks the editorial form plan against the exact reserved pool, with every syllabus topic represented on each form. Attach its return value to the shared signed mock engine’s `selectFromShuffled` callback with zero unscored items. The first position in a full shuffle selects an equal-sized form, and the remaining positions preserve the shuffled display order within it. Keep the plan and the source pool on the server. A repeated attempt may draw the same form.

The practice mix version identifies the allocation rules. Separately pin the package digest and ordered reserve to the attempt version. Check the hashes before binding the selector, retain that order for grading and resumption, and use a fresh version for any change. Until a reviewed delivery path exists, use this adapter in offline checks only.

## Submitted mock results and assessment diagrams

After the host authorizes the learner for the paper, pass the signed receipt to `readMockFeedback` on the matching version of the server engine. Give `MockFeedback` that summary and the current permitted practice list. Clear both when the session, paper, attempt or grant changes. The component offers one topic when the learner has attempted the paper and that topic is available. Recheck the selection on the server before starting a practice round. A topic score describes this attempt and does not establish exam readiness.

For a Second Class item with an assessment drawing, the server host must look up the current item in the authorized pool. Load its matching description record and trusted image from the same validated package, then call `assessmentFigure`. The result contains a copy of the image bytes and plain text suitable for a figure description. It omits related item IDs. Keep the complete index server-side. Use the item’s own diagram reference and avoid sending the source package or resolving a caller-supplied path. Reject a missing or mismatched drawing instead of presenting a partial item. The study atlas and the Fourth Class boiler drawing use separate references.

Mount `AssessmentDrawing` only for the current authorized item. Its loader should request the scoped result described above, respect the abort signal and avoid persistent caching. Supply a new opaque `scopeKey` whenever the user, grant, attempt, paper, package or item changes, even if two items use the same image. Clear the key while identity or access is unresolved. The component clears the drawing and text together, releases the object URL on exit and keeps zoom and description controls local to that view. It has no registered route or data source. The host remains responsible for authorization and for preventing grading of incomplete items.

Place drawing-dependent controls inside `AssessmentDrawing`. They appear only after decoding succeeds and disappear if the display fails. A 15-second stall during loading or decoding offers a retry. Keep the attempt timer and any draft outside the keyed subtree so retrying the drawing never resets the attempt.

## Formula sheets in the offline reader

Use `fourthClassLessons` for 4A and 4B. For other papers, pass the matching verified sheet to `sectionLessons` alongside the topics when one exists. Paper 1B1 has no sheet. Verify the package digest and paper version before adapting the files. The reader groups each entry once under its syllabus section, including entries that span several subtopics. It preserves units, guidance, examples and common errors in the formula note. Omitting the sheet still supports a notes-only review.

## Fixed practice previews

The offline server adapter `practiceCatalog` expects one complete multiple-choice paper. Include the 4A pilot exactly once. Verify the package digests, the independently retained drawing index, images and ordered preview IDs before binding them to one immutable release version. It checks the 15 pinned places against the stable topic selection and rejects a changed list. Filtering, retrying or reordering the source cannot replenish a preview.

The host must authenticate and authorize each operation and supply a fresh Canadian grant. The catalog holds no account records and cannot authenticate a caller. Keep source material, preview IDs and marking data on the server. Send only the authorized output of `list` to practice. Resolve a required drawing with `drawing`, using `BoilerDrawing` for 4A and `AssessmentDrawing` for figures. Check each submitted selection with `forGrading` in the same authorized operation as the existing grader. Preserve the option order.

Use `practiceKeys` with an opaque account key, paper, release version and current access mode. Key the mounted practice subtree by `mount`, load progress by `saved` and use `quick10` as the Quick 10 storage key. Clear the view while checking access. Drop stale responses, filters and active state whenever the scope changes, including paid to preview. Remove the departing account's practice checkpoints from both sessionStorage and localStorage on sign-out.

This adapter has no public route. The shared study validator still expects complete course material. Before enabling a preview, provide a separate scoped binding and a drawing slot that keeps controls unavailable until the required drawing is ready. Keep full-source validation intact.

For individual written practice use `writtenPracticeCatalog` with the verified practice slots, prompt-only source and corresponding ordered pins. It checks all 19 positions, syllabus coverage and 20 marks per problem before returning any rows. A preview has 15 positions. The response carries only the prompt, topic and part requirements. Leave incomplete papers unavailable. This read path is separate from timed seven-problem offers, attempt storage and post-submission guides.

### Saved practice (standalone)

Use `practiceCatalog(...).bookmarks(mapping)` only with a verified bank key,
release mapping and independent cumulative history. Keep retired numbers in
history. Never derive a dashboard number from an ID suffix, list order or a
database row offset. Authenticate the account and refresh the Canadian grant
for each operation. Pass that account's dashboard rows to `read`. Apply the
explicit state returned by `set` for that same account and bank. The adapter
performs no database operations and grants no access.

Mount `PracticeBookmarks` with the currently displayed item ID, the verified
practice list and the active signed session. Withhold the control without a
confirmed item or grant. Quick 10 and retry rounds have their own positions, so
the standard session's saved position cannot identify their active item. The
shared driver needs to expose that item before placing these controls inside
it. Use an abortable read and an explicit save or remove. Retry reads back
the current state after a lost reply.

Pass the selection from `onReview` as a fixed snapshot to `BookmarkRound`.
Render the signed practice driver with its child session. Exit to the original
session on return. Standard review position and Quick 10 drafts are scoped by
account, paper, release, access and filter. Scores still use the base session.
Clear the entire scoped subtree on an identity or grant change. An empty
selection stays empty. No route, active bank, dashboard mutation or product
is registered here.

### Flashcards and matching games (standalone)

Call `useStudyProgress(scope, study)` in an authorized parent with the existing
study deck and rounds. Pass its `flashcards`, `game`, `onFlashcards` and
`onGame` to the shared tools through the course host. Use the returned `key`
for the mounted tools, display `warning` as an alert and use
`persistProgress={false}` to label this progress as tab-only. Keep these two
checkpoints separate from the practice snapshot so another tab cannot replace
them while saving an unrelated action.

Supply an opaque owner key, the paper, the immutable release version and the
verified access mode. The ordered IDs, sections and round boundaries identify
the meaning of each saved position. Change the release version whenever
content changes. Unmount while access is unresolved. Clear the departing
account's `pe:study:` entries from tab storage at sign-out. The host remains
responsible for access and release verification. This hook contains no deck
content and makes no requests.

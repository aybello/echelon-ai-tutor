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

Mount `WrittenPractice` with an owner-scoped host and rotate `scopeKey` whenever the learner, access scope or paper changes. The application does not mount it here. The test fixture is synthetic and memory-only. It is never a production fallback. The eventual host needs an authenticated, durable store with atomic writes of text and strokes, conflict detection, bounds checks, expiry reconciliation, and separate guide retrieval after submission. The device estimates remaining time. The host decides when to finalize. Save failures preserve the local draft until reconciliation within that tab. Closing a tab can discard unconfirmed edits. The score is a local self-assessment. The exercise does not imply any regulator collects sketches this way.

In the jurisdiction reference, choose a province and then an exam paper where national participation is established. The overview keeps local rules separate from study suggestions and unresolved details. Changing province clears the selected paper. Québec has a separate French overview without a national paper picker.

# Power engineering references

These standalone study references have no public route, registration, link from an existing course, storefront, access grant or server dependency. Keep them disconnected until the common private content path is available. The paper inventory describes planned coverage. It does not indicate availability or measure completed practice content.

## Review locally

Use a clean checkout with dependencies and Playwright Chromium installed. Run the isolated tests with Node 22.

```sh
env -i PATH="$PATH" HOME=/tmp NODE_ENV=test node --require ./scripts/test-safety.cjs ./node_modules/vitest/vitest.mjs run client/src/powerEngineering --maxWorkers=1 --minWorkers=1
```

The browser fixture renders `StudyTools` in memory with the network blocked. No content package is required. It covers pressure entry, phase boundaries, switching between the boiler and table, both Fourth Class papers and separate provincial rules. `BoilerDrawing` renders the natural-circulation diagram without the study commentary. The saturation curve supports 0–350 °C. Superheated steam uses absolute pressure up to 16000 kPa and temperature up to 800 °C. The interpolation example uses local IF97 rows and the displayed properties use the equations directly.

## Scope and sources

- [SOPEEC exam information](https://www.sopeec.org/exam-information/) and [Fourth Class syllabus](https://www.sopeec.org/media/b34fhmra/syllabusfourthclass.pdf) define topic scope. Practice allocations are an editorial choice. The numbering systems in 4A refer to the same sections.
- [IAPWS R7-97(2012)](https://iapws.org/documents/release/IF97-Rev) defines the water and steam properties and the check values. Calculations are for study. For plant decisions use site procedures and applicable engineering references.
- The jurisdiction entries include dated sources. Confirm uncertain rules with the regulator. Québec follows its own qualification system. Keep national enrolment separate.

## Content boundary and rollback

The pilot manifest describes a proposed review package. Its count and SHA-256 refer to the exact uncompressed bank file. Do not put packages, keys, review logs or screenshots of restricted material in this repository. Keep private inputs outside the checkout. The ignore rule is a secondary safeguard.

There is no importer in this change. Nothing should be loaded into a database from this branch. Future integration needs separate approval and a vetted server-only path. Validate the manifest and unique IDs in isolation, rehearse the approved import and ID-scoped rollback against a disposable database, and confirm Canadian access and preview limits before any release. Keep reserved material server-side. Leave the course unregistered to keep it off. Dropping this standalone change requires no data rollback.

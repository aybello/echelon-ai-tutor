# Public Water Supply Operator (treatment & distribution): review result (2026-12-10)

**Basis.** Illinois 35 Ill. Adm. Code Part 681 + general drinking water treatment and distribution practice + federal SDWA; no published per-topic weights.

## Counts

- 250 questions: 192 conceptual, 58 calculations.
- Difficulty: easy 61, medium 153, hard 36.
- Modules: Illinois water supply operator certification rules 18, Source water and water quality 18, Coagulation, flocculation, sedimentation and filtration 32, Disinfection and CT 28, Corrosion control, fluoridation, iron and manganese, softening 23, Distribution components, mains and storage 27, Pumping, pressure and hydraulics 27, Cross-connection control 13, Chemical feed and process control 21, Monitoring, regulations and reporting 17, Laboratory 13, Safety 13.
- Answer positions: A 62, B 62, C 63, D 63.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 17 (cue 14, ambiguous 2, distractor 1).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 3 items (109, 110, 208).
- Re-review of the rewritten items: 0 flags.
- Cue flags left as recorded: items 2, 13, 14, 66, 67, 68, 72, 84, 92, 93, 121, 122, 148, 165.

## Limits

- Covers the Illinois Public Water Supply Operator certification (35 Ill. Adm. Code Part 681), which combines treatment and distribution of community water supplies into one certificate (Illinois issues no separate distribution-only certificate). Organized by that framework plus general practice (read 2026-12-10).
- IEPA publishes class structures but not per-topic exam weights, so module sizes are chosen for coverage. No numeric passing score is stated in items.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.

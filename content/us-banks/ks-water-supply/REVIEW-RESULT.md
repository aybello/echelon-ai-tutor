# Kansas Water Supply Operator (Small, Class 1-4; treatment & distribution): review result (2026-12-10)

**Basis.** Kansas K.A.R. Article 28-16 (water supply) + general drinking water treatment and distribution practice + federal SDWA; no published per-topic weights.

## Counts

- 250 questions: 192 conceptual, 58 calculations.
- Difficulty: easy 61, medium 157, hard 32.
- Modules: Kansas operator certification rules 18, Source water and water quality 18, Coagulation, flocculation, sedimentation and filtration 32, Disinfection and CT 28, Corrosion control, iron, manganese and softening 23, Distribution components, mains and storage 27, Pumping, pressure and hydraulics 27, Cross-connection control 13, Chemical feed and process control 21, Monitoring, regulations and reporting 17, Laboratory 13, Safety 13.
- Answer positions: A 63, B 62, C 63, D 62.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 19 (cue 12, distractor 4, ambiguous 3).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 7 items (9, 16, 31, 109, 128, 144, 167).
- Re-review of the rewritten items: 2 flags (items 16, 128).
- Cue flags left as recorded: items 5, 6, 7, 10, 11, 26, 68, 124, 130, 135, 178, 183.

## Limits

- Covers Kansas water supply operators (Small, Class 1-4), a combined treatment-and-distribution certificate, under K.A.R. Article 28-16 plus general practice (read 2026-12-10). KDHE state exam.
- KDHE publishes class structures but not per-topic weights, so module sizes are chosen for coverage. No numeric passing score is stated in items.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.

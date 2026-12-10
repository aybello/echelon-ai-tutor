# Minnesota Waterworks Operator (Class A-E, treatment & distribution): review result (2026-12-10)

**Basis.** Minnesota MDH waterworks operator framework + general drinking water treatment and distribution practice + federal SDWA; no published per-topic weights.

## Counts

- 250 questions: 192 conceptual, 58 calculations.
- Difficulty: easy 60, medium 154, hard 36.
- Modules: Minnesota waterworks operator certification rules 18, Source water and water quality 18, Coagulation, flocculation, sedimentation and filtration 32, Disinfection and CT 28, Corrosion control, iron, manganese and softening 23, Distribution components, mains and storage 27, Pumping, pressure and hydraulics 27, Cross-connection control 13, Chemical feed and process control 21, Monitoring, regulations and reporting 17, Laboratory 13, Safety 13.
- Answer positions: A 62, B 63, C 62, D 63.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 19 (cue 10, distractor 6, ambiguous 2, factual 1).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 9 items (46, 69, 97, 109, 114, 126, 132, 209, 226).
- Re-review of the rewritten items: 2 flags (items 69, 132).
- Cue flags left as recorded: items 7, 23, 41, 77, 84, 94, 113, 120, 162, 168.

## Limits

- Covers Minnesota waterworks operators (MDH Class A-E), a combined treatment-and-distribution certificate, plus general practice (read 2026-12-10). MDH state exam.
- MDH publishes class structures but not per-topic weights, so module sizes are chosen for coverage. No numeric passing score is stated in items.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.

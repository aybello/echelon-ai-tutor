# Delaware Water Treatment Operator (base license + treatment endorsements) (practice bank): review result (2026-12-10)

**Basis.** 16 DE Admin. Code 4463 base license + treatment endorsement outline + general drinking water treatment practice + federal SDWA; no published weights.

## Counts

- 250 questions: 177 conceptual, 73 calculations.
- Difficulty: easy 54, medium 157, hard 39.
- Modules: Delaware licensing and endorsements 24, Disinfection endorsement 38, Chemical feed endorsement 34, Filtration endorsement 37, Surface water operations (coagulation to sedimentation) 39, Other specified treatment (aeration, dechlorination, membranes) 19, Water quality, sampling and regulations 21, Safety 13, Treatment math 25.
- Answer positions: A 63, B 63, C 62, D 62.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 16 (cue 13, distractor 2, ambiguous 1).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 3 items (25, 97, 112).
- Re-review of the rewritten items: 0 flags.
- Cue flags left as recorded: items 9, 12, 15, 18, 20, 35, 60, 101, 130, 146, 150, 152, 155.

## Limits

- Covers the Delaware base water license plus treatment endorsements, organized by the 16 DE Admin. Code 4463 endorsement topic outline (disinfection, chemical feed, filtration, surface water operations, other specified treatment) plus general treatment practice (read 2026-12-10).
- DHSS publishes the endorsement outline but no per-topic exam weights, so module sizes are chosen for coverage. No numeric passing score or exact question counts are stated in items.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.

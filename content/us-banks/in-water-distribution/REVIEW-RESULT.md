# Indiana Water Distribution System Operator (DSS/DSM/DSL): review result (2026-12-10)

**Basis.** Indiana 327 IAC 8-12 + general distribution practice + federal SDWA; no published per-topic weights.

## Counts

- 250 questions: 202 conceptual, 48 calculations.
- Difficulty: easy 63, medium 155, hard 32.
- Modules: Indiana drinking water operator certification rules 22, Distribution system components and hydraulics 30, Mains, pipe and installation 32, Valves and hydrants 22, Storage facilities 28, Pumping and pressure 32, Disinfection and water quality in distribution 28, Backflow and cross-connection control 20, Sampling, corrosion and regulations 20, Safety 16.
- Answer positions: A 62, B 62, C 63, D 63.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 20 of 21.
- Unplanted flags: 33 (cue 24, ambiguous 7, distractor 2).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 9 items (38, 95, 98, 128, 143, 175, 202, 215, 219).
- Re-review of the rewritten items: 1 flags (items 98).
- Cue flags left as recorded: items 2, 11, 13, 15, 18, 19, 36, 41, 64, 81, 82, 84, 92, 93, 94, 101, 107, 129, 130, 160, 162, 167, 172, 188.

## Limits

- Covers Indiana water distribution system operators (DSS/DSM/DSL) under 327 IAC 8-12 plus general practice (read 2026-12-10). IDEM state exam.
- IDEM publishes grade structures but not per-topic weights, so module sizes are chosen for coverage. No numeric passing score is stated in items.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.

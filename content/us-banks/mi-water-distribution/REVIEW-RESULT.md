# Water Distribution Operator: review result (2026-12-10)

**Basis.** Michigan 1976 PA 399 + general distribution practice + federal SDWA; no published per-topic weights.

## Counts

- 250 questions: 202 conceptual, 48 calculations.
- Difficulty: easy 61, medium 152, hard 37.
- Modules: Michigan drinking water operator certification rules 22, Distribution system components and hydraulics 30, Mains, pipe and installation 32, Valves and hydrants 22, Storage facilities 28, Pumping and pressure 32, Disinfection and water quality in distribution 28, Backflow and cross-connection control 20, Sampling, corrosion and regulations 20, Safety 16.
- Answer positions: A 63, B 63, C 62, D 62.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 15 (cue 13, ambiguous 2).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 2 items (126, 203).
- Re-review of the rewritten items: 0 flags.
- Cue flags left as recorded: items 9, 13, 15, 30, 31, 58, 63, 96, 106, 166, 186, 191, 199.

## Limits

- Covers Michigan water distribution operators under the Safe Drinking Water Act (1976 PA 399) plus general practice (read 2026-12-10).
- EGLE publishes class structures but not per-topic exam weights, so module sizes are chosen for coverage. No numeric passing score is stated in items.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.

# Water Distribution Operator: review result (2026-12-10)

**Basis.** New York 10 NYCRR Subpart 5-4 + general distribution practice + federal SDWA; no published per-topic weights.

## Counts

- 250 questions: 202 conceptual, 48 calculations.
- Difficulty: easy 63, medium 154, hard 33.
- Modules: New York water operator certification rules 22, Distribution system components and hydraulics 30, Mains, pipe and installation 32, Valves and hydrants 22, Storage facilities 28, Pumping and pressure 32, Disinfection and water quality in distribution 28, Backflow and cross-connection control 20, Sampling, corrosion and regulations 20, Safety 16.
- Answer positions: A 63, B 62, C 62, D 63.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 20 of 21.
- Unplanted flags: 19 (cue 9, ambiguous 7, math 1, factual 1, distractor 1).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 10 items (12, 15, 22, 27, 46, 128, 192, 207, 229, 244).
- Re-review of the rewritten items: 0 flags.
- Cue flags left as recorded: items 61, 62, 66, 73, 84, 121, 136, 143, 152.

## Limits

- Covers New York water distribution operators under NYSDOH 10 NYCRR Subpart 5-4 plus general practice (read 2026-12-10).
- NYSDOH publishes grade structures but not per-topic exam weights, so module sizes are chosen for coverage. No numeric passing score is stated in items.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.

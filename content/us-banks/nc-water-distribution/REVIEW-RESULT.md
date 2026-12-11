# Water Distribution Operator: review result (2026-12-10)

**Basis.** North Carolina 15A NCAC 18D + 90A Art. 2 + general operator practice + federal SDWA; no published per-topic weights.

## Counts

- 250 questions: 202 conceptual, 48 calculations.
- Difficulty: easy 65, medium 150, hard 35.
- Modules: North Carolina operator certification rules 22, Distribution system components and hydraulics 30, Mains, pipe and installation 32, Valves and hydrants 22, Storage facilities 28, Pumping systems and pressure 32, Disinfection and water quality in distribution 28, Backflow and cross-connection control 20, Sampling, corrosion and regulations 20, Safety 16.
- Answer positions: A 63, B 62, C 62, D 63.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 15 (cue 11, ambiguous 3, factual 1).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 4 items (46, 126, 133, 145).
- Re-review of the rewritten items: 0 flags.
- Cue flags left as recorded: items 4, 10, 12, 29, 66, 72, 95, 127, 128, 155, 156.

## Limits

- Covers North Carolina water distribution operators, organized by the NC certification framework (15A NCAC 18D) plus general operator practice (read 2026-12-10).
- NC publishes Commission-approved study guides but not per-topic exam weights, so module sizes are chosen for coverage. No numeric passing score is stated in items. Not affiliated with or endorsed by NC DEQ.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.

# Water Distribution Operator: review result (2026-12-10)

**Basis.** West Virginia W. Va. Code 16-1-9G + general practice + federal SDWA; no published per-topic weights.

## Counts

- 250 questions: 202 conceptual, 48 calculations.
- Difficulty: easy 61, medium 156, hard 33.
- Modules: West Virginia operator certification rules 22, Distribution system components and hydraulics 30, Mains, pipe and installation 32, Valves and hydrants 22, Storage facilities 28, Pumping and pressure 32, Disinfection and water quality in distribution 28, Backflow and cross-connection control 20, Sampling, corrosion and regulations 20, Safety 16.
- Answer positions: A 63, B 62, C 62, D 63.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 20 of 21.
- Unplanted flags: 20 (cue 10, ambiguous 9, factual 1).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 0 items.
- Substantive flags not rewritten (no valid rewrite produced): items 25, 56, 81, 83, 145, 150, 156, 230, 231, 232.
- Cue flags left as recorded: items 5, 48, 55, 58, 127, 148, 149, 160, 172, 173.

## Limits

- Covers West Virginia water distribution operators under W. Va. Code 16-1-9G plus general practice (read 2026-12-10). WV administers its own certification exam.
- WV publishes certification levels but not per-topic weights, so module sizes are chosen for coverage. No numeric passing score is stated in items.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.

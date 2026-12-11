# North Dakota Wastewater Collection System Operator: review result (2026-12-10)

**Basis.** North Dakota NDAC Article 33.1-19 + general practice + federal CWA; no published per-topic weights.

## Counts

- 250 questions: 206 conceptual, 44 calculations.
- Difficulty: easy 67, medium 153, hard 30.
- Modules: North Dakota operator certification rules 18, Collection system components and pipe materials 26, Gravity sewers, slope and flow 28, Manholes and appurtenances 16, Lift stations and pumps 34, Force mains 18, Cleaning and maintenance 22, Inspection, CCTV and condition assessment 18, Infiltration and inflow 18, Odor, corrosion and hydrogen sulfide control 18, Safety and confined space 21, Administration, records and regulations 13.
- Answer positions: A 62, B 63, C 62, D 63.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 20 of 21.
- Unplanted flags: 22 (cue 15, ambiguous 5, factual 1, distractor 1).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 7 items (53, 77, 80, 88, 108, 121, 217).
- Re-review of the rewritten items: 3 flags (items 77, 88, 108).
- Cue flags left as recorded: items 4, 5, 6, 62, 65, 82, 98, 103, 104, 138, 157, 160, 163, 167, 179.

## Limits

- Covers North Dakota wastewater collection system operators (five classes) under NDAC Article 33.1-19 plus general practice (read 2026-12-10). ND DEQ state exam.
- DEQ publishes class structures but not per-topic weights, so module sizes are chosen for coverage. No numeric passing score is stated in items.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.

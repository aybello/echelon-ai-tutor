# Oklahoma Wastewater Collection Technician: review result (2026-12-10)

**Basis.** Oklahoma OAC Title 252 Chapter 710 + general practice + federal CWA; no published per-topic weights.

## Counts

- 250 questions: 206 conceptual, 44 calculations.
- Difficulty: easy 67, medium 152, hard 31.
- Modules: Oklahoma operator certification rules 18, Collection system components and pipe materials 26, Gravity sewers, slope and flow 28, Manholes and appurtenances 16, Lift stations and pumps 34, Force mains 18, Cleaning and maintenance 22, Inspection, CCTV and condition assessment 18, Infiltration and inflow 18, Odor, corrosion and hydrogen sulfide control 18, Safety and confined space 21, Administration, records and regulations 13.
- Answer positions: A 63, B 62, C 63, D 62.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 19 of 21.
- Unplanted flags: 21 (cue 15, ambiguous 3, distractor 2, factual 1).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 6 items (40, 92, 103, 104, 191, 222).
- Re-review of the rewritten items: 1 flags (items 103).
- Cue flags left as recorded: items 2, 6, 14, 28, 29, 38, 78, 80, 101, 102, 152, 161, 162, 183, 205.

## Limits

- Covers Oklahoma wastewater collection technicians under OAC Title 252 Chapter 710 plus general practice (read 2026-12-10). OK DEQ state exam.
- DEQ publishes study guides but not per-topic weights, so module sizes are chosen for coverage. No numeric passing score is stated in items.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.

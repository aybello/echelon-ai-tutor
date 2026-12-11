# WPI/ABC Wastewater Collection Operator (multi-state reference): review result (2026-12-10)

**Basis.** WPI/ABC Wastewater Collection Need-to-Know Criteria + general collection practice + federal CWA.

## Counts

- 250 questions: 206 conceptual, 44 calculations.
- Difficulty: easy 67, medium 154, hard 29.
- Modules: WPI/ABC program overview 15, Collection system components and pipe materials 27, Gravity sewers, slope and flow 28, Manholes and appurtenances 16, Lift stations and pumps 34, Force mains 18, Cleaning and maintenance 22, Inspection, CCTV and condition assessment 18, Infiltration and inflow 18, Odor, corrosion and hydrogen sulfide control 18, Safety and confined space 22, Administration and records 14.
- Answer positions: A 62, B 62, C 63, D 63.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 20 of 21.
- Unplanted flags: 26 (cue 23, distractor 2, ambiguous 1).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 3 items (45, 53, 54).
- Re-review of the rewritten items: 0 flags.
- Cue flags left as recorded: items 5, 31, 33, 61, 62, 65, 69, 74, 77, 78, 84, 112, 113, 128, 141, 157, 159, 162, 165, 170, 173, 182, 213.

## Limits

- Multi-state reference bank aligned to the WPI/ABC wastewater collection Need-to-Know task domains and general operator practice (read 2026-12-10). It contains no state-specific rules; adopting states add their own licensing rules and (via the WPI Program-Specific Module) up to 10-20 local questions.
- Module sizes follow the WPI/ABC task domains; no numeric passing score is stated in items. Not affiliated with or endorsed by Water Professionals International.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.

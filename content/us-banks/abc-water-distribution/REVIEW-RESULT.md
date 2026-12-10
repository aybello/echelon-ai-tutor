# WPI/ABC Water Distribution Operator (multi-state reference): review result (2026-12-10)

**Basis.** WPI/ABC Water Distribution Need-to-Know Criteria + general distribution practice + federal SDWA.

## Counts

- 250 questions: 200 conceptual, 50 calculations.
- Difficulty: easy 62, medium 155, hard 33.
- Modules: WPI/ABC program overview 18, Distribution system components and hydraulics 30, Mains, pipe and installation 32, Valves and hydrants 22, Storage facilities 28, Pumping and pressure 34, Disinfection and water quality in distribution 30, Backflow and cross-connection control 20, Sampling, corrosion and regulations 20, Safety 16.
- Answer positions: A 63, B 62, C 63, D 62.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 21 (cue 17, distractor 3, ambiguous 1).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 4 items (36, 37, 183, 229).
- Re-review of the rewritten items: 0 flags.
- Cue flags left as recorded: items 6, 19, 20, 47, 49, 55, 56, 60, 67, 100, 141, 159, 161, 184, 188, 190, 192.

## Limits

- Multi-state reference bank aligned to the WPI/ABC water distribution Need-to-Know task domains and general operator practice (read 2026-12-10). It contains no state-specific rules; adopting states add their own licensing rules and (via the WPI Program-Specific Module) up to 10-20 local questions.
- Module sizes follow the WPI/ABC task domains; no numeric passing score is stated in items. Not affiliated with or endorsed by Water Professionals International.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.

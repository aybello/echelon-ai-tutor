# Water Distribution Operator (Class I-II): review result (2026-12-10)

**Basis.** Ohio OAC 3745-7 + WPI/ABC Need-to-Know Criteria (water distribution) + general operator practice.

## Counts

- 250 questions: 200 conceptual, 50 calculations.
- Difficulty: easy 63, medium 156, hard 31.
- Modules: Ohio operator certification rules 22, Distribution system components 26, Mains, pipe and installation 32, Valves and hydrants 22, Storage 28, Pumps and pressure 34, Disinfection and water quality in distribution 31, Cross-connection control 21, Sampling, corrosion and regulations 19, Safety 15.
- Answer positions: A 63, B 62, C 63, D 62.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 23 (cue 15, ambiguous 6, distractor 1, factual 1).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 8 items (17, 34, 95, 98, 151, 209, 227, 236).
- Re-review of the rewritten items: 1 flags (items 98).
- Cue flags left as recorded: items 19, 25, 40, 41, 42, 64, 88, 91, 128, 155, 172, 182, 186, 197, 200.

## Limits

- Covers Ohio water distribution (Class I-II) operators, aligned to the WPI/ABC Need-to-Know task domains and Ohio Admin. Code Chapter 3745-7 (read 2026-12-10). Ohio administers the standardized WPI/ABC exam (100 scored multiple-choice questions, 180 minutes).
- Module sizes follow the WPI/ABC task domains and general practice; no numeric passing score is stated in items. Not affiliated with WPI/ABC or Ohio EPA.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.

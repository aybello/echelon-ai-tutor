# New Mexico Water Supply Operator (practice bank): review result (2026-12-10)

**Basis.** New Mexico 20.7.4 NMAC Water Supply Need-to-Know criteria (WS1/WS2 guidebooks) + general drinking water treatment practice + federal SDWA.

## Counts

- 250 questions: 190 conceptual, 60 calculations.
- Difficulty: easy 61, medium 156, hard 33.
- Modules: New Mexico operator certification rules 19, General water supply operation 29, Wells and source water production 27, Disinfection 31, Chemical stabilization and corrosion control 21, Fluoridation 15, Aeration, filtration and iron/manganese removal 26, Mechanical systems and pumps 24, Storage 16, Cross-connection control 10, Taste and odor control 6, Sampling, reporting and regulations 14, Safety 12.
- Answer positions: A 63, B 63, C 62, D 62.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 20 of 21.
- Unplanted flags: 22 (cue 11, distractor 6, ambiguous 3, factual 2).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 11 items (43, 64, 80, 88, 100, 101, 111, 134, 138, 188, 202).
- Re-review of the rewritten items: 0 flags.
- Cue flags left as recorded: items 9, 10, 16, 17, 42, 67, 115, 133, 161, 173, 174.

## Limits

- Covers New Mexico Water Supply (water treatment) operation, organized by the NMED 20.7.4 NMAC Need-to-Know content areas, weighted toward the WS1/WS2 guidebooks (read 2026-12-10). Higher WS levels are not separately targeted.
- NMED publishes content-area outlines; module sizes follow them where published and are chosen for coverage otherwise. No numeric passing score is stated in items.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.

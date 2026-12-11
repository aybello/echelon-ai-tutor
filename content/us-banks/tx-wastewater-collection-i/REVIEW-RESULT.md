# Texas Wastewater Collection System Operator, Class I (practice bank): review result (2026-12-10)

**Basis.** TCEQ wastewater collection need-to-know criteria, Class I (page modified 2026-03-17, snapshot 2026-12-10); no published weights.

## Counts

- 250 questions: 190 conceptual, 60 calculations.
- Difficulty: easy 71, medium 145, hard 34.
- Modules: Statutes and rules 12, Design criteria 14, Wastewater characteristics 18, Wastewater treatment 10, Safety 20, Traffic control devices 12, Collection system facilities 18, System construction 16, System inspection 16, System operation 26, Pumping 22, Equipment maintenance 14, Management 6, General information 6, Math problems 40.
- Answer positions: A 62, B 63, C 62, D 63.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 20 of 21.
- Unplanted flags: 24 (cue 20, distractor 3, ambiguous 1).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 4 items (14, 19, 128, 153).
- Re-review of the rewritten items: 2 flags (items 19, 153).
- Cue flags left as recorded: items 47, 51, 53, 74, 75, 96, 100, 103, 107, 114, 120, 124, 146, 155, 161, 165, 187, 188, 189, 190.

## Limits

- Organized by the 15 TCEQ wastewater collection need-to-know categories for this class and the lower-class criteria it builds on (page snapshot retrieved 2026-12-10, last modified 2026-03-17). TCEQ publishes categories, not weights, so module sizes are chosen for coverage.
- Design Criteria items test awareness of TCEQ Design Criteria for Sewerage Systems (30 TAC Chapter 217), which was not read; no specific numeric 217 values are stated.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.

# Texas Wastewater Collection System Operator, Class II (practice bank): review result (2026-12-10)

**Basis.** TCEQ wastewater collection need-to-know criteria, Class II (page modified 2026-03-17, snapshot 2026-12-10); no published weights.

## Counts

- 250 questions: 190 conceptual, 60 calculations.
- Difficulty: easy 49, medium 158, hard 43.
- Modules: Statutes and rules 12, Design criteria 14, Wastewater characteristics 18, Wastewater treatment 10, Safety 18, Traffic control devices 12, Collection system facilities 18, System construction 16, System inspection 16, System operation 26, Pumping 22, Equipment maintenance 14, Management 8, General information 6, Math problems 40.
- Answer positions: A 63, B 63, C 62, D 62.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 19 (cue 15, ambiguous 4).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 3 items (140, 146, 228).
- Re-review of the rewritten items: 0 flags.
- Substantive flags not rewritten (no valid rewrite produced): items 178.
- Cue flags left as recorded: items 9, 13, 39, 73, 79, 80, 97, 100, 101, 119, 124, 126, 129, 152, 184.

## Limits

- Organized by the 15 TCEQ wastewater collection need-to-know categories for this class and the lower-class criteria it builds on (page snapshot retrieved 2026-12-10, last modified 2026-03-17). TCEQ publishes categories, not weights, so module sizes are chosen for coverage.
- Design Criteria items test awareness of TCEQ Design Criteria for Sewerage Systems (30 TAC Chapter 217), which was not read; no specific numeric 217 values are stated.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.

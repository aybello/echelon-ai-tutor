# Texas Class B Surface Water Operator (practice bank): review result (2026-12-10)

**Basis.** TCEQ need-to-know criteria for Class B Surface Water plus Class C Surface Water (page modified 2026-07-02, snapshot 2026-12-10); no published weights.

## Counts

- 250 questions: 175 conceptual, 75 calculations.
- Difficulty: easy 46, medium 154, hard 50.
- Modules: Rules and regulations 16, Safety 16, General 25, Production and treatment 48, Laboratory 32, Storage and distribution 16, Disinfection 30, Lower-class foundations 22, Math 45.
- Answer positions: A 62, B 63, C 63, D 62.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 9 (ambiguous 4, cue 4, distractor 1).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 0 items.
- Substantive flags not rewritten (no valid rewrite produced): items 25, 30, 52, 132, 235.
- Cue flags left as recorded: items 3, 36, 154, 202.

## Limits

- Organized by the TCEQ need-to-know subjects for this license class and the lower-class criteria it builds on (page snapshots retrieved 2026-12-10, last modified 2026-07-02). TCEQ publishes subjects, not weights, so module sizes are chosen for coverage.
- Rule items use only the 30 TAC chapters and the Texas Health and Safety Code chapter named in the TCEQ criteria; no numeric 30 TAC Chapter 290 values beyond those are stated. 30 TAC Chapter 217 design criteria were not read.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.

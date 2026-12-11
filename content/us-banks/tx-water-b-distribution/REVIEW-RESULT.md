# Texas Class B Water Distribution Operator (practice bank): review result (2026-12-10)

**Basis.** TCEQ need-to-know criteria for Class B Water Distribution plus Class C Water Distribution (page modified 2026-07-02, snapshot 2026-12-10); no published weights.

## Counts

- 250 questions: 175 conceptual, 75 calculations.
- Difficulty: easy 47, medium 153, hard 50.
- Modules: Rules and regulations 18, Safety 20, General 15, Laboratory 35, Storage and distribution 55, Disinfection 37, Lower-class foundations 25, Math 45.
- Answer positions: A 62, B 63, C 63, D 62.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 14 (cue 7, ambiguous 7).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 7 items (1, 47, 75, 120, 123, 135, 218).
- Re-review of the rewritten items: 0 flags.
- Cue flags left as recorded: items 7, 64, 68, 113, 114, 141, 156.

## Limits

- Organized by the TCEQ need-to-know subjects for this license class and the lower-class criteria it builds on (page snapshots retrieved 2026-12-10, last modified 2026-07-02). TCEQ publishes subjects, not weights, so module sizes are chosen for coverage.
- Rule items use only the 30 TAC chapters and the Texas Health and Safety Code chapter named in the TCEQ criteria; no numeric 30 TAC Chapter 290 values beyond those are stated. 30 TAC Chapter 217 design criteria were not read.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.

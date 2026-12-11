# Texas Class C Surface Water Operator (practice bank): review result (2026-12-10)

**Basis.** TCEQ need-to-know criteria for Class C Surface Water plus Class D (page modified 2026-07-02, snapshot 2026-12-10); no published weights.

## Counts

- 250 questions: 175 conceptual, 75 calculations.
- Difficulty: easy 55, medium 154, hard 41.
- Modules: Rules and regulations 18, Safety 18, General 30, Production and treatment 70, Storage and distribution 20, Disinfection 36, Lower-class foundations 10, Math 48.
- Answer positions: A 63, B 62, C 62, D 63.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 20 (cue 16, ambiguous 2, distractor 1, factual 1).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 4 items (41, 79, 114, 117).
- Re-review of the rewritten items: 1 flags (items 114).
- Cue flags left as recorded: items 10, 26, 61, 75, 81, 83, 95, 124, 126, 130, 146, 148, 153, 154, 161, 169.

## Limits

- Organized by the TCEQ need-to-know subjects for this license class and the lower-class criteria it builds on (page snapshots retrieved 2026-12-10, last modified 2026-07-02). TCEQ publishes subjects, not weights, so module sizes are chosen for coverage.
- Rule items use only the 30 TAC chapters and the Texas Health and Safety Code chapter named in the TCEQ criteria; no numeric 30 TAC Chapter 290 values beyond those are stated. 30 TAC Chapter 217 design criteria were not read.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.

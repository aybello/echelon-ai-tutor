# Texas Class B Groundwater Operator (practice bank): review result (2026-12-10)

**Basis.** TCEQ need-to-know criteria for Class B Groundwater plus Class C Groundwater (page modified 2026-07-02, snapshot 2026-12-10); no published weights.

## Counts

- 250 questions: 175 conceptual, 75 calculations.
- Difficulty: easy 47, medium 153, hard 50.
- Modules: Rules and regulations 16, Safety 18, General 25, Production and treatment 40, Laboratory 32, Storage and distribution 18, Disinfection 32, Lower-class foundations 24, Math 45.
- Answer positions: A 63, B 62, C 63, D 62.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 15 (cue 11, ambiguous 2, distractor 2).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 4 items (23, 96, 127, 174).
- Re-review of the rewritten items: 0 flags.
- Cue flags left as recorded: items 4, 5, 12, 17, 73, 107, 123, 168, 170, 173, 175.

## Limits

- Organized by the TCEQ need-to-know subjects for this license class and the lower-class criteria it builds on (page snapshots retrieved 2026-12-10, last modified 2026-07-02). TCEQ publishes subjects, not weights, so module sizes are chosen for coverage.
- Rule items use only the 30 TAC chapters and the Texas Health and Safety Code chapter named in the TCEQ criteria; no numeric 30 TAC Chapter 290 values beyond those are stated. 30 TAC Chapter 217 design criteria were not read.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.

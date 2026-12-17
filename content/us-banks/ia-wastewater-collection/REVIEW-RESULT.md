# Iowa Wastewater Collection Operator (IAWEA Grades 1-4): review result (2026-12-17)

**Basis.** IAWEA voluntary collection program page + general collection system practice, the federal Clean Water Act and OSHA safety rules; no published per-topic weights.

## Counts

- 250 questions: 187 conceptual, 63 calculations.
- Difficulty: easy 109, medium 125, hard 16.
- Modules: Iowa collection certification 7, Collection system basics 69, Pipe materials and construction 20, Inspection and maintenance 23, Inflow and infiltration 20, Lift stations 42, Odor and corrosion control 15, Safety 17, Regulations and programs 20, Rehabilitation 8, Collection operations 9.
- Answer positions: A 63, B 62, C 62, D 63.
- Answer-length cues: correct answer longest in 29% of conceptual items, shortest in 6% (limit 35% each).

## How it was written

- Written by Claude (Anthropic) by hand. No other AI model was used.
- The first module ("Iowa collection certification", 7 items) is specific to this state. Its items use only facts recorded from official sources in `shared/usExamResearch.ts` (retrieved 2026-10-04). Nothing was added beyond those recorded facts.
- The remaining 180 conceptual items and all 63 calculations come from a shared general collection pool. The same general items (with small trims) are reused in the collection banks for Colorado, Iowa, Mississippi, Missouri and Vermont, so a learner who buys two of these states' banks in the same stream will see overlapping general questions.
- Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression. The build also checks that all four options differ after rounding, so no distractor can equal the answer.

## Limits

- **Not independently reviewed.** No second model and no human subject-matter expert has reviewed these items. Earlier state banks had an independent model review pass; this one has not. A human review is recommended before sale.
- This is independent practice, not a matched exam course. IAWEA links an ABC collection guide but does not state which standardized class matches each IAWEA grade, so this bank is independent practice, not a matched exam course. Not affiliated with or endorsed by IAWEA or Iowa DNR.
- No per-topic exam weights are published, so module sizes are chosen for coverage. No passing score is stated in items.
- Not imported, activated, priced or published. Not wired into the app: adding it to the state practice list would put it in the owner-authorized sales cohort, which needs the owner's go-ahead and a content import first.

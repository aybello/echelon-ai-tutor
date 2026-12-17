# Iowa Water Treatment Operator (Grades I-IV): review result (2026-12-17)

**Basis.** Iowa certification framework (Iowa DNR pages, IAC 567 Chapter 81) + general drinking water treatment practice and the federal Safe Drinking Water Act; no published per-topic weights.

## Counts

- 250 questions: 192 conceptual, 58 calculations.
- Difficulty: easy 56, medium 131, hard 63.
- Modules: Iowa operator certification rules 12, Source water and water quality 21, Coagulation, flocculation and sedimentation 25, Filtration 25, Disinfection and CT 34, Corrosion control, iron, manganese and softening 20, Pumping and hydraulics 25, Chemical feed and process control 23, Monitoring, regulations and reporting 22, Laboratory 17, Safety 17, Treatment plant operations 9.
- Answer positions: A 63, B 63, C 62, D 62.
- Answer-length cues: correct answer longest in 23% of conceptual items, shortest in 7% (limit 35% each).

## How it was written

- Written by Claude (Anthropic) by hand. No other AI model was used.
- The first module ("Iowa operator certification rules", 12 items) is specific to this state. Its items use only facts recorded from official sources in `shared/usExamResearch.ts` (retrieved 2026-10-04). Nothing was added beyond those recorded facts.
- The remaining 180 conceptual items and all 58 calculations come from a shared general water treatment pool. The same general items (with small trims) are reused in the water treatment banks for Colorado, Iowa, Mississippi, Missouri and Vermont, so a learner who buys two of these states' banks in the same stream will see overlapping general questions.
- Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression. The build also checks that all four options differ after rounding, so no distractor can equal the answer.

## Limits

- **Not independently reviewed.** No second model and no human subject-matter expert has reviewed these items. Earlier state banks had an independent model review pass; this one has not. A human review is recommended before sale.
- This is independent practice, not a matched exam course. Iowa links WPI and ABC study material but no official source confirms which standardized exam class matches each Iowa grade, so this bank is independent practice, not a matched exam course. Not affiliated with or endorsed by Iowa DNR.
- No per-topic exam weights are published, so module sizes are chosen for coverage. No passing score is stated in items.
- Not imported, activated, priced or published. Not wired into the app: adding it to the state practice list would put it in the owner-authorized sales cohort, which needs the owner's go-ahead and a content import first.

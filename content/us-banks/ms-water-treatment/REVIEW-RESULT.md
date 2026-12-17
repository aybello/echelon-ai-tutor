# Mississippi Water Treatment Operator (Classes D-A): review result (2026-12-17)

**Basis.** Mississippi certification framework (MSDH pages and rules) + general drinking water treatment practice and the federal Safe Drinking Water Act; no published per-topic weights.

## Counts

- 250 questions: 192 conceptual, 58 calculations.
- Difficulty: easy 54, medium 131, hard 65.
- Modules: Mississippi operator certification rules 11, Source water and water quality 21, Coagulation, flocculation and sedimentation 25, Filtration 25, Disinfection and CT 34, Corrosion control, iron, manganese and softening 21, Pumping and hydraulics 25, Chemical feed and process control 22, Monitoring, regulations and reporting 23, Laboratory 17, Safety 17, Treatment plant operations 9.
- Answer positions: A 63, B 63, C 62, D 62.
- Answer-length cues: correct answer longest in 22% of conceptual items, shortest in 7% (limit 35% each).

## How it was written

- Written by Claude (Anthropic) by hand. No other AI model was used.
- The first module ("Mississippi operator certification rules", 11 items) is specific to this state. Its items use only facts recorded from official sources in `shared/usExamResearch.ts` (retrieved 2026-10-04). Nothing was added beyond those recorded facts.
- The remaining 181 conceptual items and all 58 calculations come from a shared general water treatment pool. The same general items (with small trims) are reused in the water treatment banks for Colorado, Iowa, Mississippi, Missouri and Vermont, so a learner who buys two of these states' banks in the same stream will see overlapping general questions.
- Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression. The build also checks that all four options differ after rounding, so no distractor can equal the answer.

## Limits

- **Not independently reviewed.** No second model and no human subject-matter expert has reviewed these items. Earlier state banks had an independent model review pass; this one has not. A human review is recommended before sale.
- This is independent practice, not a matched exam course. The MSDH Bureau of Public Water Supply prepares its own written exams and no WPI class equivalence is published, so this bank is independent practice for the general knowledge those exams draw on, not a copy of the state exam. Not affiliated with or endorsed by MSDH.
- No per-topic exam weights are published, so module sizes are chosen for coverage. No passing score is stated in items.
- Not imported, activated, priced or published. Not wired into the app: adding it to the state practice list would put it in the owner-authorized sales cohort, which needs the owner's go-ahead and a content import first.

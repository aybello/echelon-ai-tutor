# Colorado Water Treatment Operator (Classes D-A): review result (2026-12-17)

**Basis.** Colorado certification framework (CDPHE/CCWP pages) + general drinking water treatment practice + federal SDWA; no published per-topic weights.

## Counts

- 250 questions: 192 conceptual, 58 calculations.
- Difficulty: easy 57, medium 128, hard 65.
- Modules: Colorado operator certification rules 16, Source water and water quality 21, Coagulation, flocculation and sedimentation 26, Filtration 25, Disinfection and CT 35, Corrosion control, iron, manganese and softening 21, Pumping and hydraulics 25, Chemical feed and process control 23, Monitoring, regulations and reporting 23, Laboratory 17, Safety 18.
- Answer positions: A 62, B 63, C 63, D 62.
- Answer-length cues: correct answer longest in 22% of conceptual items, shortest in 6% (limit 35% each).

## How it was written

- Written by Claude (Anthropic) by hand. No other AI model was used.
- The first module ("Colorado operator certification rules", 16 items) is specific to this state. Its items use only facts recorded from official sources in `shared/usExamResearch.ts` (retrieved 2026-10-04). Nothing was added beyond those recorded facts.
- The remaining 176 conceptual items and all 58 calculations come from a shared general water treatment pool. The same general items (with small trims) are reused in the water treatment banks for Colorado, Iowa, Mississippi, Missouri and Vermont, so a learner who buys two of these states' banks in the same stream will see overlapping general questions.
- Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression. The build also checks that all four options differ after rounding, so no distractor can equal the answer.

## Limits

- **Not independently reviewed.** No second model and no human subject-matter expert has reviewed these items. Earlier state banks had an independent model review pass; this one has not. A human review is recommended before sale.
- This is independent practice, not a matched exam course. Colorado states that ordinary certificate classes use WPI standardized sequential exams, with custom Class S and Class T exams. Colorado does not publish a class-by-class crosswalk to WPI levels, so this bank is independent practice, not a matched exam course. Not affiliated with or endorsed by the WWFOCB, CCWP or CDPHE.
- No per-topic exam weights are published, so module sizes are chosen for coverage. No passing score is stated in items.
- Not imported, activated, priced or published. Not wired into the app: adding it to the state practice list would put it in the owner-authorized sales cohort, which needs the owner's go-ahead and a content import first.

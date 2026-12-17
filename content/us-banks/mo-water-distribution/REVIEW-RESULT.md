# Missouri Water Distribution Operator (Distribution System 1-3): review result (2026-12-17)

**Basis.** Missouri certification framework (MoDNR pages) + general distribution system practice and the federal Safe Drinking Water Act; no published per-topic weights.

## Counts

- 250 questions: 190 conceptual, 60 calculations.
- Difficulty: easy 67, medium 131, hard 52.
- Modules: Missouri operator certification rules 9, Distribution system components and storage 29, Valves and hydrants 25, Main installation, repair and disinfection 30, Pumping, pressure and hydraulics 29, Cross-connection control 19, Water quality in the distribution system 29, Meters and services 21, Monitoring and regulations 23, Safety 26, Distribution operations 10.
- Answer positions: A 63, B 62, C 63, D 62.
- Answer-length cues: correct answer longest in 30% of conceptual items, shortest in 3% (limit 35% each).

## How it was written

- Written by Claude (Anthropic) by hand. No other AI model was used.
- The first module ("Missouri operator certification rules", 9 items) is specific to this state. Its items use only facts recorded from official sources in `shared/usExamResearch.ts` (retrieved 2026-10-04). Nothing was added beyond those recorded facts.
- The remaining 181 conceptual items and all 60 calculations come from a shared general distribution pool. The same general items (with small trims) are reused in the distribution banks for Colorado, Iowa, Mississippi, Missouri and Vermont, so a learner who buys two of these states' banks in the same stream will see overlapping general questions.
- Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression. The build also checks that all four options differ after rounding, so no distractor can equal the answer.

## Limits

- **Not independently reviewed.** No second model and no human subject-matter expert has reviewed these items. Earlier state banks had an independent model review pass; this one has not. A human review is recommended before sale.
- This is independent practice, not a matched exam course. MoDNR has announced WPI standardized exams from January 1, 2027, with Distribution System 1 mapped to WPI Class II (not Class I). Until then the current Missouri exam applies, so this bank is independent practice, not a matched exam course. Not affiliated with or endorsed by MoDNR.
- No per-topic exam weights are published, so module sizes are chosen for coverage. No passing score is stated in items.
- Not imported, activated, priced or published. Not wired into the app: adding it to the state practice list would put it in the owner-authorized sales cohort, which needs the owner's go-ahead and a content import first.

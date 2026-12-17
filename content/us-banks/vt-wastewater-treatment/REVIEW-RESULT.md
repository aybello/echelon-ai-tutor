# Vermont Wastewater Treatment Operator (Domestic I-V): review result (2026-12-17)

**Basis.** Vermont licensing framework (OPR pages and rules) + general wastewater treatment practice and the federal Clean Water Act; no published per-topic weights.

## Counts

- 250 questions: 189 conceptual, 61 calculations.
- Difficulty: easy 73, medium 131, hard 46.
- Modules: Vermont operator licensing rules 11, Wastewater characteristics 29, Preliminary and primary treatment 24, Activated sludge and secondary treatment 46, Lagoons and ponds 18, Disinfection 15, Solids handling and digestion 30, Pumps, equipment and maintenance 15, Laboratory and process control 14, Permits, regulations and reporting 15, Safety 16, Nutrient removal 8, Plant operations 9.
- Answer positions: A 62, B 63, C 62, D 63.
- Answer-length cues: correct answer longest in 21% of conceptual items, shortest in 4% (limit 35% each).

## How it was written

- Written by Claude (Anthropic) by hand. No other AI model was used.
- The first module ("Vermont operator licensing rules", 11 items) is specific to this state. Its items use only facts recorded from official sources in `shared/usExamResearch.ts` (retrieved 2026-10-04). Nothing was added beyond those recorded facts.
- The remaining 178 conceptual items and all 61 calculations come from a shared general wastewater treatment pool. The same general items (with small trims) are reused in the wastewater treatment banks for Colorado, Iowa, Mississippi, Missouri and Vermont, so a learner who buys two of these states' banks in the same stream will see overlapping general questions.
- Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression. The build also checks that all four options differ after rounding, so no distractor can equal the answer.

## Limits

- **Not independently reviewed.** No second model and no human subject-matter expert has reviewed these items. Earlier state banks had an independent model review pass; this one has not. A human review is recommended before sale.
- This is independent practice, not a matched exam course. The rules pair license grades with Grade 1 to 5 exams, but no reviewed source shows a WPI class match for any grade, so this bank is independent practice, not a matched exam course. Not affiliated with or endorsed by OPR or DEC.
- No per-topic exam weights are published, so module sizes are chosen for coverage. No passing score is stated in items.
- Not imported, activated, priced or published. Not wired into the app: adding it to the state practice list would put it in the owner-authorized sales cohort, which needs the owner's go-ahead and a content import first.

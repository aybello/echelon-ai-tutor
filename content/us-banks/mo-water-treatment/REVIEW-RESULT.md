# Missouri Water Treatment Operator (Drinking Water D-A): review result (2026-12-17)

**Basis.** Missouri certification framework (MoDNR pages) + general drinking water treatment practice and the federal Safe Drinking Water Act; no published per-topic weights.

## Counts

- 250 questions: 192 conceptual, 58 calculations.
- Difficulty: easy 56, medium 130, hard 64.
- Modules: Missouri operator certification rules 9, Source water and water quality 21, Coagulation, flocculation and sedimentation 26, Filtration 24, Disinfection and CT 35, Corrosion control, iron, manganese and softening 21, Pumping and hydraulics 25, Chemical feed and process control 23, Monitoring, regulations and reporting 22, Laboratory 17, Safety 18, Treatment plant operations 9.
- Answer positions: A 62, B 63, C 62, D 63.
- Answer-length cues: correct answer longest in 23% of conceptual items, shortest in 8% (limit 35% each).

## How it was written

- Written by Claude Opus 5.5 (Anthropic). Reviewed by Claude Fable 5.2 (Anthropic), a different model from the author. No non-Anthropic model was used.
- The first module ("Missouri operator certification rules", 9 items) is specific to this state. Its items use only facts recorded from official sources in `shared/usExamResearch.ts` (retrieved 2026-10-04). Nothing was added beyond those recorded facts.
- The remaining 183 conceptual items and all 58 calculations come from a shared general water treatment pool. The same general items (with small trims) are reused in the water treatment banks for Colorado, Iowa, Mississippi, Missouri and Vermont, so a learner who buys two of these states' banks in the same stream will see overlapping general questions.
- Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression. The build also checks that all four options differ after rounding, so no distractor can equal the answer.

## Independent review (Claude Fable 5.2, 2026-12-17)

- Every unique item was reviewed: the four shared general pools (water treatment, distribution, wastewater treatment, collection) and all state-rules items across the 20 banks, 1,186 items in total. State-rules items were judged only against the recorded official-source facts.
- 48 wrong answer keys were planted in the review copies only. Planted errors caught: 48 of 48.
- Unplanted findings fixed at source: 3 wrong or unrealistic facts (fluoride product strength, digester gas yield, BOD seed correction wording), 1 explanation overwritten by an earlier edit, 9 near-duplicate or partly correct distractors, 4 unclear or leading stems, 22 state-rules items that went beyond the recorded facts (two Mississippi drinking water items removed), and about 20 questions that repeated topics already in a pool (replaced with new topics).
- Re-review of the 63 rewritten or new items: 0 wrong keys, 0 maths errors, 0 unsupported state claims; 7 of 11 item-writing flags fixed. 4 minor wording-cue flags were left as recorded.

## Limits

- **No human subject-matter review yet.** The author and reviewer are both AI models. A human expert review is recommended before sale.
- This is independent practice, not a matched exam course. MoDNR has announced WPI standardized exams from January 1, 2027, with Drinking Water D mapped to WPI Water Treatment Class I. Until then the current Missouri exam applies, so this bank is independent practice, not a matched exam course. Not affiliated with or endorsed by MoDNR.
- No per-topic exam weights are published, so module sizes are chosen for coverage. No passing score is stated in items.
- Owner-authorized for sale on 2026-12-17: registered as an active course, listed on its state page, priced in USD and added to the commercial release list. It is not imported into the production question database yet, and checkout only sells a bank once its live questions are present.

# Delaware Licensed Wastewater Operator, Levels I and II (practice bank): review result (2026-12-10)

**Basis.** 7 DE Admin. Code 7204 + DNREC operator page and 2024 brochure + general wastewater operation (40 CFR 133, NPDES); DNREC publishes no exam outline or weights.

## Counts

- 250 questions: 175 conceptual, 75 calculations.
- Difficulty: easy 59, medium 162, hard 29.
- Modules: Delaware licensing rules 27, Safety 14, Laboratory and sampling 20, NPDES permits and reporting 12, Collection and pumping 17, Preliminary treatment 16, Primary treatment 16, Activated sludge 34, Fixed-film processes 8, Ponds and lagoons 6, Disinfection 24, Solids handling and digestion 22, Nutrient removal basics 6, Maintenance 8, Wastewater math 20.
- Answer positions: A 63, B 63, C 62, D 62.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 10 (cue 6, ambiguous 3, distractor 1).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 4 items (31, 117, 228, 248).
- Re-review of the rewritten items: 2 flags (items 31, 117).
- Cue flags left as recorded: items 58, 72, 84, 121, 137, 140.
- After re-review, items 31 and 117 carried cue flags only (key and explanation confirmed correct); left as recorded.

## Limits

- DNREC publishes no exam outline, domains or weights for any level, so the operations modules are general wastewater practice at Level I and II depth, not a verified Delaware blueprint.
- Licensing items use 7 DE Admin. Code 7204 (archive copy, amended 5/1/2018) and the DNREC page and 2024 brochure. The 75 percent pass mark and quarterly schedule come from DNREC, not the regulation.
- The number of consecutive failures that triggers the required review course is not stated: the regulation says two and the 2024 brochure says three.
- Table 1 facility point values were not read, so no item states how many points a process or flow earns.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.

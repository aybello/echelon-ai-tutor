# Nebraska Water Operator Grade IV (practice bank, distribution focus): review result (2026-12-10)

**Basis.** Title 179 NAC Chapter 10 (Cornell copy) + DWEE course texts (distribution O&M for Grades 3 and 4) + federal SDWA concepts; no published exam outline or weights.

## Counts

- 250 questions: 175 conceptual, 75 calculations.
- Difficulty: easy 67, medium 146, hard 37.
- Modules: Nebraska licensing rules 25, Distribution system components 15, Pipe and installation 15, Valves and hydrants 15, Storage 22, Meters and services 12, Pumps and motors 22, Disinfection and residuals 32, Water quality and sampling 16, Cross-connection control 15, Safety 12, Maintenance and records 6, Hydraulics and pressure 18, Water distribution math 25.
- Answer positions: A 62, B 63, C 62, D 63.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 15 (cue 7, ambiguous 5, distractor 2, factual 1).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 8 items (18, 72, 81, 88, 138, 143, 172, 210).
- Re-review of the rewritten items: 3 flags (items 81, 138, 143).
- Cue flags left as recorded: items 28, 34, 61, 64, 66, 78, 161.
- Items 81 (ambiguous) and 143 (cue, repetitive distractors) were rewritten by hand on 2026-12-10; a third review found no flags on either. Item 138 carried a cue flag only and was left as recorded.

## Limits

- Nebraska publishes no exam outline, weights, pass mark or exam length for Grade IV. The distribution focus follows DWEE's use of the Sacramento State distribution text for its Grade 3 and 4 courses; the text itself was not read.
- Licensing items use Title 179 NAC Chapter 10 as published by Cornell LII (sections 003 to 007), a secondary copy; the official Secretary of State text was not retrieved. Sections 008 to 012 (discipline, fees) were not read.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.

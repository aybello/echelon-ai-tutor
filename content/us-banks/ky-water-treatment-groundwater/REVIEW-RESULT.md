# Kentucky Groundwater Treatment Operator, Classes I to III (practice bank): review result (2026-12-10)

**Basis.** Kentucky Groundwater Treatment Operator Certification Manual chapters + state formula sheet + 401 KAR 11:040/11:050; no published exam weights.

## Counts

- 250 questions: 175 conceptual, 75 calculations.
- Difficulty: easy 55, medium 150, hard 45.
- Modules: The groundwater operator 10, Groundwater sources and characteristics 12, Well systems and appurtenances 22, Disinfection 34, Bacteriological sampling 7, Specialized treatment 12, Storage 18, Pipes and services 12, Valves 7, Hydrants 7, Meters 7, Basic hydraulics 25, Pumps 21, Cross-connection control 16, Kentucky certification rules 20, Water treatment math 20.
- Answer positions: A 62, B 63, C 62, D 63.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 20 of 21.
- Unplanted flags: 20 (cue 12, ambiguous 6, factual 2).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 8 items (5, 38, 98, 101, 120, 144, 173, 175).
- Re-review of the rewritten items: 1 flags (items 101).
- Cue flags left as recorded: items 11, 29, 39, 40, 63, 69, 73, 77, 81, 93, 112, 134.
- Item 101 was still flagged as ambiguous after re-review. It was rewritten by hand on 2026-12-10 around the manual's Valves chapter (plug valves: frequent isolation, less closing surge, longer life than gate valves, not for throttling); an unplanted re-review confirmed key, explanation and stem, with a cue flag only.

## Limits

- Kentucky publishes no exam outline, weights, question count or exam length. Topics follow the chapters of the state Groundwater Treatment Operator Certification Manual (rev. 12/3/2014); weights are by chapter, chosen for coverage, not official.
- Certification rule items use 401 KAR 11:040 and 11:050 (effective 11-1-2019). Their pages show a seven-year expiration of 11/1/2026; whether they were extended or amended after 8/28/2026 was not verified.
- Plant size thresholds by design capacity come from the classification table in the state manual; 401 KAR 8:030 itself was not read. Class IV (bachelor degree) is out of scope.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.

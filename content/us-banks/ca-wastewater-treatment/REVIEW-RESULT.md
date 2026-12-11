# California Wastewater Treatment Plant Operator, Grades II-III (practice bank): review result (2026-12-10)

**Basis.** California SWRCB Grade II and III wastewater treatment examination-information subject lists + federal CWA/40 CFR 133; no published weights.

## Counts

- 250 questions: 175 conceptual, 75 calculations.
- Difficulty: easy 49, medium 152, hard 49.
- Modules: California classification and certification rules 15, Safety and hazards 18, Sampling and wastewater analysis 26, Preliminary and primary treatment 22, Stabilization ponds 14, Trickling filters 14, Activated sludge 36, Process control 24, Disinfection 22, Anaerobic sludge digestion 22, Sludge handling and tertiary treatment 15, Plant performance and supervision 14, Wastewater math 8.
- Answer positions: A 63, B 62, C 63, D 62.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 20 of 21.
- Unplanted flags: 7 (cue 4, distractor 1, factual 1, ambiguous 1).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 3 items (33, 171, 177).
- Re-review of the rewritten items: 0 flags.
- Cue flags left as recorded: items 25, 91, 93, 161.

## Limits

- Covers the SWRCB wastewater treatment plant operator Grades II and III, organized by the published Grade II/III examination-information subject lists (read 2026-12-10). Grades I, IV and V are not separately targeted.
- SWRCB publishes exam subjects and the required math types but not per-topic weights, so module sizes are chosen for coverage. No numeric passing score or exact question counts are stated in items.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.

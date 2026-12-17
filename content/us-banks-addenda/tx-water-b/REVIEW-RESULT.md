# Texas Public Water System Operator, Class B (practice bank): review result (2026-12-06)

**TCEQ verification completed 2026-12-17.** See the section below. (Originally built 2026-12-06 while TCEQ's licensing pages were down.)

**Basis.** Texas Class D water package module frame + 30 TAC §30.390 + federal SDWA concepts; ABC need-to-know criteria not retrieved (abccert.org returned 503 on 2026-12-06).

## Counts

- 250 questions: 175 conceptual, 75 calculations.
- Difficulty: easy 49, medium 153, hard 48.
- Modules: Rules, licensing and records 25, Safety and operator responsibilities 25, Source water and general water quality 25, Groundwater systems 30, Surface water treatment 35, Storage and distribution 33, Disinfection 37, Water utility math 40.
- Answer positions: A 63, B 62, C 62, D 63.

## Build and review

- Written by GPT-6.2-sol from the bank spec (module frame, class depth, 30 TAC Chapter 30 facts and federal concepts). Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 12 (factual 1, ambiguous 1, cue 10).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 2 items (19, 100). Re-review of the rewritten items: 0 flags.
- Cue flags left as recorded: items 6, 9, 11, 29, 36, 75, 85, 125, 133, 164.

## TCEQ verification (2026-12-17)

- TCEQ public water system need-to-know page retrieved 2026-12-17. TCEQ has no combined Class B water license (Class B is split into surface water, groundwater and distribution), so this general bank was audited against the Class D criteria plus all three Class B stream criteria and all three Class B stream criteria.
- Each criterion was checked against the bank. Uncovered points were written as 36 new questions in `source/addendum-conceptual.txt` and `source/addendum-calculations.txt`. They are numbered 251 to 286, after the original 250, so no existing question changed (checked: the first 250 items are byte-identical to the previous build).
- Topics added: Health and Safety Code Chapter 341, customer service inspections, trench and traffic safety, fluoride feed, softening, flushing, pipe joints and thrust restraint, gas chlorinator startup, shutdown and leak checks, and construction math, plus first aid, tailgate sessions and safety programs, confined space air testing, coliform sampling and test methods, lab analyses and lab math, and the sanitary control easement.
- New questions written by Claude Opus 5.5 and reviewed by Claude Fable 5.2. Planted errors: 4 of 4 caught (7 of 7 across both Texas general water banks). Two minor real findings (one distractor, one explanation) were fixed.
- `needs_tceq_blueprint_verification` cleared. TCEQ publishes need-to-know criteria, not weights, so this remains independent practice, not an exam blueprint. No human subject-matter review.
- Import: production holds the original 250. Questions 251 to 286 need an additive import; the existing 250 stay as they are.

## Limits

- Single author model and single reviewer model. No human subject-matter review. Gemini was not available.
- ABC need-to-know criteria were not retrieved (abccert.org returned 503 on 2026-12-06), so no ABC weights are used or claimed.
- No Texas rule numbers, permit limits or numeric state requirements are stated beyond the 30 TAC §30.340 and §30.390 provisions read.
- Not imported, activated or published. Registered in the app as an inactive course only.

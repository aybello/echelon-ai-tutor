# Texas Public Water System Operator, Class A (practice bank; TCEQ blueprint verification pending): review result (2026-12-06)

**TCEQ blueprint verification pending.** `needs_tceq_blueprint_verification: true` is set in `config.json`. TCEQ's licensing pages returned 404 during its December 2026 cyber-incident outage, so the class need-to-know list, any weights and the class qualification tables were not read. Run a domain-weight audit against TCEQ once its site is restored.

**Basis.** Texas Class D water package module frame + 30 TAC §30.390 + federal SDWA concepts; ABC need-to-know criteria not retrieved (abccert.org returned 503 on 2026-12-06).

## Counts

- 250 questions: 175 conceptual, 75 calculations.
- Difficulty: easy 35, medium 149, hard 66.
- Modules: Rules, licensing and records 25, Safety and operator responsibilities 25, Source water and general water quality 25, Groundwater systems 30, Surface water treatment 35, Storage and distribution 33, Disinfection 37, Water utility math 40.
- Answer positions: A 62, B 62, C 63, D 63.

## Build and review

- Written by GPT-6.2-sol from the bank spec (module frame, class depth, 30 TAC Chapter 30 facts and federal concepts). Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 26 (distractor 1, factual 1, cue 20, ambiguous 4).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 6 items (136, 140, 157, 159, 161, 191). Re-review of the rewritten items: 2 flags (items 157, 161, cue only).
- Cue flags left as recorded: items 5, 6, 9, 11, 15, 28, 55, 56, 77, 78, 79, 85, 86, 101, 103, 104, 108, 114, 115, 223.

## TCEQ verification (2026-12-10)

- TCEQ need-to-know tables retrieved 2026-12-10 (TCEQ back online). Every subject category audited against the bank; uncovered class-specific points written as new items and the bank rebuilt. `needs_tceq_blueprint_verification` cleared.

## Limits

- Single author model and single reviewer model. No human subject-matter review. Gemini was not available.
- ABC need-to-know criteria were not retrieved (abccert.org returned 503 on 2026-12-06), so no ABC weights are used or claimed.
- No Texas rule numbers, permit limits or numeric state requirements are stated beyond the 30 TAC §30.340 and §30.390 provisions read.
- Not imported, activated or published. Registered in the app as an inactive course only.

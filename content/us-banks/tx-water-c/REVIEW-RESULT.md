# Texas Public Water System Operator, Class C (practice bank; TCEQ blueprint verification pending): review result (2026-12-06)

**TCEQ blueprint verification pending.** `needs_tceq_blueprint_verification: true` is set in `config.json`. TCEQ's licensing pages returned 404 during its December 2026 cyber-incident outage, so the class need-to-know list, any weights and the class qualification tables were not read. Run a domain-weight audit against TCEQ once its site is restored.

**Basis.** Texas Class D water package module frame + 30 TAC §30.390 + federal SDWA concepts; ABC need-to-know criteria not retrieved (abccert.org returned 503 on 2026-12-06).

## Counts

- 250 questions: 175 conceptual, 75 calculations.
- Difficulty: easy 56, medium 154, hard 40.
- Modules: Rules, licensing and records 25, Safety and operator responsibilities 25, Source water and general water quality 25, Groundwater systems 30, Surface water treatment 35, Storage and distribution 33, Disinfection 37, Water utility math 40.
- Answer positions: A 63, B 62, C 63, D 62.

## Build and review

- Written by GPT-6.2-sol from the bank spec (module frame, class depth, 30 TAC Chapter 30 facts and federal concepts). Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 13 (ambiguous 2, distractor 1, cue 10).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 3 items (113, 132, 159). Re-review of the rewritten items: 0 flags.
- Cue flags left as recorded: items 3, 14, 19, 27, 38, 111, 138, 150, 170, 171.

## Limits

- Single author model and single reviewer model. No human subject-matter review. Gemini was not available.
- ABC need-to-know criteria were not retrieved (abccert.org returned 503 on 2026-12-06), so no ABC weights are used or claimed.
- No Texas rule numbers, permit limits or numeric state requirements are stated beyond the 30 TAC §30.340 and §30.390 provisions read.
- Not imported, activated or published. Registered in the app as an inactive course only.

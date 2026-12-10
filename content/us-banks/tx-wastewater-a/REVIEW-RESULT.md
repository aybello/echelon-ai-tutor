# Texas Wastewater Treatment Plant Operator, Class A (practice bank; TCEQ blueprint verification pending): review result (2026-12-06)

**TCEQ blueprint verification pending.** `needs_tceq_blueprint_verification: true` is set in `config.json`. TCEQ's licensing pages returned 404 during its December 2026 cyber-incident outage, so the class need-to-know list, any weights and the class qualification tables were not read. Run a domain-weight audit against TCEQ once its site is restored.

**Basis.** TCEQ wastewater need-to-know categories (Class C/D list) + 30 TAC §30.340 + federal CWA concepts; ABC need-to-know criteria not retrieved (abccert.org returned 503 on 2026-12-06).

## Counts

- 250 questions: 175 conceptual, 75 calculations.
- Difficulty: easy 37, medium 157, hard 56.
- Modules: Statutes and Rules 10, Permits 9, Design Criteria 9, Safety 9, Laboratory 14, Management 10, General Knowledge 9, Collection 9, Pumping 16, Preliminary Treatment 9, Primary Treatment 12, Ponds 9, Trickling Filters 9, Activated Sludge 22, Process Control 20, Disinfection 17, Sludge Digestion 16, Biosolids Disposal 12, Effluent Disposal 9, Math Problems 20.
- Answer positions: A 63, B 63, C 62, D 62.

## Build and review

- Written by GPT-6.2-sol from the bank spec (module frame, class depth, 30 TAC Chapter 30 facts and federal concepts). Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 10 (cue 8, ambiguous 1, distractor 1).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 2 items (34, 168). Re-review of the rewritten items: 2 flags (items 34, 168, cue only).
- Cue flags left as recorded: items 5, 7, 102, 128, 130, 141, 152, 153.

## TCEQ verification (2026-12-10)

- TCEQ need-to-know tables retrieved 2026-12-10 (TCEQ back online). Every subject category audited against the bank; uncovered class-specific points written as new items and the bank rebuilt. `needs_tceq_blueprint_verification` cleared.

## Limits

- Single author model and single reviewer model. No human subject-matter review. Gemini was not available.
- ABC need-to-know criteria were not retrieved (abccert.org returned 503 on 2026-12-06), so no ABC weights are used or claimed.
- No Texas rule numbers, permit limits or numeric state requirements are stated beyond the 30 TAC §30.340 and §30.390 provisions read.
- Not imported, activated or published. Registered in the app as an inactive course only.

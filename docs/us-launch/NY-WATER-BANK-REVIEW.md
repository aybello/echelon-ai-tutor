# New York drinking water practice bank review

Reviewed December 20, 2026 against repository revision `fac9aef5f`. The review compares local release inputs with the grade requirements and technical evidence in the [treatment](NY-WATER-TREATMENT-PREP.md) and [distribution](NY-DISTRIBUTION-PREP.md) guides. It includes no production record lookup or live edits.

**Resolve the C and D contradictions before promoting these banks as New York grade preparation.** Two local bank files and both sets of study notes teach incorrect grade assignments. A public count of 250 questions cannot establish which question wording or notes a learner sees.

## Findings and proposed corrections

[10 NYCRR § 5-4.1(s)](https://www.law.cornell.edu/regulations/new-york/10-NYCRR-5-4.1) defines a purchasing system. It buys some or all of its water, lies at least partly outside the other system’s normal service area or political jurisdiction, adds no treatment and sells no water to another system. [Table 5-4.2 and § 5-4.2(a)(5)](https://www.law.cornell.edu/regulations/new-york/10-NYCRR-5-4.2) assign D to qualifying purchasing systems with distribution-only responsibility and to distribution systems serving more than 1,000 people. Other qualifying distribution systems serving up to 1,000 fall under C. The C row also covers qualifying basic treatment. Neither C nor D carries numbered subgrades.

The [question candidates](../../content/ny-operator-review-2026-12/corrections.json) preserve the original bank keys, question numbers and correct option positions. Applying each proposed set of fields over its expected values gives the complete revised question, choices, answer and explanation. Seventeen correct answer texts change. All 32 edits address certification content. Several clarify scope or replace ambiguous distractors. Nine rows warrant particular attention for incorrect C/D assignments or invented levels.

| Issue | Treatment question numbers | Distribution question numbers | What to verify |
| --- | --- | --- | --- |
| C/D inversion or invented subgrades | 004, 005, 014, 017 | 005, 006, 015, 021, 022 | Apply § 5-4.1(s) and § 5-4.2(a)(5) before using the population threshold. Distinguish a supplier’s treatment assignment from the receiving system’s distribution role. |
| Source, process and size | 002, 003, 015, 016, 020, 151 | 003, 004, 007, 014 | Use the approved process and design flow. Filtered groundwater under direct surface influence can be A. A qualifying filtration-avoidance plant without clarification can be B. |
| Training, examination and agency | 008, 009, 013 | 008, 009, 016, 018 | [§ 5-4.3](https://www.law.cornell.edu/regulations/new-york/10-NYCRR-5-4.3) sets ordinary requirements. Review [§ 5-4.4](https://www.law.cornell.edu/regulations/new-york/10-NYCRR-5-4.4) for substitutions. [§ 5-4.5](https://www.law.cornell.edu/regulations/new-york/10-NYCRR-5-4.5) allows written, oral or practical skills assessments in combination or alone. No universal written-only requirement was established. |
| Staffing and role | 010, 019 | 011, 012, 019, 172 | Use the applicable responsible-charge and assistant columns. Read the equal-or-higher requirement together with the restricted distribution assignments. |

The [11 proposed note changes](../../content/ny-operator-review-2026-12/notes.json) address the certification module in each bank, the treatment monitoring module and the distribution sampling module. Each replacement must match exactly once. The [previous note review](../../content/notes-review-2026-12/REVIEW.md) deferred US state-certification wording. Its [rejection log](../../content/notes-review-2026-12/rejected-by-final-check.json) already identified a purchased-water concern. Neither the executable [earlier notes plan](../../content/notes-review-2026-12/corrections.json) nor the [earlier question plan](../../content/question-review-2026-12/corrections.json) contains fixes for these two keys.

## What the inventory can support

| Bank | Concepts | Calculations | Hard items | State certification module | Proposed question and note edits |
| --- | ---: | ---: | ---: | ---: | ---: |
| [ny-water-treatment](../../content/us-banks/ny-water-treatment/questions/bank-250.json) | 190 | 60 | 34 | 20 | 15 questions, 5 notes |
| [ny-water-distribution](../../content/us-banks/ny-water-distribution/questions/bank-250.json) | 202 | 48 | 33 | 22 | 17 questions, 6 notes |

- The treatment bank has 30 coagulation, flocculation and sedimentation items, 31 filtration items and 33 disinfection and CT items. These modules overlap the A curriculum. They do not distinguish the C operating role from IIB well work or an IB or IA supervisor’s decisions.
- The distribution bank includes 32 mains, 32 pumping and pressure, 28 storage and 20 backflow questions. C and D have different eligibility and system conditions. Both currently use the same broad technical bank.
- The 42 state-module items cite one NYSDOH landing page. The other 458 use an EPA Safe Drinking Water Act overview, including several questions on New York credentials. Add section-level sources when the next governed package is prepared. Existing difficulty labels and module totals cannot establish an official grade blueprint.
- Six additional [grade-specific drafts](../../content/us-banks-v2/) contain 500 rows each for IA, IIA, IB, IIB, distribution C and distribution D. Every row in these local drafts is marked unreviewed. No dedicated treatment C bank was found in that directory. The [distribution C draft](../../content/us-banks-v2/ny-water-distribution-c/questions/bank-500.json) still assigns purchasing systems to C in examples 005 and 017. The two broader 500-row drafts repeat C/D problems too. Keep those drafts outside the release until separately reviewed and reconciled.

## Checks and handoff

1. Verified all twelve hashes for the two banks in the [release manifest](../../content/us-state-activation-20261210.json). The [treatment notes](../../content/us-banks/ny-water-treatment/overviews.json) and [distribution notes](../../content/us-banks/ny-water-distribution/overviews.json) are separate from those hashes. Source inputs and review labels remain unchanged.
2. Checked 500 distinct stems, identities, options, answer positions and stored answer text. Independently recalculated all 108 arithmetic expressions with rational arithmetic and final rounding. All agreed with the keyed values. These checks do not certify the assumptions in every prompt. Editorial review focused on grade and role claims.
3. Ran [the regression tests](../../scripts/ny-operator-corrections.test.mjs) for both correction planners in memory against local inputs, including the release mapping for questions. Both planners reject stale or already corrected content. The resulting two 250-row copies passed the bank shape, answer balance, arithmetic and cue checks. Each note replacement matched once. This verifies reproducibility, with subject-matter confirmation and served-content checks still due.
4. Obtain a qualified review of the proposed wording. Compare deployed question and note versions with the expected values using the existing guarded [question](../../scripts/apply-question-corrections.mjs) and [note](../../scripts/apply-notes-corrections.mjs) workflows. Stop on any mismatch and reconcile it against the served revision. Applying changes requires separate authorization. After authorized correction, verify learner notes, previews, answer feedback, mock reviews and tutor context on both banks.
5. Before any grade-specific sales claim, document the current exam outline and the grade assignment of each technical question, validate the resulting grade mix and preserve held-out mock items. Preserve separate ownership and existing access while work continues.

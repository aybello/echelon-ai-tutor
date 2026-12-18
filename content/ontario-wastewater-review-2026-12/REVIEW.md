# Ontario wastewater treatment review · 18 December 2026

## Status

These are proposed changes. The source review used the [16 November export](https://github.com/aybello/echelon-ai-tutor/tree/d118897a0b63abe0ca4e3a0bf1539c233323787c/docs/exam-bank-export/2026-11-16), the expansion and gap packages, exclusions and the November and December correction files. The original exam packages and the production database are unchanged. The export lacks some governance fields, including historical objectives. The offline checks modelled missing objectives as absent and later published additions as approved. Verify current rows before drawing a production conclusion.

| Class | Reconstructed questions | Proposed corrections | Correct option uniquely longest after edits | Displayed A / B / C / D after permutation |
| --- | ---: | ---: | ---: | ---: |
| 1 | 1,012 | 24 | 457 (45.2%) | 281 / 231 / 233 / 267 |
| 2 | 1,000 | 29 | 539 (53.9%) | 258 / 242 / 243 / 257 |
| 3 | 1,000 | 20 | 620 (62.0%) | 226 / 240 / 254 / 280 |

A structural screen checked the three reconstructed banks. The individual edits focus on safety, regulatory context, misleading operational choices, quantities, units, rounding and worked solutions. All 73 preserve the original answer index. Some replace option text. No scores or histories were changed. These proposals have had an AI-assisted cross-check and still need technical review by an Ontario wastewater subject matter expert.

## Second review

The second pass retained 56 proposals and revised 17. It covered each question, all four choices, the explanation and any worked steps. [Independent calculations](../../server/ontarioWastewaterCalculations.test.ts) cover the 31 worked problems. All 73 expected records now include the original solution steps or an explicit null, including the unchanged solution for Class III #530.

| Class | Revised proposals | Main checks |
| --- | --- | --- |
| I | 41, 218, 387, 410, 412, 424, 2392, 2396, 2400 | Immediate spill notifications, operator responsibilities, entry controls, gas meter scales, colour test timing and the volatile solids basis for F/M. |
| II | 176, 287, 296, 370, 506 | Sludge blanket reference height, comparable samples, chlorine residuals, aeration capacity and the volatile fraction of mixed liquor. |
| III | 520, 579, 2417 | Site-specific glucose dose, footprint comparison and immediate availability of trained on-site rescue personnel. |

Use the [WPI wastewater formula table, page 3](https://gowpi.org/download/6392/) for the ratio of daily BOD₅ load to MLVSS inventory. For Ontario review, check the [federal emergency contact directory](https://www.canada.ca/en/environment-climate-change/services/environmental-emergencies-program/report-emergency.html), [CCOHS confined space program](https://www.ccohs.ca/oshanswers/hsprograms/confinedspace/confinedspace_program.html), [ESA flood guidance](https://esasafe.com/safety/storm-safety/flood-safety/), and examples of [sewage works](https://ero.ontario.ca/notice/019-6662) and [biosolids](https://ero.ontario.ca/notice/019-4092) approvals. The examples illustrate individual approval conditions. The current e-Laws consolidations were inaccessible during this pass. Confirm current provincial requirements with an Ontario specialist.

In an isolated MySQL database loaded with the reconstructed banks, the guarded dry run made no changes. Applying its plan to this disposable copy changed exactly 73 rows, kept all original answer positions and reproduced the projected topic counts. The tool rejected a second application.

## Release checks

Run the following command from a checkout containing this change, with the authorised existing project's database configuration. It selects only the three question banks in a read-only transaction and reports aggregate counts. Do not supply customer records, credentials or exports in chat.

```sh
node --import tsx scripts/audit-ontario-wastewater.mjs --active
```

Exit 0 means these checks found no flags. Exit 1 means review the aggregate output. Exit 2 means the check did not complete. The length-bias flag is expected for this candidate and remains an editorial issue even if all topic quotas are satisfied. Check the database target and time, visible rows, parsing, duplicate numbers, mock area supply, Class I calculation mix and pending/applied/mismatched content. A mismatch can mean an earlier correction is absent, a row is hidden or a question has changed. Reconcile the affected item with its current text before any release.

`banks` describes observed records. `projectedBanks` models this complete candidate in memory. It retains the database's modules, review states, objectives and calculation tags. Compare topic supply against the required counts and check `canSelectMock` and `class1MathMix` in both sections. A projected applied count describes a simulation. A null projection means at least one item was already changed or missing, a calculation tag conflicts with the reviewed set, or a structural check failed. Inspect the observed counts before proceeding.

Keep the updated [Class I math classifications](../../server/ontarioClass1Math.ts) together with this candidate. A previous dry-run digest is invalid for these revisions. The writer guards the reviewed content. Reconfirm approval status, calculation tags, tips, objectives and the active database immediately before any separately authorised release. Preserve the recovery receipts.

The exact-match payload follows the existing [correction workflow](../../scripts/apply-question-corrections.mjs). Its guarded dry run is separate from the coverage check. Do not change the original hashed bank payloads. A code deployment alone does not apply the content changes. When the content is reviewed and separately authorised, verify the post-change aggregates and re-run the mock checks. Do not regrade historical attempts.

## Mock checks and limits

Three-hour, 100-question mock exams were signed and verified 20 times per class before and after the candidate changes. All 120 samples contained distinct question numbers per exam. The checks preserved canonical answers and excluded keys, explanations and review fields from the active response. Topic quotas follow the [reviewed WPI profiles](../../shared/ontarioWastewaterMock.ts). Confirm the exam edition with the authority. The tests do not establish adoption or equivalent exam difficulty.

| Class | Equipment | Process | Laboratory | Safety | Required mix in that order |
| --- | ---: | ---: | ---: | ---: | --- |
| 1 | 77 | 89 | 25 | 21 | 39 / 38 / 10 / 13 |
| 2 | 128 | 161 | 48 | 56 | 37 / 40 / 10 / 13 |
| 3 | 102 | 330 | 36 | 96 | 30 / 40 / 15 / 15 |

These are modelled post-edit pools. Class II includes older chapters with absent objectives. Its hash-matched equipment subset alone has only 38 for 37 slots. Class I #41 and #93 and Class II #241 lose their original hash match after editing. Both quotas still have enough questions without them.

The Class I calculation supplement requires an approved item, a calculation flag, an exact reviewed objective and the matching content fingerprint. The published mix of nine process calculations and one laboratory calculation was reached in all 40 of the Class I samples. Older deployments without sufficient suitable calculations retain the existing topic-only behaviour. Class III uses reviewed chapter labels and excludes collection, unapproved objectives and malformed solution steps. No specific calculation split is claimed for Classes II and III.

## Remaining editorial work

- All three banks exceed the existing 35% longest-correct threshold. Vary the length and plausibility of distractors using technical review. Display order reduces letter predictability but cannot address this clue.
- Recheck conceptual questions marked as calculations. The offline sample flagged 33 in Class II and 19 in Class III after the proposed edits. The correction tool does not update calculation tags.
- Review near-repetitions, especially Class I equalization and F/M questions and Class III items 125, 179 and 231. Keep genuinely different reasoning tasks.
- Prioritize safety and regulatory review, including confined spaces, electrical isolation, spill notification and site-specific approval conditions. [Ontario confined spaces regulation](https://www.ontario.ca/laws/regulation/050632) and [occupational exposure rules](https://www.ontario.ca/laws/regulation/900833) govern the local context. NIOSH emergency reference values do not authorize entry.

# Florida question corrections

Review of the Florida course additions in [PR #445](https://github.com/aybello/echelon-ai-tutor/pull/445). These 13 original practice items retain their identifiers, answer positions and chapters. Twelve changes address emergency response and entry safety. The last change specifies the elevation measurement and precision for a pressure calculation. The review is AI-assisted and makes no claim of regulatory or human sign-off.

| Course | Question numbers | Revision |
| --- | --- | --- |
| Wastewater D | 10, 28 | Move to safety, warn others and report the suspected location and any missing people. |
| Wastewater C | 26, 30, 153, 162 | Distinguish detector alarms, response duties, respiratory protection and authorized re-entry. |
| Wastewater C | 164, 165 | Distinguish permit-required spaces from other confined spaces. An untrained coworker calls the rescue service and stays outside. |
| Water treatment D | 39 | Smell cannot establish safe conditions. |
| Distribution Level 2 | 134, 321 | Use a safe evacuation route under the site plan. A fit test alone does not qualify a responder. |
| Distribution Level 1 | 444 | Pressure is measured at ground level. The maximum elevation is 230 − 35 × 2.31 = 149.15 ft. All answer choices and review steps use hundredths. |
| Water treatment C | 207 | Oxygen limits alone cannot establish safe entry. This item is in the addendum. The original 150 questions are unchanged. |

Safety references include OSHA’s [emergency response roles](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.120), [respiratory protection rules](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.134) and [confined space definitions, atmosphere checks and rescue requirements](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.146). Operators should follow their applicable site plan and assigned duties.

## Release check for Manus

Handle the two packages independently. The [Florida import guide](../../docs/handoff/MANUS-IMPORT-FLORIDA.md) covers first-time imports. The new source, learner JSON, review copies and checksums already include the fixes. Use fresh package and destination checks for this revision. Never reuse an earlier confirmation.

| Package | Fresh rows | Existing import only |
| --- | ---: | --- |
| Florida classes | 4,500 | [12 exact corrections](classes.json) |
| Florida expansion | 700 | [1 exact correction](expansion.json) |

1. Run the offline package checks and compare the destination in read-only mode. A matching package needs no action. A clean target uses the corrected first-time installer. Do not apply correction lists on top of a fresh package.
2. If a complete earlier package was imported, verify the original release receipts and check that only the listed differences remain. The installer only inserts. Use the [existing correction planner](../../scripts/apply-question-corrections.mjs) with the corresponding file for a read-only dry run. Keep the evidence and preimages in private storage outside the repository. Require every prior prompt, option, answer key, explanation and step to match. Stop for reconciliation on a missing row, partial import, unrelated difference or modified item.
3. Any production write requires separate authorization. Keep the original receipts, preserve signed attempts, retain the correction evidence, and refresh cached bank data after an authorized correction. The correction tool does not bump the bank version. Rerun the relevant package verification and confirm the updated wording on a fresh quiz, Quick 10 and a fresh mock review before release.

Offline regression coverage is in [florida-reviewed-items.test.mjs](../../scripts/florida-reviewed-items.test.mjs).

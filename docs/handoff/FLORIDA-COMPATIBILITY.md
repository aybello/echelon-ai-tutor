# Florida course transition

Reviewed [Florida PR #445 at 115dfa075](https://github.com/aybello/echelon-ai-tutor/pull/445/commits/115dfa075cb25ae0bec01ec4f5424ff6d4a2432d) against main at 73a3bcf20. The 11 Florida courses and their prices belong to that PR. This change is limited to resolving existing team assignments. It does not enable US team sales or change the course list available for new assignments.

## Checks for the release

- Simulate a signed paid event for each of the 11 individual offerings. Confirm the exact USD subtotal, a single order and only that class in the learner's account. An older Distribution Level 3 checkout at US$179 and a new one at US$129 should both work. The Florida branch already handles the former subtotal.
- An old combined wastewater checkout at US$79 can still finish. Existing owners retain that course. New checkout for the combined key stays closed.
- For a paid, unexpired wastewater or all-access contract, test an explicitly assigned combined key before and after the class split. The old course must stay active and meet the learner-visible inventory minimum. Removing it from the sales list must not silently remove it from the seat. A revoked seat, missing key list, mismatched identity, expired term or wrong stream must fail. Never grant the four new classes based on the old key.

Local simulations with test signatures reproduced the lost seat on the Florida branch. They passed with the separate seat fix. All eleven new individual checkouts and both prior checkouts passed on the updated Florida branch itself. No live database, customer or payment was checked. Keep the seat fix separate from the Florida branch and repeat the checks on the final combined revision.

## Content check for the Florida author

[Distribution Level 1, item 444](https://github.com/aybello/echelon-ai-tutor/blob/115dfa075cb25ae0bec01ec4f5424ff6d4a2432d/content/us-banks/fl-water-distribution-l1/source/calculations.txt#L141) has a rounding ambiguity. The highest elevation is 230 − 35 × 2.31 = **149.15 ft**. A conventional nearest-tenth answer is 149.2 ft, which would fall just below the specified pressure. The keyed 149.1 ft is conservative but the explanation instructs normal rounding. Ask for the maximum elevation to two decimal places and use 149.15 ft, or explicitly require rounding down to a tenth to maintain the minimum pressure. Rebuild the choices, explanation and bank checks together. The original data is unchanged here.

## Emergency response review

Hold the Florida content import pending review of these twelve safety items and the calculation above. A separate source-only patch was tested against 115dfa075. It does not modify the Florida branch, generated release packages, approvals or hashes.

| Course | Items | What to check |
| --- | --- | --- |
| Wastewater D | 10, 28 | The first action for a routine operator on discovering a possible release is to move clear, warn others and activate the emergency plan. Keep leak investigation and control with designated responders. |
| Wastewater C | 26, 30, 153, 162 | Keep routine operators outside suspected hazardous atmospheres. A quiet alarm or available respirator does not authorize re-entry. |
| Wastewater C | 164, 165 | Separate a confined space from a permit-required space. An unassigned coworker summons the designated rescue service and stays outside. |
| Water treatment D | 39 | Odor cannot establish safe conditions. |
| Water treatment C | 207 | Oxygen within range alone does not authorize entry. Change the addendum only. |
| Distribution Level 2 | 134, 321 | Follow a safe evacuation route under the site plan. Respirator fit testing by itself does not qualify an emergency responder. |

See OSHA's [emergency response roles](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.120), [respirator selection](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.134) and [permit space and rescue rules](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.146). Use these as safety references and check the employer's applicable program. They do not establish Florida exam equivalency.

Rebuilding in isolation preserved the 3,000 identifiers and answer positions of the six affected banks. All 2,987 other items remained identical, including the original 150 Water C questions. Review the source changes on the Florida revision, regenerate its derived banks and release records, then repeat the content and import checks before publishing. An older approved package hash cannot verify a changed package.

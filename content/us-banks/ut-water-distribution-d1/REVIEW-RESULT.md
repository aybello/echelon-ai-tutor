# Review result: Utah Water Distribution D1 (`ut-water-distribution-d1`)

Local draft, version 2026-11-27-v1. Not imported, not activated, not published. Not pushed to origin, because the review threshold was not met.

## Build checks

- `node scripts/us-bank.mjs lint` and `build`: pass. 250 questions, 75 calculations.
- Answer positions A/B/C/D: 63, 63, 62, 62.
- Calculations recomputed with `python3 -I` against the bank JSON: 75 checked, 0 mismatches.
- Answer cues: the correct answer is the longest option in 0% of conceptual items and the shortest in 6.9%. Both are under the 35% limit.
- Difficulty: conceptual 52 easy, 96 medium, 27 hard. Calculations 45 medium, 30 hard.

## GPT review (gpt-6.2-sol only)

Each batch had two planted errors, which were kept out of the bank. Planted errors were a wrong key on a conceptual item, or a changed stated constant on a calculation item.

| Round | Batches | Rows reviewed | GPT flags on real rows | Planted caught |
|---|---|---|---|---|
| 1 (full bank) | 10 | 230 | 130 (56.5%) | 20 of 20 |
| 2 (changed plus unreviewed rows) | 2 | 32 | 12 (37.5%) | 4 of 4 |

Round 1 flag categories: option plausibility 90, ambiguous 13, duplicate 11, giveaway 8, other 5, math 2, key 1.

Round 2 flag categories: option plausibility 7, ambiguous 2, duplicate 2, giveaway 1.

### What changed between rounds

Sixteen rows were corrected: a wrong key (q64), wrong explanations (q97, q124, q125), a malformed worked substitution (q224), ambiguous calculation stems (q222, q223, q229, q230), and giveaway or near-duplicate wording (q7, q14, q56, q76, q81, q83, q104). Round 2 also re-reviewed 20 rows that round 1 never saw in original form, because each planted copy replaced a real row in its batch. Four real rows in round 2 were also replaced by planted copies and were not re-reviewed.

## Threshold and stop reason

The target was fewer than 10% of changed rows flagged, or three rounds. The second round flagged 37.5%, so the threshold was not met. This run stopped after two rounds. The remaining flags are mostly about whether distractors are plausible enough, and they sit in rows I did not change. Fixing them is a content task outside this run. The flags are listed in `LEFT-FOR-HUMAN.md`.

## Catch rate

Planted errors were caught in 24 of 24 cases, across both rounds. The catch rate measures sensitivity only. Round 1 also flagged 130 real rows, so the reviewer is strict and its real-row flags are not a precise error count.

## Limits

- The R309-300 rule text was not retrieved. The dossier URL returns 404 on 2026-11-27. Rules items use only DDW study-help and certification-page facts and general recordkeeping practice.
- The bank is labeled D1 only. The dossier recommends grade-specific banks, so SS, D2, D3 and D4 are not built.
- The Rules module has 24 items, against about 47 implied by the published D1 allocation. The allocation is adjusted; see `config.json`.
- Technical items are original general knowledge within the published categories. No granular Utah blueprint exists, so no item cites a Utah rule number.
- Some calculation items are near-duplicates of each other.

## Blueprint rebalance (2026-12-06)

- Source added: Utah Admin. Code R309-300, sections -4 (definitions), -9 (suspension and revocation), -11 (facility classification), -12 (operator qualifications) and -14 (CEUs), read from the Cornell LII copy. The adminrules.utah.gov link still returns 404. Sections -7 (exams) and -19 (classification tables, Table 5) were not retrieved.
- Modules now match the official D1 allocation (Math 15, O&M 22, Rules 19, Pumps 13, Chemical Feed 15, Safety 16 per 100), scaled to 250: Math 38, O&M 55, Rules 47, Pumps 33, Chemical Feed 37, Safety 40.
- Removed 24 items, all previously flagged in LEFT-FOR-HUMAN.md (old numbers 9, 10, 11, 12, 16, 18, 19, 55, 56, 71, 73, 75, 76, 77, 102, 103, 106, 107, 109, 110, 112, 113, 114, 115). Question numbers after these have shifted, so LEFT-FOR-HUMAN.md numbering refers to the earlier version.
- Added 23 Rules items (R309-300 definitions and certificates, grades and qualifications, CEUs and renewal, suspension and exam conduct, and federal SDWA duties) and 1 Math calculation. Calculations are now 76.
- GPT-6.2-sol review of the 24 new items: 2 of 2 planted errors caught; 2 cue flags, no key, factual or ambiguity flags.
- Lint, build and check pass. Answer positions 63/63/62/62.
- Owner decisions: Narrow accepted as a release basis (2026-12-06); AI-review threshold waived by the owner (2026-11-27).

## Additional R309-300 sections read (2026-12-06)

From the Cornell LII copy, amended effective 11/9/2017:
- R309-300-7 Examinations: the minimum passing grade is 70 percent; an operator who fails may apply for reexamination 30 days after the exam; after failing at least two consecutive written exams at the same grade and discipline, an operator may apply for an oral exam given by at least two Commission members or approved individuals. Exams are given in nine grades (four treatment, five distribution) and cover general water supply knowledge, control processes, operation, maintenance and emergency procedures, record keeping, and laws, requirements and water quality standards.
- R309-300-8 Certificates: restricted certificates go to operators who passed a higher grade exam than their experience qualifies them for, and become unrestricted with the same renewal date once the experience is gained; grandparent certificates are restricted to the person, position and system and are not transferable; certificates last three years and expire December 31; a certificate lapsed up to 6 months may be renewed by application, 6 to 18 months needs the reinstatement fee or an exam, and 18 months or more needs all new-certificate requirements.
- R309-300-19: only the scope statement was returned (the classification applies to systems with coagulation or filtration plants, not to chlorination-only distribution systems). The point system and Table 5 (minimum operator qualifications) were not retrieved.

The 23 Rules items written earlier do not use these sections; they agree with them. A later pass can add items on exams and certificate lapse.

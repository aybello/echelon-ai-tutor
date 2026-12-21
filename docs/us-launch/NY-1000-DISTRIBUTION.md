# New York distribution practice review

The [grade index](../../content/ny-grade-practice/distribution.json) assigns 1,000 existing Echelon questions to C and 1,000 to D. The [subject index](../../content/ny-grade-practice/distribution.topics.json) supplies the eleven practice filters. These are candidate study sets. All selected source records carry the `unreviewed` flag. No NYSDOH approval, official weighting, pass prediction or production release is implied.

## Scope and subject mix

Read the [grade guide and regulatory sources](NY-DISTRIBUTION-PREP.md) before interpreting these counts. C includes distribution duties in qualifying small systems. It also has a treatment component, covered separately. D includes larger systems and qualifying distribution-only purchasers, including certain small purchasers. The deciding factors include whether the system meets New York’s purchasing-system definition and whether it provides additional treatment.

C emphasizes routine field work, service connections, installation and repair, contamination prevention, flushing and sampling. D gives more time to network hydraulics, district metering, pressure management, storage and planning. The counts below are editorial choices. Each item has one primary study subject and may exercise several skills.

| Practice subject | C | D |
| --- | ---: | ---: |
| New York operator roles | 11 | 14 |
| Cross-connection control | 80 | 70 |
| Safety and emergency response | 96 | 89 |
| Metering and water loss | 65 | 118 |
| Valves and hydrants | 115 | 98 |
| Disinfection and flushing | 132 | 108 |
| Water quality and sampling | 127 | 88 |
| Storage and demand | 96 | 112 |
| Pumps and hydraulics | 135 | 176 |
| Mains and service lines | 126 | 89 |
| System operations and planning | 17 | 38 |
| **Total** | **1,000** | **1,000** |
| Calculations included above | 100 | 150 |
| Source difficulty, easy / medium / hard | 361 / 549 / 90 | 178 / 490 / 332 |

## Provenance

| Existing distribution material | C | D |
| --- | ---: | ---: |
| New York bank after projecting proposed corrections | 109 | 105 |
| Other US banks, including the ABC reference bank, technical items only | 667 | 696 |
| Echelon WPI class expansion | 40 | 48 |
| Echelon WPI gap-to-1,000 package | 184 | 151 |

The two WPI-labelled packages are Echelon-authored supplements. C uses the class 1 and 2 material and D the class 3 and 4 material as an instructional difficulty choice. These labels confer no credential equivalence. Regional source titles and chapter references identify where an item came from. They cannot establish a New York requirement.

Twelve selected NY records use proposed changes from the [water bank review](NY-WATER-BANK-REVIEW.md). Their source numbers are 5, 6, 7, 8, 9, 11, 12, 15, 18, 21, 22 and 172. The loader projects those edits in memory. Nine role questions are intentionally shared between C and D (1, 2, 5, 6, 11, 13, 21, 22 and 172). All 1,975 technical items are assigned to one grade each. With 16 distinct role questions, that gives **1,991 distinct prompts** across both grades.

## Verification and limits

From the repository root run `python3 -B scripts/ny-grade/distribution.py` to regenerate both indexes. The [selector](../../scripts/ny-grade/distribution.py) reads the [common local sources](../../scripts/ny-grade/sources.py). It excludes withheld and flagged IDs, technical prompts with external licensing or jurisdiction cues, and unsupported source families including v2. It additionally screens for recurring technical decisions, overlapping wording, repeated keyed concept answers and repeated calculation patterns. It never rewrites stems, numbers or choices.

- Checked 1,000 separate IDs and 1,000 unique number-normalized prompts per grade, four different choices per question, the stored key against the selected text and a nonempty explanation. Correct answer positions A through D are 251 / 241 / 275 / 233 for C and 241 / 247 / 260 / 252 for D.
- Excluded questions where the keyed option is both at least 1.5 times as long as the longest distractor and at least 20 characters longer. This screens one answer-length cue. It does not replace a content review of the distractors.
- Recomputed the 250 stored arithmetic expressions using exact rational inputs and checked final rounding and unit suffixes against the keyed answers. Formula choice, assumptions and distractor quality still need subject review.
- Reviewed selected credential items and spot-checked technical scenarios. The filters cannot establish that every imported item, topic assignment or explanation is appropriate in New York. Review backflow protection, trench safety, emergency notifications, sampling and return to service against current rules and approved procedures. Review the source packages and all proposed NY corrections before release.
- Use the [distribution guide](NY-DISTRIBUTION-PREP.md) alongside the bank for grade selection, experience requirements and worked examples. No completed comparison to a current official exam outline or independent validation of item difficulty is recorded here.

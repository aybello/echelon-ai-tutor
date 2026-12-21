# New York wastewater treatment practice, Grades 1–4

The [grade index](../../content/ny-grade-practice/nonactivated.json) assigns 1,000 existing Echelon questions to each grade without the A suffix. The [topic index](../../content/ny-grade-practice/nonactivated.topics.json) supplies the five practice filters. Every selected source record carries the `unreviewed` flag. These sets are candidates for subject-matter review. They have no agency endorsement or release approval.

## Study coverage

Page 3 of each [NYWEA-linked WPI outline](NY-NONACTIVATED-PREP.md#published-study-references) provides the section weights and the total number of calculations for the reference exam. Each set scales those counts by ten. A calculation counts once in its primary subject. Echelon chose the allocation of calculations within sections and the difficulty progression.

| Practice coverage | Grade 1 | Grade 2 | Grade 3 | Grade 4 |
| --- | ---: | ---: | ---: | ---: |
| Equipment upkeep | 250 | 200 | 200 | 150 |
| Equipment operation | 250 | 250 | 250 | 200 |
| Process control | 300 | 300 | 300 | 350 |
| Lab analysis | 100 | 150 | 150 | 200 |
| Safety, security and administration | 100 | 100 | 100 | 100 |
| **Total** | **1,000** | **1,000** | **1,000** | **1,000** |
| Calculations included above | 100 | 120 | 150 | 180 |
| Source difficulty, easy / medium / hard | 311 / 597 / 92 | 280 / 594 / 126 | 238 / 545 / 217 | 176 / 547 / 277 |

Grade 1 emphasizes equipment checks, headworks, primary clarification and ponds. Grade 2 adds more fixed-film operation, recirculation, solids processing and sampling. Grade 3 gives more weight to equipment troubleshooting, dewatering, disinfection and process interpretation. Grade 4 emphasizes treatment performance, nutrient control, laboratory quality and operational decisions. The selector gives preference to progressively harder tasks, including work with several variables.

The selector screens out activated-sludge-specific controls, including RAS and WAS rates, mixed-liquor calculations and sludge age. Aerated lagoons, digestion, nitrification on attached growth and shared secondary clarification skills remain relevant. Some of the linked outlines also cover suspended growth. The scope here is an Echelon study choice. The actual exam form, difficulty and scoring cannot be inferred from these sets. Source labels distinguish recall and application only, so the underlying records cannot establish WPI's three-way cognitive distribution.

## Source accounting

| Echelon source package | Grade 1 | Grade 2 | Grade 3 | Grade 4 |
| --- | ---: | ---: | ---: | ---: |
| US banks | 799 | 834 | 835 | 894 |
| WPI class expansion | 51 | 45 | 52 | 43 |
| WPI gap-to-1,000 package | 150 | 121 | 113 | 63 |

These packages contain AI-authored Echelon study questions. Their folder names identify source material and imply no credential equivalence. New York licensing and experience guidance lives in the [grade guide](NY-NONACTIVATED-PREP.md#qualifications-and-records).

The totals include 55 / 66 / 84 / 64 equipment items from wastewater collection materials and 40 / 28 / 21 / 9 from water treatment materials. Only equipment upkeep and operation accept those transfers. The latter use an explicit list of general machinery items, such as pump curves, seals, vibration, motor drives, metering pumps, gauges and standby power. The remaining 905 / 906 / 895 / 927 items come from wastewater treatment banks.

The four sets contain **3,196 distinct prompts**. Each grade has 1,000 distinct prompts after normalizing numbers, case, punctuation and spacing. Shared fundamentals account for the overlap. Of the 3,196 items, 2,449 appear in one grade, 693 in two, 51 in three and 3 in all four. Students moving between grades can encounter the same question again.

## Verification and limits

Run `python3 -B scripts/ny-grade/nonactivated.py` from the repository root to regenerate both files. The [selector](../../scripts/ny-grade/nonactivated.py) uses the [local source loader](../../scripts/ny-grade/sources.py) and the [rational calculation check](../../scripts/ny-grade/collection.py). It never rewrites source questions, changes their values or imports them into a database.

- Source filters exclude release holds, known correction candidates, v2 packages, other jurisdictions’ credential rules and explicit state names and permit program identifiers such as WPDES. The selector also skips source IDs listed under recorded cue flags in US review summaries.
- Each selected item has four distinct choices, a matching key and an explanation. For all 550 calculation placements, the arithmetic expression reproduces the numeric answer at the displayed precision. The offline TypeScript assembler independently reproduced these checks and found worked steps for each calculation. Formula choice, units and assumptions still require technical review.
- Within a grade, the selector rejects repeated normalized prompts, repeated normalized explanations and repeated choice sets. It also checks overlapping wording, repeated operation patterns, output units and common scenarios. Close pairs can legitimately use the same equipment for a different diagnostic decision or an additional calculation step.
- Topic selection uses source metadata and question text. A reviewer should verify borderline assignments, technical and safety advice, plausible distractors, difficulty and remaining conceptual overlap before release. The existing public exercises and reserved mock questions are separate from these practice indexes.

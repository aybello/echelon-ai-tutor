# New York wastewater collection practice review

**Review status on December 20, 2026** — All 3,184 source questions in this candidate set carry the upstream `unreviewed` flag. Independent technical review and release approval remain outstanding. The index has no effect on course access or purchasing.

The [NYWEA voluntary collection route](https://nywea.org/operator-certification/voluntary-collections/) has four grades. The [collection reference notes](NY-COLLECTION-PREP.md) explain the linked WPI outlines, the distinction from treatment operator certification and the separate mock with 100 scored and ten unscored questions. This material provides independent practice. It carries no NYWEA endorsement or training credit.

## What each grade covers

Each domain count below includes calculations. The [profile](../../shared/nyExamPrep.ts) supplies the domain proportions and overall calculation totals, scaled to 1,000 questions. Practice distributes calculations across domains according to available problems. The mock follows its own published domain calculation counts.

| Grade | Equipment | Sewer operation and repair | Lift stations | System monitoring | Safety, security and administration | Total | Calculations |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 270 | 270 | 180 | 140 | 140 | 1,000 | 100 |
| 2 | 250 | 250 | 180 | 160 | 160 | 1,000 | 100 |
| 3 | 230 | 240 | 180 | 180 | 170 | 1,000 | 120 |
| 4 | 230 | 230 | 160 | 200 | 180 | 1,000 | 160 |

The progression moves from identifying equipment and recognizing hazards toward diagnosing field problems, comparing condition evidence and planning work across a system. The selection uses the source authors’ difficulty and application labels as estimates. These labels do not predict examination difficulty.

| Grade | Easy | Medium | Hard | Application | Primary emphasis |
| --- | ---: | ---: | ---: | ---: | --- |
| 1 | 519 | 442 | 39 | 481 | Components, basic checks, safe field response |
| 2 | 341 | 569 | 90 | 659 | Equipment selection, inspection, pump and sewer problems |
| 3 | 202 | 586 | 212 | 798 | Diagnosis, monitoring evidence and crew decisions |
| 4 | 116 | 503 | 381 | 884 | System performance, risk, planning and supervision |

## Provenance and reuse

The [grade index](../../content/ny-grade-practice/collection.json) and [topic index](../../content/ny-grade-practice/collection.topics.json) store Echelon source references. The 4,000 placements cover 3,184 distinct prompts and include 407 distinct calculation problems. Of these 3,184 prompts, 2,437 appear in one grade, 687 in two, 51 in three and nine in all four. The largest pairwise overlap is 357 between Grades 1 and 2.

| Source package | Distinct rows | Use |
| --- | ---: | --- |
| [US banks](../../content/us-banks/) | 2,420 | Technical field scenarios from 20 existing collection banks |
| [Exam bank expansion](../../content/exam-bank-expansion/) | 143 | Echelon class-based questions |
| [Gap to 1,000](../../content/exam-bank-gap-1000/) | 621 | Additional Echelon class-based questions |

The `wpi-classN-water-coll` folder names identify Echelon content organized by class. They establish neither ownership by WPI nor a credential crosswalk. The selector keeps these rows within one class of the target grade. State bank names record provenance. The selector screens the learner-facing material for local rules, named agencies, credential claims and non-US flow and distance units. The reserved New York mock, public guide questions and v2 banks are outside the inputs.

## Reproduction and review

Run `python3 scripts/ny-grade/collection.py` at the repository root. The [selector](../../scripts/ny-grade/collection.py) uses the shared [source exclusions](../../scripts/ny-grade/sources.py), including withheld items and known correction candidates. It maps each row to one study area, prioritizes grade fit and underused prompts, and fails if the count cannot be filled. Within each grade it rejects repeated normalized stems and explanations, equivalent option sets on conceptual questions and repeated calculation patterns. Weighted word overlap and a list of recurring field decisions screen for paraphrases. These are heuristics. Different questions can still test a common skill.

The review excluded the pump-ranking question at `gap:wpi-class4-water-coll:2588`. Energy intensity times volume yields baseline consumption. Estimating savings also requires the projected change in intensity at an equivalent operating duty. The selector rejects megalitre units and imported Roman-numeral class labels in learner-facing text.

Five US source banks ask for an unconditional minimum spoil-pile setback. The selector excludes that repeated prompt. [29 CFR 1926.651(j)(2)](https://www.osha.gov/laws-regs/regulations/standardnumber/1926/1926.651) permits a setback of at least two feet, sufficient retaining devices or a combination of both for the falling or rolling hazard.

Two runs with different Python hash seeds produced byte-identical indices. The [server assembler](../../server/nyGrade/assemble.ts) accepted the four sets and checked four distinct choices, keyed answer consistency and the calculation steps. The selector also evaluated arithmetic using rational numbers with final rounding to the printed precision. These checks establish arithmetic agreement with the supplied expression. A reviewer still needs to confirm that the expression models the scenario, verify the field decisions and distractors, and check topic fit and regulatory scope before release.

# New York drinking water treatment practice

The [grade indexes](../../content/ny-grade-practice/treatment.json) select 1,000 questions for each of five treatment grades. Across the five sets there are **3,347 distinct prompts**, including 553 calculations. The 5,000 placements include shared technical fundamentals. Two grades share between 98 and 322 questions. The IIB and IB sets overlap by 287 questions, while IIA and IA share 187.

These are independent Echelon study sets. [Table 5-4.2](https://www.law.cornell.edu/regulations/new-york/10-NYCRR-5-4.2) establishes the plant and operator assignments. [Table 5-4.3](https://www.law.cornell.edu/regulations/new-york/10-NYCRR-5-4.3) covers qualifications and job skills. The subject mix and difficulty progression are editorial choices. The [grade guides](NY-WATER-TREATMENT-PREP.md) describe the evidence and the limits of the review. There is no verified crosswalk to WPI classes or official per-topic testing weight here.

## Practice progression

- **C** emphasizes basic treatment, small-system equipment, well operation, chemical feeds, residual checks and sample collection. Classification depends on the approved basic treatment and design population of 1,000 or fewer. The generator favors small examples by screening out explicit MGD rates above 0.5 for technical exercises. This editorial preference has no regulatory significance.
- **IIB and IB** emphasize wells, iron and manganese, conditioning, disinfection and equipment. The B pathway also includes eligible filtration-avoidance systems without clarification. IB adds more supervision, plant reliability and multistep calculations.
- **IIA and IA** include clarification, process control and filtration for filtered surface water and filtered groundwater under direct surface influence. IA places more emphasis on plant management and complex calculations. The I/II split for A and B uses design capacity above 2.5 MGD versus 2.5 MGD or less. The scale of an exercise does not assign the plant's legal grade.

The [subject map](../../content/ny-grade-practice/treatment.topics.json) assigns one primary subject per prompt. A question requiring arithmetic appears under treatment calculations even when it involves filtration or a chemical feed.

| Study filter | C | IIB | IB | IIA | IA |
| --- | ---: | ---: | ---: | ---: | ---: |
| New York operator roles | 10 | 10 | 10 | 10 | 10 |
| Sources and water quality | 95 | 100 | 85 | 40 | 30 |
| Chemical treatment and feed | 200 | 215 | 155 | 140 | 100 |
| Coagulation and clarification | 0 | 0 | 0 | 115 | 115 |
| Filtration and backwash | 65 | 65 | 40 | 135 | 110 |
| Disinfection and CT | 120 | 105 | 80 | 110 | 75 |
| Specialized treatment | 0 | 55 | 85 | 40 | 65 |
| Sampling and laboratory | 115 | 95 | 75 | 85 | 75 |
| Equipment and hydraulics | 110 | 85 | 85 | 60 | 45 |
| Safety and emergencies | 90 | 65 | 55 | 60 | 45 |
| Operations and compliance | 75 | 55 | 160 | 55 | 150 |
| Treatment calculations | 120 | 150 | 170 | 150 | 180 |
| **Total** | **1,000** | **1,000** | **1,000** | **1,000** | **1,000** |

## Provenance and review limits

The [generator](../../scripts/ny-grade/treatment.py) selects Echelon material from 23 [US treatment banks](../../content/us-banks/) and four internal water treatment classes in the [expansion](../../content/exam-bank-expansion/) and [gap](../../content/exam-bank-gap-1000/) packages. There are 2,850 distinct US-bank prompts, 62 expansion prompts and 435 gap prompts. This selection uses no v2 banks. Every selected row retains its original source review label of `unreviewed`. Separate package-level review records exist. A successful build alone cannot certify individual questions or authorize sale.

| Grade | NY bank | Other US banks | Expansion | Gap | Easy | Medium | Hard |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| C | 122 | 748 | 23 | 107 | 355 | 596 | 49 |
| IIB | 125 | 701 | 30 | 144 | 174 | 615 | 211 |
| IB | 86 | 765 | 11 | 138 | 47 | 633 | 320 |
| IIA | 115 | 658 | 31 | 196 | 261 | 575 | 164 |
| IA | 79 | 774 | 7 | 140 | 50 | 613 | 337 |

Only the New York bank supplies operator qualification questions. The [source reader](../../scripts/ny-grade/sources.py) projects the [New York correction plan](NY-WATER-BANK-REVIEW.md) in memory and excludes release holds and known correction targets in the supplemental packages. Thirteen different treatment edits appear across the indexes. The generator screens the technical supplements for other jurisdictions' licensing, training and rules, including references in distractors and explanations. Questions about general US federal requirements can remain. The generator also omits selected chlorine leak testing and re-entry advice pending specialist review.

## Reproduction and checks

From the repository root, run `python3 -B scripts/ny-grade/treatment.py` to regenerate the two treatment indexes. The script reads local files only. Review any differences before updating the central inventory.

- The generator masks numeric substitutions and punctuation, selects one canonical source per stem across grades, and compares word overlap in prompts and answer explanations within each grade. The calculation check rejects a repeated expression pattern with the same normalized output unit. Each set had 1,000 distinct masked prompts and 1,000 distinct masked explanations. Related concepts and scenarios can still recur.
- Every set retains the original options and has exactly 250 keys in each answer position. The [repository answer-cue check](../../scripts/lib/oitAnswerCues.mjs) reported zero individual flags across the five sets. The correct choice was strictly longest on 19.5–23.5% of conceptual questions and strictly shortest on 16.8–20.9%.
- The generator recomputed each stored arithmetic expression with rational numbers and checked the keyed number and unit. The [TypeScript assembler](../../server/nyGrade/assemble.ts) independently checked all 770 calculation placements at the printed precision, including the worked-step format. A recomputed expression can still model the wrong premise.
- Before publication, have a qualified reviewer check the scope of the primary subject labels, comparable scenarios, safety instructions, current federal and state language, numerical assumptions and answer rationales. Preserve the corrected C/D distinction when comparing notes, feedback and served content. No official approval, training credit, live correction or activation follows from these indexes.

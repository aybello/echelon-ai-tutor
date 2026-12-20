# New York activated sludge practice review

The [grade index](../../content/ny-grade-practice/activated.json) assigns 1,000 Echelon wastewater treatment practice items to each of 1A, 2A, 3A and 4A. The [subject index](../../content/ny-grade-practice/activated.topics.json) places each item in one of four study areas. These are candidates for review. **Every selected source row is marked `unreviewed`.** This package grants no access, approval, course credit or certification.

## Scope by grade

The [New York grade guide](NY-ACTIVATED-PREP.md) links each grade to its NYWEA-listed WPI outline. The table uses the four subject counts and total calculation count from each outline, scaled to 1,000 practice items. Parentheses give the number of calculations **included** in each subject.

| Grade | Equipment | Process control | Laboratory | Security, safety and administration | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1A | 390 (0) | 380 (90) | 100 (10) | 130 (0) | 1,000 (100) |
| 2A | 370 (25) | 400 (65) | 100 (20) | 130 (10) | 1,000 (120) |
| 3A | 300 (50) | 400 (60) | 150 (20) | 150 (10) | 1,000 (140) |
| 4A | 280 (70) | 420 (80) | 150 (0) | 150 (10) | 1,000 (160) |

The split of calculations **within** subjects differs from the scaled outlines. To avoid repeating laboratory problems, 2A moves five calculation slots apiece to equipment and process control. Grade 3A moves ten apiece. Grade 4A moves 40 slots from administration to process control because few distinct technical administration calculations survived screening. The [separate mock selector](../../server/wastewaterCourses/nyMock.ts) has its own pool and weighting.

- **1A** emphasizes equipment purpose, rounds, aeration and return solids basics. It includes introductory pond and attached-growth material from the Class I outline.
- **2A** emphasizes measurements, control changes, calibration and interpretation. It retains attached-growth equipment and process fundamentals.
- **3A** emphasizes troubleshooting, process capacity, solids retention, digestion and recycle streams.
- **4A** emphasizes system constraints, stability, energy, planning and supervision. Both upper grades omit pond and attached-growth study questions.

## Selection and traceability

| Grade | US wastewater banks | Class expansion | Class gap package | Activated sludge and related cues | Source difficulty, easy / medium / hard |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1A | 789 | 81 | 130 | 333 | 325 / 609 / 66 |
| 2A | 801 | 63 | 136 | 319 | 271 / 598 / 131 |
| 3A | 776 | 82 | 142 | 349 | 208 / 577 / 215 |
| 4A | 935 | 64 | 1 | 372 | 137 / 550 / 313 |

The cue count measures how often a prompt or keyed answer mentions activated sludge or related work such as mixed liquor, secondary clarification, nitrification, nutrient removal and settling. It overlaps the subject counts above. The [generator](../../scripts/ny-grade/activated.py) uses it as a coverage check and leaves room for other plant work. It does not establish exclusive relevance to activated sludge. Difficulty labels come from Echelon’s source files. They have no statistical calibration against a live test.

The [source loader](../../scripts/ny-grade/sources.py) reads Echelon’s US technical banks and WPI-labelled class supplements. The questions were authored for Echelon. WPI and state program names describe the original audience. They imply no regulator endorsement or credential equivalence. Class I through IV and Texas D through A influence the ranking as indicators of increasing depth. Each bank also draws on common operator fundamentals. The selector screens learner-facing text, distractors, working and explanations for outside licensing rules and jurisdiction cues. The original package and question number remain available in the index for review.

Across the four sets, 4,000 placements correspond to **3,855 distinct source records** and **3,845 distinct number-normalized prompts**. Pairs of grades share between 8 and 47 normalized prompts. Within each grade the selector excludes repeated normalized prompts, repeated answer sets, similar wording and recurring calculation patterns. Some topics recur in different operating situations. Automated comparisons cannot identify every paraphrase.

## Verification and remaining review

From the repository root, run `python3 -B scripts/ny-grade/activated.py` to regenerate both indexes. Repeating the generation produced identical files. The selector changes no source question, answer or review flag. It skips withheld and flagged IDs supplied by the common loader and uses no v2 or mock sources.

The [server assembler](../../server/nyGrade/assemble.ts) loaded all four sets with 1,000 distinct prompts apiece, four separate choices per item and consistent stored answer keys. Python and TypeScript both recomputed the stored expressions for the 520 calculation placements and checked rounding against the keyed result. A separate comparison found no normalized prompt in common with the reserved New York wastewater mock pools.

Before release, a wastewater reviewer should verify each technical claim, safety procedure, distractor, explanation, unit, calculation setup and grade assignment. Prioritize assumptions about return and waste flows, clarifier loading, oxygen demand, solids inventory, permit-specific reporting and emergency response. Arithmetic checks only confirm the supplied expression’s result. Keep eligibility and certification guidance in the New York guide and use the applicant’s full NYWEA grade for study selection.

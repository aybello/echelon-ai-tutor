# Shared distribution and wastewater treatment practice

Reviewed December 24, 2026. The scope includes all 500 prompts, choices, keys, explanations, calculation steps and 21 chapter notes in the two pinned banks. Independent arithmetic agreed with all 112 original numerical answers at the stated precision. The [six study paths](../../client/src/lib/usStudyPaths/abcOperations.ts) add 21 operating cases across all 21 chapters.

| Course | Conceptual | Calculations | Questions revised | Chapter notes revised | Cases |
| --- | ---: | ---: | ---: | ---: | ---: |
| Water distribution | 200 | 50 | 94 | 10 | 10 |
| Wastewater treatment | 188 | 62 | 87 | 11 | 11 |

The [2025 WPI outlines](https://gowpi.org/services/2025-need-to-know-criteria/) describe the standardized forms for Classes I through IV. Each specifies 100 scored multiple-choice items and up to ten extra unidentified pretest questions. Calculations are included in the scored total. Candidates should confirm the applicable class and edition with their certification authority. The shared banks use US customary units. The standardized outlines also describe metric inputs. This review makes no claim that a shared bank matches all classes or a customized form.

## Water distribution

The [Class I distribution table](https://gowpi.org/wp-content/uploads/2026/04/WaterDistribution-%E2%80%93-Class-1_mh-fin.pdf) allocates 35, 30, 15 and 20 questions across four areas and includes nine calculations. Class II through IV have their own tables. The plans address pressure loss, tank turnover, chlorine fractions, cross-connections and safe work.

- Question 168 and the residual plan distinguish the routine-positive repeat set from E. coli notification. See [40 CFR 141.858](https://www.law.cornell.edu/cfr/text/40/141.858) and [141.861](https://www.law.cornell.edu/cfr/text/40/141.861). Check the approved siting plan, state directions and exceptions for single connections.
- The original 208 repeats a velocity calculation. The [reviewed reference correction](../../content/us-reference-review-2026-12/corrections.json) asks for volumetric flow instead. An 8-inch bore at 3 ft/s gives 0.785 × (8/12)² × 3 × 7.48 × 60, rounded to 470 gpm. The stored import metadata still describes the old ft/s exercise. The verification script checks the replacement against its new units and equation.
- Questions 225, 243 and 247 now specify a vented tank, zero initial chlorine residual and comparable free chlorine measurements. These three accept the exact original and the exact earlier correction. The [separate clarification for 243](../../content/us-reference-review-2026-12/clarifications.json) is already the target. Later local changes are preserved.
- Relevant safety references include [permit spaces](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.146), [control of hazardous energy](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.147) and [heat emergencies](https://www.osha.gov/heat-exposure/illness-first-aid). Site procedures, applicable state requirements and emergency instructions govern field work.

## Wastewater treatment

The [Class I wastewater treatment table](https://gowpi.org/wp-content/uploads/2026/04/WastewaterTreatment-%E2%80%93-Class-1_mh-fin.pdf) assigns 39, 38, 10 and 13 questions to the four content areas. Ten calculations are included. Practice cases address peaks, solids balances, filter loading, laboratory checks and permit interpretation.

- Questions 120 and 246 compare matching fractions and flow-proportional results. Question 142 applies the 15-minute pH holding time in [40 CFR 136.3, Table II](https://www.law.cornell.edu/cfr/text/40/136.3). The permit sets the compliance location and reporting obligations. See [40 CFR 122.41](https://www.law.cornell.edu/cfr/text/40/122.41).
- Question 238 distinguishes a measured 40% decrease in volatile mass from proof of destruction. The fixed mass increases 300 lb/day. Resolve the discrepancy before drawing a process conclusion.
- Question 248 requires combining two equal-flow trains before computing removal, replacing a repeated direct calculation. The original answer position remains unchanged.

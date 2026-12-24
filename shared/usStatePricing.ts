/**
 * Echelon Institute — US state-bank individual pricing (USD).
 *
 * The US state practice banks are sold in US dollars (the CAD catalogue is a
 * separate currency and is NOT changed by this file). Prices are a level-based
 * ladder in USD cents:
 *
 *   Tier 1  (entry)        US$79   — Grade/Level/Class I · 1 · D · E · D1 · T1 · CS1
 *   Tier 2  (standard)     US$129  — Grade/Class II · 2 · C, and generic single-
 *                                    license certs with no published sub-level
 *   Tier 3  (advanced)     US$179  — Grade/Class III · 3 · B
 *   Tier 4  (top)          US$229  — Grade/Class IV · 4 · A
 *
 * Rules applied to assign each bank's tier (see US_STATE_USD_PRICE_CENTS):
 *   • An explicit single level maps to its tier.
 *   • A level RANGE (e.g. "Classes I–III", "Class A–D", "Grades IA–II") is
 *     priced at the ENTRY (lowest) level of the range — the accessible price
 *     for a bank that also serves higher levels.
 *   • A cert with no published sub-level (a single generic operator license) is
 *     priced at the standard Tier 2.
 *
 * Note (by design): a broad range bank can therefore sit at Tier 1 while a
 * generic single-license bank sits at Tier 2. That follows directly from the
 * "ranges at entry level" rule and is intentional; flip individual entries
 * below if a different position is wanted.
 *
 * These prices do NOT make a bank purchasable. A product is only sellable once
 * it is added to the commercial release allowlist, which this file never does.
 */

import { US_STATE_PRACTICE_BANKS, type StatePracticeCourseKey } from "./pennsylvaniaBanks";

export const US_STATE_USD_TIERS = {
  entry: 7900,
  standard: 12900,
  advanced: 17900,
  top: 22900,
} as const;

// Explicit keys keep a new Canadian course out of US checkout until it has
// an approved tier. Class I drinking-water courses have dedicated US keys.
export const US_SHARED_WPI_PRICES: Readonly<Partial<Record<string, number>>> = {
  "wpi-class1-wastewater": US_STATE_USD_TIERS.entry,
  "wpi-class1-water-coll": US_STATE_USD_TIERS.entry,
  "wpi-class2-water": US_STATE_USD_TIERS.standard,
  "wpi-class2-water-dist": US_STATE_USD_TIERS.standard,
  "wpi-class2-wastewater": US_STATE_USD_TIERS.standard,
  "wpi-class2-water-coll": US_STATE_USD_TIERS.standard,
  "wpi-class3-water": US_STATE_USD_TIERS.advanced,
  "wpi-class3-water-dist": US_STATE_USD_TIERS.advanced,
  "wpi-class3-wastewater": US_STATE_USD_TIERS.advanced,
  "wpi-class3-water-coll": US_STATE_USD_TIERS.advanced,
  "wpi-class4-water": US_STATE_USD_TIERS.top,
  "wpi-class4-water-dist": US_STATE_USD_TIERS.top,
  "wpi-class4-wastewater": US_STATE_USD_TIERS.top,
  "wpi-class4-water-coll": US_STATE_USD_TIERS.top,
};

export type UsStateUsdTier = keyof typeof US_STATE_USD_TIERS;

const E = US_STATE_USD_TIERS.entry;
const S = US_STATE_USD_TIERS.standard;
const A = US_STATE_USD_TIERS.advanced;
const T = US_STATE_USD_TIERS.top;

/**
 * Explicit USD price (cents) for every US state practice bank. Kept as a
 * literal table rather than parsed from labels so that each live price is
 * auditable and cannot shift from a label edit. The trailing comment on each
 * line records the level signal the tier was taken from.
 */
export const US_STATE_USD_PRICE_CENTS: Record<StatePracticeCourseKey, number> = {
  // Pennsylvania
  "pa-class-e-water-distribution": E,              // Class E (entry)
  "pa-wastewater-collection-e4": E,                // Class E, Subclass 4 (entry)
  "pa-wastewater-treatment-part1-general": E,      // Part I General (entry)
  "pa-water-treatment": S,                         // Part I + Conventional Filtration (no sub-level)

  // Florida
  "fl-water-distribution-l3": S,                   // Level 3 (entry level; Level 1 is highest). Owner set US$129.
  "fl-water-treatment-c": S,                       // Class C
  "fl-wastewater-treatment": E,                    // Class A–D → entry D
  "fl-water-treatment-d": E,                       // Class D
  "fl-water-treatment-b": A,                       // Class B
  "fl-water-treatment-a": T,                       // Class A
  "fl-water-distribution-l2": A,                   // Level 2 (Level 1 is highest)
  "fl-water-distribution-l1": T,                   // Level 1 (highest)
  "fl-wastewater-treatment-d": E,                  // Class D
  "fl-wastewater-treatment-c": S,                  // Class C
  "fl-wastewater-treatment-b": A,                  // Class B
  "fl-wastewater-treatment-a": T,                  // Class A

  // California
  "ca-wastewater-collection-csm1": E,              // Grade 1
  "ca-water-distribution-d1": E,                   // Grade D1 (entry)
  "ca-water-treatment-t1": E,                      // Grade T1 (entry)
  "ca-wastewater-treatment": S,                    // Grades II–III → entry II
  "ca-water-treatment-t2": S,                      // Grade T2
  "ca-water-treatment-t3": A,                      // Grade T3
  "ca-water-treatment-t4": T,                      // Grade T4
  "ca-water-treatment-t5": S,                      // Grade T5: owner set the standard price, as the exam is oral
  "ca-water-distribution-d2": S,                   // Grade D2
  "ca-water-distribution-d3": A,                   // Grade D3
  "ca-water-distribution-d4": T,                   // Grade D4
  "ca-water-distribution-d5": T,                   // Grade D5
  "ca-wastewater-treatment-i": E,                  // Grade I
  "ca-wastewater-treatment-iv": T,                 // Grade IV
  "ca-wastewater-treatment-v": T,                  // Grade V
  "ca-wastewater-collection-csm2": S,              // Grade 2
  "ca-wastewater-collection-csm3": A,              // Grade 3
  "ca-wastewater-collection-csm4": T,              // Grade 4

  // New Mexico
  "nm-cs1-wastewater-collection": E,               // Level 1 (CS1)
  "nm-water-distribution-ds1": E,                  // Level 1 (DS1)
  "nm-water-treatment": S,                         // Water Supply Operator (no sub-level)
  "nm-wastewater-treatment": S,                    // Public Wastewater Facility Operator (no sub-level)

  // Texas
  "tx-wastewater-d": E,                            // Class D
  "tx-wastewater-treatment-c": S,                  // Class C
  "tx-wastewater-b": A,                            // Class B
  "tx-wastewater-a": T,                            // Class A
  "tx-water-c": S,                                 // Class C
  "tx-water-b": A,                                 // Class B
  "tx-water-a": T,                                 // Class A
  "tx-water-c-distribution": S,                    // Class C
  "tx-water-c-groundwater": S,                     // Class C
  "tx-water-c-surface": S,                         // Class C
  "tx-water-b-distribution": A,                    // Class B
  "tx-water-b-groundwater": A,                     // Class B
  "tx-water-b-surface": A,                         // Class B
  "tx-wastewater-collection-i": E,                 // Class I
  "tx-wastewater-collection-ii": S,                // Class II
  "tx-wastewater-collection-iii": A,               // Class III

  // Utah
  "ut-water-distribution-d1": E,                   // Grade I (D1)
  "ut-water-treatment": E,                         // Grades I–IV → entry I
  "ut-wastewater-treatment": E,                    // Grades I–IV → entry I
  "ut-wastewater-collection": E,                   // Grades I–IV → entry I

  // Louisiana
  "la-water-distribution": E,                      // Classes 1–4 → entry 1
  "la-water-treatment": E,                         // Class 1–4 → entry 1
  "la-wastewater-treatment": E,                    // Class 1–4 → entry 1
  "la-wastewater-collection": E,                   // Class 1–4 → entry 1

  // Delaware
  "de-wastewater-treatment": E,                    // Levels I–II → entry I
  "de-water-treatment": S,                         // base license + endorsements (no sub-level)
  "de-water-distribution": S,                      // base license + endorsement (no sub-level)

  // Kentucky
  "ky-water-treatment-surface": E,                 // Classes I–III → entry I
  "ky-water-treatment-groundwater": E,             // Classes I–III → entry I
  "ky-water-distribution": E,                      // Classes I–III → entry I
  "ky-wastewater-treatment": E,                    // Classes I–IV → entry I
  "ky-wastewater-collection": E,                   // Classes I–IV → entry I

  // Nebraska
  "ne-water-operator-grade-iv": T,                 // Grade IV
  "ne-water-treatment": S,                         // Water Treatment Operator (no sub-level)
  "ne-wastewater-treatment": S,                    // Wastewater Treatment Facility Operator (no sub-level)

  // North Dakota
  "nd-water-distribution": E,                      // Grades IA–II → entry IA
  "nd-water-treatment": S,                         // Water Treatment Plant Operator (no sub-level)
  "nd-wastewater-treatment": S,                    // Wastewater Treatment Plant Operator (no sub-level)
  "nd-wastewater-collection": S,                   // Wastewater Collection System Operator (no sub-level)

  // Wisconsin
  "wi-wastewater-general": S,                      // General Exam (no sub-level)
  "wi-water-treatment": S,                         // Subclass S (category, not a grade)
  "wi-water-distribution": S,                      // Subclass D (category, not a grade)
  "wi-wastewater-ss-basic": E,                     // Subclass SS basic (entry)

  // New Hampshire / NEWEA
  "newea-collection-grade-1": E,                   // Grade I

  // Ohio
  "oh-water-treatment": S,                         // Water Supply Operator (no sub-level)
  "oh-water-distribution": E,                      // Class I–II → entry I
  "oh-wastewater-treatment": S,                    // Water Reclamation Operator (no sub-level)
  "oh-wastewater-collection": E,                   // Class I–II → entry I

  // North Carolina
  "nc-water-treatment": S,                         // Water Treatment Facility Operator (no sub-level)
  "nc-water-distribution": S,                      // Water Distribution Operator (no sub-level)
  "nc-wastewater-treatment": E,                    // WW-1 to WW-4 → entry 1
  "nc-wastewater-collection": E,                   // CS-1 to CS-4 → entry 1

  // Multi-state (ABC/WPI reference)
  "abc-water-treatment": S,                        // multi-state reference (no sub-level)
  "abc-water-distribution": S,                     // multi-state reference (no sub-level)
  "abc-wastewater-treatment": S,                   // multi-state reference (no sub-level)
  "abc-wastewater-collection": S,                  // multi-state reference (no sub-level)

  // Illinois
  "il-water-supply": S,                            // treatment & distribution (no sub-level)
  "il-wastewater-treatment": E,                    // Class 1–4 → entry 1
  "il-wastewater-collection": S,                   // Collection System Operator (no sub-level)

  // Michigan
  "mi-water-treatment": S,                         // limited & complete treatment (no sub-level)
  "mi-water-distribution": S,                      // Water Distribution Operator (no sub-level)
  "mi-wastewater-treatment": E,                    // Class A–D → entry D

  // New York
  "ny-water-treatment": S,                         // surface & groundwater (no sub-level)
  "ny-water-distribution": S,                      // Water Distribution Operator (no sub-level)

  // Indiana
  "in-water-treatment": S,                         // WT grades (no single published level)
  "in-water-distribution": S,                      // DSS/DSM/DSL (no single published level)
  "in-wastewater-treatment": E,                    // municipal I-SP to IV → entry I

  // Minnesota
  "mn-water-supply": E,                            // Class A–E → entry E
  "mn-wastewater-treatment": E,                    // Class A–D → entry D
  "mn-wastewater-collection": S,                   // Type S (category, not a grade)

  // Oklahoma
  "ok-water-treatment": E,                         // (A–D) → entry D
  "ok-water-distribution": S,                      // Water Distribution Technician (no sub-level)
  "ok-wastewater-treatment": E,                    // (A–D) → entry D
  "ok-wastewater-collection": S,                   // Wastewater Collection Technician (no sub-level)

  // Kansas
  "ks-water-supply": E,                            // Small, Class 1–4 → entry 1
  "ks-wastewater-treatment": E,                    // Small, Class 1–4 → entry 1

  // West Virginia
  "wv-water-treatment": S,                         // Water Treatment Operator (no sub-level)
  "wv-water-distribution": S,                      // Water Distribution Operator (no sub-level)
  "wv-wastewater-treatment": S,                    // Wastewater Treatment Works Operator (no sub-level)

  // Rhode Island
  "ri-wastewater-treatment": S,                    // Wastewater Treatment Facility Operator (no sub-level)

  // Arkansas
  "ar-wastewater-treatment": S,                    // Wastewater Treatment Operator (no sub-level)

  // Colorado (independent practice; range banks priced at entry level)
  "co-water-treatment": E,
  "co-water-distribution": E,
  "co-wastewater-treatment": E,
  "co-wastewater-collection": E,

  // Iowa (independent practice; range banks priced at entry level)
  "ia-water-treatment": E,
  "ia-water-distribution": E,
  "ia-wastewater-treatment": E,
  "ia-wastewater-collection": E,

  // Mississippi (independent practice; range banks priced at entry level)
  "ms-water-treatment": E,
  "ms-water-distribution": E,
  "ms-wastewater-treatment": E,
  "ms-wastewater-collection": E,

  // Missouri (independent practice; range banks priced at entry level)
  "mo-water-treatment": E,
  "mo-water-distribution": E,
  "mo-wastewater-treatment": E,
  "mo-wastewater-collection": E,

  // Vermont (independent practice; range banks priced at entry level)
  "vt-water-treatment": S,
  "vt-water-distribution": E,
  "vt-wastewater-treatment": E,
  "vt-wastewater-collection": S,
};

/** USD price (cents) for a state bank, or undefined if the key is unknown. */
export function usStateUsdPriceCents(courseKey: string): number | undefined {
  return (US_STATE_USD_PRICE_CENTS as Record<string, number>)[courseKey];
}

/** Every state-bank key carries a price; guards against a bank added without one. */
export const US_STATE_BANK_KEYS: readonly StatePracticeCourseKey[] =
  US_STATE_PRACTICE_BANKS.map(bank => bank.courseKey);

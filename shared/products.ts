import { QUEBEC_PRACTICE_BANKS } from "./quebecBanks";
/**
 * Echelon Institute — Shared Product Catalog
 *
 * This is the SINGLE SOURCE OF TRUTH for all product keys, prices, names,
 * and study paths. Both the server (Stripe billing) and the client (Pricing page)
 * import from here. Never duplicate this data.
 *
 * Prices:
 *   priceCAD — Canadian dollars, in cents (e.g. 4900 = CA$49.00)
 *
 * Canadian individual products charge CAD. US offers use usPricedProduct,
 * including the shared WPI courses that retain the same entitlement in Canada.
 * Historical pre-cutover USD sessions for older CAD keys retain their compatibility allowlist.
 */

import { isNovaScotiaCourseSupported } from "./novaScotiaPreparation";
import { US_STATE_PRACTICE_BANKS } from "./pennsylvaniaBanks";
import { TEXAS_ELECTRICIAN, TEXAS_ELECTRICIAN_MOCK_POOL_SIZE } from "./texasElectricianBlueprint";
import { tradeForCourse } from "./trades";
import { wastewaterPassName, wastewaterPaths, wastewaterProductKey, wastewaterStreams, wastewaterStudyHref } from "./wastewaterPaths";
import { US_SHARED_WPI_PRICES, US_STATE_USD_TIERS, usStateUsdPriceCents } from "./usStatePricing";
import { INDIVIDUAL_PRICES_CAD } from "./pricingCatalogue";

export interface EchelonProduct {
  key: string;
  name: string;
  shortName: string;
  description: string;
  priceCAD: number; // cents
  /**
   * Native sale currency. Omitted means "cad" (the whole Canadian catalogue).
   * US state banks are sold in USD and set this to "usd".
   */
  currency?: "cad" | "usd";
  /**
   * USD price in cents, set only for currency: "usd" products. For those
   * products priceCAD mirrors this value defensively so no code path can ever
   * resolve a zero amount; the real charge currency is governed by `currency`.
   */
  priceUSD?: number;
  examTypes: string[];
  badge?: string;
  highlight?: boolean;
}

export interface ProductStudyPaths {
  quizPath: string;
  mockPath: string;
}

// ── Individual Products ───────────────────────────────────────────────────────

// These descriptions are also sent to checkout. Show current inventory in the course UI.
export const INDIVIDUAL_PRODUCTS: EchelonProduct[] = [
  {
    key: "oit",
    shortName: "OIT",
    name: "OIT Practice Pass",
    description: "Full OIT (Operator-in-Training) question bank with adaptive difficulty, AI Tutor and score history. Unlimited attempts.",
    priceCAD: 4900,
    examTypes: ["oit"],
  },
  {
    key: "oit-ww",
    shortName: "OIT Wastewater",
    name: "OIT Wastewater Practice Pass",
    description: "Full OIT Wastewater question bank covering wastewater collection, treatment principles, and Ontario O. Reg. 129/04. Adaptive difficulty, AI Tutor, score history. Unlimited attempts.",
    priceCAD: 4900,
    examTypes: ["oit-ww"],
  },
  {
    key: "class1-water",
    shortName: "Class 1 Water",
    name: "Class 1 Water Treatment Practice Pass",
    description: "Full Class 1 Water Treatment question bank with adaptive difficulty, AI Tutor and score history. Unlimited attempts.",
    priceCAD: 9900,
    examTypes: ["class1-water"],
  },
  {
    key: "class2-water",
    shortName: "Class 2 Water",
    name: "Class 2 Water Treatment Practice Pass",
    description: "Full Class 2 Water Treatment question bank across 5 modules with adaptive difficulty, AI Tutor and score history. Unlimited attempts.",
    priceCAD: 14900,
    examTypes: ["class2-water"],
  },
  {
    key: "class3-water",
    shortName: "Class 3 Water",
    name: "Class 3 Water Treatment Practice Pass",
    description: "Full Class 3 Water Treatment question bank with adaptive difficulty, AI Tutor and score history. Unlimited attempts.",
    priceCAD: 24900,
    examTypes: ["class3-water"],
  },
  {
    key: "class4-water",
    shortName: "Class 4 Water",
    name: "Class 4 Water Treatment Practice Pass",
    description: "Full Class 4 Water Treatment question bank with adaptive difficulty, AI Tutor and score history. Unlimited attempts.",
    priceCAD: 29900,
    examTypes: ["class4-water"],
  },
  {
    key: "class1-ww",
    shortName: "Class 1 Wastewater",
    name: "Class 1 Wastewater Treatment Practice Pass",
    description: "Full Class 1 Wastewater Treatment question bank with adaptive difficulty, AI Tutor and score history. Unlimited attempts.",
    priceCAD: 9900,
    examTypes: ["class1-ww"],
  },
  {
    key: "class2-ww",
    shortName: "Class 2 Wastewater",
    name: "Class 2 Wastewater Treatment Practice Pass",
    description: "Full Class 2 Wastewater Treatment question bank with adaptive difficulty, AI Tutor and score history. Unlimited attempts.",
    priceCAD: 14900,
    examTypes: ["class2-ww"],
  },
  {
    key: "class3-ww",
    shortName: "Class 3 Wastewater",
    name: "Class 3 Wastewater Treatment Practice Pass",
    description: "Full Class 3 Wastewater Treatment question bank with adaptive difficulty, AI Tutor and score history. Unlimited attempts.",
    priceCAD: 24900,
    examTypes: ["class3-ww"],
  },
  {
    key: "class4-ww",
    shortName: "Class 4 Wastewater",
    name: "Class 4 Wastewater Treatment Practice Pass",
    description: "Full Class 4 Wastewater Treatment question bank with adaptive difficulty, AI Tutor and score history. Unlimited attempts.",
    priceCAD: 29900,
    examTypes: ["class4-ww"],
  },
  {
    key: "wqa",
    shortName: "WQA",
    name: "WQA Practice Pass",
    description: "Full Water Quality Analyst question bank with adaptive difficulty, AI Tutor and score history. Unlimited attempts.",
    priceCAD: 14900,
    examTypes: ["wqa"],
  },
  // ── WPI (BC / AB / SK / MB / US) ─────────────────────────────────────────
  {
    key: "wpi-class1-water",
    shortName: "WPI Class I Water",
    name: "WPI Class I Water Treatment Practice Pass",
    description: "WPI Class I Water Treatment — practice questions across 5 modules. Aligned with WPI Need-to-Know Criteria. Echelon is an independent preparation provider. Confirm your authority's current requirements. Adaptive difficulty, AI Tutor, score history. Unlimited attempts.",
    priceCAD: 14900,
    examTypes: ["wpi-class1-water"],
  },
  // ── US Class I (dedicated US-authored banks) ─────────────────────────────
  {
    key: "us-class1-water",
    shortName: "US Class I Water",
    name: "US Class I Water Treatment Practice Pass",
    description: "US Class I Water Treatment — original practice questions across 5 modules, written against the WPI Class 1 Water Treatment Need-to-Know Criteria with cited public sources and worked solutions. Echelon is an independent preparation provider and is not endorsed by WPI or any state agency. Confirm your state's current requirements. Adaptive difficulty, AI Tutor, score history. Unlimited attempts.",
    currency: "usd",
    priceUSD: 12900,
    priceCAD: 12900, // defensive mirror; sale currency is USD
    examTypes: ["us-class1-water"],
  },
  {
    key: "us-class1-water-dist",
    shortName: "US Class I Distribution",
    name: "US Class I Water Distribution Practice Pass",
    description: "US Class I Water Distribution — original practice questions across 4 modules, written against the WPI Class 1 Water Distribution Need-to-Know Criteria with cited public sources and worked solutions. Echelon is an independent preparation provider and is not endorsed by WPI or any state agency. Confirm your state's current requirements. Adaptive difficulty, AI Tutor, score history. Unlimited attempts.",
    currency: "usd",
    priceUSD: 12900,
    priceCAD: 12900, // defensive mirror; sale currency is USD
    examTypes: ["us-class1-water-dist"],
  },
  {
    key: "us-texas-class-d-water",
    shortName: "Texas Class D Water",
    name: "Texas Class D Water Practice Pass",
    description: "Texas Class D Water — original practice questions across 8 modules, based on the public TCEQ Class D topic scope, with worked calculation steps, AI Tutor explanations and a timed mock exam. Echelon is an independent preparation provider and is not endorsed by TCEQ. Confirm your eligibility and current requirements with TCEQ.",
    currency: "usd",
    priceUSD: 12900,
    priceCAD: 12900, // defensive mirror; sale currency is USD
    examTypes: ["us-texas-class-d-water"],
  },
  {
    key: "wpi-class2-water",
    shortName: "WPI Class II Water",
    name: "WPI Class II Water Treatment Practice Pass",
    description: "WPI Class II Water Treatment — practice questions across 5 advanced modules. Aligned with WPI Class II Need-to-Know Criteria. Echelon is an independent preparation provider. Confirm your authority's current requirements. Adaptive difficulty, AI Tutor, score history. Unlimited attempts.",
    priceCAD: 19900,
    examTypes: ["wpi-class2-water"],
  },
  {
    key: "wpi-class3-water",
    shortName: "WPI Class III Water",
    name: "WPI Class III Water Treatment Practice Pass",
    description: "WPI Class III Water Treatment — practice questions across 5 advanced modules. Aligned with WPI Class III Need-to-Know Criteria. Echelon is an independent preparation provider. Confirm your authority's current requirements. Adaptive difficulty, AI Tutor, score history. Unlimited attempts.",
    priceCAD: 24900,
    examTypes: ["wpi-class3-water"],
  },
  {
    key: "wpi-class4-water",
    shortName: "WPI Class IV Water",
    name: "WPI Class IV Water Treatment Practice Pass",
    description: "WPI Class IV Water Treatment — practice questions across 6 chief-operator modules. Aligned with WPI Class IV Need-to-Know Criteria. Echelon is an independent preparation provider. Confirm your authority's current requirements. Adaptive difficulty, AI Tutor, score history. Unlimited attempts.",
    priceCAD: 29900,
    examTypes: ["wpi-class4-water"],
  },
  {
    key: "wpi-class1-wastewater",
    shortName: "WPI Class I Wastewater",
    name: "WPI Class I Wastewater Treatment Practice Pass",
    description: "WPI Class I Wastewater Treatment — practice questions across 5 modules. Aligned with WPI Class I Wastewater Need-to-Know Criteria. Echelon is an independent preparation provider. Confirm your authority's current requirements. Adaptive difficulty, AI Tutor, score history. Unlimited attempts.",
    priceCAD: 14900,
    examTypes: ["wpi-class1-wastewater"],
  },
  {
    key: "wpi-class2-wastewater",
    shortName: "WPI Class II Wastewater",
    name: "WPI Class II Wastewater Treatment Practice Pass",
    description: "WPI Class II Wastewater Treatment — practice questions across 5 advanced modules. Aligned with WPI Class II Wastewater Need-to-Know Criteria. Echelon is an independent preparation provider. Confirm your authority's current requirements. Adaptive difficulty, AI Tutor, score history. Unlimited attempts.",
    priceCAD: 19900,
    examTypes: ["wpi-class2-wastewater"],
  },
  {
    key: "wpi-class3-wastewater",
    shortName: "WPI Class III Wastewater",
    name: "WPI Class III Wastewater Treatment Practice Pass",
    description: "WPI Class III Wastewater Treatment — practice questions across 8 senior-operator modules. Aligned with WPI Class III Wastewater Need-to-Know Criteria. Echelon is an independent preparation provider. Confirm your authority's current requirements. Adaptive difficulty, AI Tutor, score history. Unlimited attempts.",
    priceCAD: 24900,
    examTypes: ["wpi-class3-wastewater"],
  },
  {
    key: "wpi-class4-wastewater",
    shortName: "WPI Class IV Wastewater",
    name: "WPI Class IV Wastewater Treatment Practice Pass",
    description: "WPI Class IV Wastewater Treatment — practice questions across 7 chief-operator modules. Aligned with WPI Class IV Wastewater Need-to-Know Criteria. Echelon is an independent preparation provider. Confirm your authority's current requirements. Adaptive difficulty, AI Tutor, score history. Unlimited attempts.",
    priceCAD: 29900,
    examTypes: ["wpi-class4-wastewater"],
  },
  // ── WPI Wastewater Collection ─────────────────────────────────────────────
  {
    key: "wpi-class1-water-coll",
    shortName: "WPI Class I Collection",
    name: "WPI Class I Wastewater Collection Practice Pass",
    description: "WPI Class I Wastewater Collection — practice questions. Aligned with WPI Class I Wastewater Collection Need-to-Know Criteria. Echelon is an independent preparation provider. Confirm your authority's current requirements. Adaptive difficulty, AI Tutor, score history. Unlimited attempts.",
    priceCAD: 14900,
    examTypes: ["wpi-class1-water-coll"],
  },
  {
    key: "wpi-class2-water-coll",
    shortName: "WPI Class II Collection",
    name: "WPI Class II Wastewater Collection Practice Pass",
    description: "WPI Class II Wastewater Collection — practice questions. Aligned with WPI Class II Wastewater Collection Need-to-Know Criteria. Echelon is an independent preparation provider. Confirm your authority's current requirements. Adaptive difficulty, AI Tutor, score history. Unlimited attempts.",
    priceCAD: 19900,
    examTypes: ["wpi-class2-water-coll"],
  },
  {
    key: "wpi-class3-water-coll",
    shortName: "WPI Class III Collection",
    name: "WPI Class III Wastewater Collection Practice Pass",
    description: "WPI Class III Wastewater Collection — practice questions. Aligned with WPI Class III Wastewater Collection Need-to-Know Criteria. Echelon is an independent preparation provider. Confirm your authority's current requirements. Adaptive difficulty, AI Tutor, score history. Unlimited attempts.",
    priceCAD: 24900,
    examTypes: ["wpi-class3-water-coll"],
  },
  {
    key: "wpi-class4-water-coll",
    shortName: "WPI Class IV Collection",
    name: "WPI Class IV Wastewater Collection Practice Pass",
    description: "WPI Class IV Wastewater Collection — original practice questions across five reviewed Collection areas. Designed around the WPI Class IV Collection outline. Echelon is an independent preparation provider. Confirm your authority's current requirements. Adaptive practice, AI Tutor, score history, and unlimited attempts.",
    priceCAD: 29900,
    examTypes: ["wpi-class4-water-coll"],
  },
  // ── Ontario Limited System ─────────────────────────────────────────────────
  {
    key: "limited-surface-water",
    shortName: "Limited Surface Water",
    name: "Limited System Surface Water Practice Pass",
    description: "Ontario Limited System Surface Water Certificate — original practice questions in metric units covering Ontario drinking water rules, surface water sources, small-system filtration, UV and chlorination, sampling and adverse results, equipment, safety and water math. Independent preparation; not affiliated with OWWCO. Adaptive practice, AI Tutor, score history. Unlimited attempts.",
    priceCAD: 4900,
    examTypes: ["limited-surface-water"],
  },
  // ── Ontario skilled trades ─────────────────────────────────────────────────
  {
    key: "electrician-309a",
    shortName: "309A Electrician",
    name: "Red Seal Construction Electrician Pass",
    description: "Red Seal Construction Electrician — original practice questions, timed mock exams weighted to the published Red Seal task counts, circuit drawings, flashcards, notes and a formula sheet. Independent preparation; not affiliated with the Red Seal Program, any apprenticeship authority or CSA. It teaches code principles and does not reproduce Canadian Electrical Code rules or tables. AI Tutor and score history. Unlimited attempts.",
    priceCAD: 9900,
    examTypes: ["electrician-309a"],
  },
  // ── Ontario Water Distribution sub-courses ─────────────────────────────────
  {
    key: "class1-water-dist",
    shortName: "Class 1 Distribution & Supply",
    name: "Class 1 Water Distribution and Supply Practice Pass",
    description: "Ontario Class 1 Water Distribution and Supply — practice questions. Covers pipe materials, valve operation, hydrant maintenance, and pressure management. Aligned with OWWCO Class 1 certification. Adaptive difficulty, AI Tutor, score history. Unlimited attempts.",
    priceCAD: 9900,
    examTypes: ["class1-water-dist"],
  },
  {
    key: "class2-water-dist",
    shortName: "Class 2 Distribution & Supply",
    name: "Class 2 Water Distribution and Supply Practice Pass",
    description: "Ontario Class 2 Water Distribution and Supply — practice questions. Covers system design, water main installation, cross-connection control, and distribution operations. Aligned with OWWCO Class 2 certification. Adaptive difficulty, AI Tutor, score history. Unlimited attempts.",
    priceCAD: 14900,
    examTypes: ["class2-water-dist"],
  },
  {
    key: "class3-water-dist",
    shortName: "Class 3 Distribution & Supply",
    name: "Class 3 Water Distribution and Supply Practice Pass",
    description: "Ontario Class 3 Water Distribution and Supply with practice questions covering hydraulics, system operation, water quality, safety, and asset management. Adaptive difficulty, AI Tutor, score history, and unlimited attempts.",
    priceCAD: 24900,
    examTypes: ["class3-water-dist"],
  },
  {
    key: "class4-water-dist",
    shortName: "Class 4 Distribution & Supply",
    name: "Class 4 Water Distribution and Supply Practice Pass",
    description: "Ontario Class 4 Water Distribution and Supply — practice questions. Covers strategic asset management, risk-based frameworks, KPIs, capital planning, and regulatory compliance. Aligned with OWWCO Class 4 certification. Adaptive difficulty, AI Tutor, score history. Unlimited attempts.",
    priceCAD: 29900,
    examTypes: ["class4-water-dist"],
  },
  // ── Ontario Wastewater Collection sub-courses ─────────────────────────────
  {
    key: "class1-wastewater-coll",
    shortName: "Class 1 Collection",
    name: "Class 1 Wastewater Collection Practice Pass",
    description: "Ontario Class 1 Wastewater Collection — practice questions. Covers collection system basics, I/I identification, manhole inspection, and O. Reg. 129/04. Aligned with OWWCO Class 1 certification. Adaptive difficulty, AI Tutor, score history. Unlimited attempts.",
    priceCAD: 9900,
    examTypes: ["class1-wastewater-coll"],
  },
  {
    key: "class2-wastewater-coll",
    shortName: "Class 2 Collection",
    name: "Class 2 Wastewater Collection Practice Pass",
    description: "Ontario Class 2 Wastewater Collection — practice questions. Covers collection system design, sewer rehabilitation, pump station operations, and CSO management. Aligned with OWWCO Class 2 certification. Adaptive difficulty, AI Tutor, score history. Unlimited attempts.",
    priceCAD: 14900,
    examTypes: ["class2-wastewater-coll"],
  },
  {
    key: "class3-wastewater-coll",
    shortName: "Class 3 Collection",
    name: "Class 3 Wastewater Collection Practice Pass",
    description: "Ontario Class 3 Wastewater Collection — practice questions. Covers advanced collection system hydraulics, CCTV inspection, force main design, and Long-Term Control Plans. Aligned with OWWCO Class 3 certification. Adaptive difficulty, AI Tutor, score history. Unlimited attempts.",
    priceCAD: 24900,
    examTypes: ["class3-wastewater-coll"],
  },
  {
    key: "class4-wastewater-coll",
    shortName: "Class 4 Collection",
    name: "Class 4 Wastewater Collection Practice Pass",
    description: "Ontario Class 4 Wastewater Collection — practice questions. Covers strategic collection system management, lifecycle cost optimization, green infrastructure, and regulatory compliance. Aligned with OWWCO Class 4 certification. Adaptive difficulty, AI Tutor, score history. Unlimited attempts.",
    priceCAD: 29900,
    examTypes: ["class4-wastewater-coll"],
  },
  // ── WPI Water Distribution ────────────────────────────────────────────────
  {
    key: "wpi-class1-water-dist",
    shortName: "WPI Class I Distribution",
    name: "WPI Class I Water Distribution Practice Pass",
    description: "WPI Class I Water Distribution — practice questions. Aligned with WPI Class I Water Distribution Need-to-Know Criteria. Echelon is an independent preparation provider. Confirm your authority's current requirements. Adaptive difficulty, AI Tutor, score history. Unlimited attempts.",
    priceCAD: 14900,
    examTypes: ["wpi-class1-water-dist"],
  },
  {
    key: "wpi-class2-water-dist",
    shortName: "WPI Class II Distribution",
    name: "WPI Class II Water Distribution Practice Pass",
    description: "WPI Class II Water Distribution — practice questions. Aligned with WPI Class II Water Distribution Need-to-Know Criteria. Echelon is an independent preparation provider. Confirm your authority's current requirements. Adaptive difficulty, AI Tutor, score history. Unlimited attempts.",
    priceCAD: 19900,
    examTypes: ["wpi-class2-water-dist"],
  },
  {
    key: "wpi-class3-water-dist",
    shortName: "WPI Class III Distribution",
    name: "WPI Class III Water Distribution Practice Pass",
    description: "WPI Class III Water Distribution — practice questions. Aligned with WPI Class III Water Distribution Need-to-Know Criteria. Echelon is an independent preparation provider. Confirm your authority's current requirements. Adaptive difficulty, AI Tutor, score history. Unlimited attempts.",
    priceCAD: 24900,
    examTypes: ["wpi-class3-water-dist"],
  },
  {
    key: "wpi-class4-water-dist",
    shortName: "WPI Class IV Distribution",
    name: "WPI Class IV Water Distribution Practice Pass",
    description: "WPI Class IV Water Distribution — practice questions. Aligned with WPI Class IV Water Distribution Need-to-Know Criteria. Echelon is an independent preparation provider. Confirm your authority's current requirements. Adaptive difficulty, AI Tutor, score history. Unlimited attempts.",
    priceCAD: 29900,
    examTypes: ["wpi-class4-water-dist"],
  },
  ...QUEBEC_PRACTICE_BANKS.map(({ courseKey, label, certificate }): EchelonProduct => ({
    key: courseKey,
    shortName: certificate,
    name: `Accès individuel — ${label.replace(/'/g, "’")}`,
    description: `Préparation en français au certificat ${certificate}. Accès au cours ${certificate} pour une personne pendant 12 mois.`,
    priceCAD: INDIVIDUAL_PRICES_CAD[courseKey],
    examTypes: [courseKey],
  })),
];

// ── Bundles ───────────────────────────────────────────────────────────────────

export interface EchelonBundle {
  key: string;
  name: string;
  shortName: string;
  description: string;
  priceCAD: number; // cents
  /** Native sale currency; omitted means "cad". US path bundles set "usd". */
  currency?: "cad" | "usd";
  /** USD price in cents, set only for currency: "usd" bundles. */
  priceUSD?: number;
  examTypes: string[];
  badge?: string;
  highlight?: boolean;
}

/**
 * RETIRED BUNDLES — kept for historical purchase lookups and entitlement resolution.
 * Do NOT show these in new checkout flows or public pricing pages.
 * Existing customers retain their access per the grandfathering policy.
 * @deprecated Use Individual Exam Pass or Teams products instead.
 */
export const BUNDLES: EchelonBundle[] = [
  {
    key: "bundle-water",
    shortName: "Water Bundle",
    name: "Water Treatment Bundle",
    description: "Ontario Water Treatment Classes 1–4 with practice questions, AI Tutor, mock exams and formula sheets.",
    priceCAD: 69900,
    examTypes: ["class1-water", "class2-water", "class3-water", "class4-water"],
    badge: "Save 30%",
  },
  {
    key: "bundle-wastewater",
    shortName: "Wastewater Bundle",
    name: "Wastewater Treatment Bundle",
    description: "Ontario Wastewater Treatment Classes 1–4 with practice questions, AI Tutor, mock exams and formula sheets.",
    priceCAD: 69900,
    examTypes: ["class1-ww", "class2-ww", "class3-ww", "class4-ww"],
    badge: "Save 30%",
  },
  {
    key: "bundle-all-access",
    shortName: "All-Access",
    name: "All-Access Pass",
    description: "Practice questions, AI Tutor, mock exams and formula sheets for the courses covered by your existing All-Access Pass.",
    priceCAD: 34900,
    // Populated below from the canonical individual catalogue. Keeping this
    // mapping explicit in the entitlement layer preserves historical access
    // without putting retired bundles back on sale.
    examTypes: [],
    badge: "Best Value",
    highlight: true,
  },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

// ── US state banks (sold in USD) ──────────────────────────────────────────────
//
// Generated from the canonical state-bank list and the USD price ladder. These
// are a SEPARATE currency catalogue from the Canadian products above. They are
// deliberately NOT part of INDIVIDUAL_PRODUCTS, so they never appear in public
// CAD pricing/offer helpers, and they are NOT on the commercial release
// allowlist, so checkout is refused until a bank is explicitly released. They
// are included in ALL_PRODUCTS and getProductByKey so validation and
// entitlement resolve correctly once a bank is released.

const US_TRACK_LABEL: Record<string, string> = {
  "water-treatment": "Water Treatment",
  "water-distribution": "Water Distribution",
  "wastewater-treatment": "Wastewater Treatment",
  "wastewater-collection": "Wastewater Collection",
};

// The ten technical chapters are shared across all editions of a stream.
// Selling one pass per stream avoids charging twice for the same core.
export const US_WASTEWATER_PRODUCTS: EchelonProduct[] = wastewaterStreams.map(stream => {
  const key = wastewaterProductKey(stream);
  const count = wastewaterPaths.filter(path => path.stream === stream).length;
  const priceUSD = US_STATE_USD_TIERS.entry;
  return {
    key, shortName: wastewaterPassName(stream),
    name: wastewaterPassName(stream) + " Study Pass",
    description: `12 months of independent ${stream} study. Includes ${count} state editions sharing ten technical chapters, with a local chapter per edition. Practice, timed mocks, flashcards and AI Tutor. No certification, credit or state endorsement.`,
    currency: "usd", priceUSD, priceCAD: priceUSD, examTypes: [key],
  };
});

export const US_STATE_PRODUCTS: EchelonProduct[] = US_STATE_PRACTICE_BANKS.map((bank) => {
  const priceUSD = usStateUsdPriceCents(bank.courseKey);
  if (priceUSD == null) {
    // A bank without a USD price is a packaging error; fail loudly at module load.
    throw new Error(`US state bank ${bank.courseKey} has no USD price in usStatePricing.ts`);
  }
  const trackLabel = US_TRACK_LABEL[bank.track] ?? "Operator";
  return {
    key: bank.courseKey,
    shortName: `${bank.stateCode} ${trackLabel}`,
    // "Texas Class C Water General Practice" must not become "Practice Practice Pass".
    name: `${bank.label.replace(/ Practice$/, "")} Practice Pass`,
    description: `Independent US ${trackLabel.toLowerCase()} operator exam preparation — original practice questions with worked solutions. Echelon is an independent preparation provider and is not endorsed by any state agency or certifying body. Confirm your state's current requirements. Adaptive difficulty, AI Tutor, score history. Unlimited attempts.`,
    currency: "usd",
    priceUSD,
    priceCAD: priceUSD, // defensive mirror; the sale currency is USD (see `currency`)
    examTypes: [bank.courseKey],
  } satisfies EchelonProduct;
});

// ── US trades other than water (USD) ──────────────────────────────────────────
// One product for each course. Owner set the Texas electrician price on January 1, 2027.
export const US_TRADE_PRODUCTS: EchelonProduct[] = [
  {
    key: TEXAS_ELECTRICIAN.courseKey,
    shortName: "Texas Journeyman",
    name: "Texas Journeyman Electrician Pass",
    description: `12 months of independent prep for both parts of the Texas Journeyman Electrician exam, written for the ${TEXAS_ELECTRICIAN.codeEdition} code. Practice questions with explanations, timed mock exams from ${TEXAS_ELECTRICIAN_MOCK_POOL_SIZE} separate questions, flashcards, games and AI Tutor. Not affiliated with TDLR, PSI or NFPA. The code book is not included.`,
    currency: "usd",
    priceUSD: 9900,
    priceCAD: 9900, // defensive mirror; sale currency is USD
    examTypes: [TEXAS_ELECTRICIAN.courseKey],
  },
];

// ── US individual "certification path" bundles (USD) ──────────────────────────
//
// Where a state publishes a true level ladder, an operator can buy the whole
// path at a discount instead of one level at a time. These are curated per
// state ladder (not auto-generated) so a bundle only ever groups genuine
// consecutive levels of the same credential — never different exam types.
// Priced at 25% off the sum of member USD prices, rounded to a whole dollar.
// Held like the banks: not in ALL_PRODUCTS, so not purchasable until released.
const US_PATH_DISCOUNT = 0.25;

const US_PATH_BUNDLE_DEFS: ReadonlyArray<{ key: string; shortName: string; name: string; members: readonly string[] }> = [
  {
    key: "us-path-tx-water",
    shortName: "TX Water (A–C)",
    name: "Texas Public Water System Operator — Full Path (Class C → A)",
    members: ["tx-water-c", "tx-water-b", "tx-water-a"],
  },
  {
    key: "us-path-tx-wastewater",
    shortName: "TX Wastewater (A–D)",
    name: "Texas Wastewater Treatment — Full Path (Class D → A)",
    members: ["tx-wastewater-d", "tx-wastewater-treatment-c", "tx-wastewater-b", "tx-wastewater-a"],
  },
  {
    key: "us-path-tx-wastewater-collection",
    shortName: "TX Collection (I–III)",
    name: "Texas Wastewater Collection — Full Path (Class I → III)",
    members: ["tx-wastewater-collection-i", "tx-wastewater-collection-ii", "tx-wastewater-collection-iii"],
  },
  {
    key: "us-path-tx-water-distribution",
    shortName: "TX Distribution (B–C)",
    name: "Texas Water Distribution — Full Path (Class C → B)",
    members: ["tx-water-c-distribution", "tx-water-b-distribution"],
  },
];

export const US_STATE_BUNDLES: EchelonBundle[] = US_PATH_BUNDLE_DEFS.map((def) => {
  const sum = def.members.reduce((total, key) => {
    const price = usStateUsdPriceCents(key);
    if (price == null) throw new Error(`US path bundle ${def.key} references unknown bank ${key}`);
    return total + price;
  }, 0);
  const priceUSD = Math.round((sum * (1 - US_PATH_DISCOUNT)) / 100) * 100;
  const savings = sum - priceUSD;
  return {
    key: def.key,
    shortName: def.shortName,
    name: def.name,
    description: `All ${def.members.length} levels of this credential in one pass — save US$${(savings / 100).toFixed(0)} versus buying each level separately. Original practice questions with worked solutions; independent preparation, not endorsed by any state agency.`,
    currency: "usd",
    priceUSD,
    priceCAD: priceUSD, // defensive mirror; sale currency is USD (see `currency`)
    examTypes: [...def.members],
    badge: "Save 25%",
  } satisfies EchelonBundle;
});

export { US_SHARED_WPI_PRICES } from "./usStatePricing";

/** Price the existing pass without changing its key, availability or Canadian catalogue entry. */
export function usPricedProduct(product: EchelonProduct | undefined): EchelonProduct | undefined {
  if (!product) return undefined;
  const priceUSD = product.currency === "usd" ? product.priceUSD : US_SHARED_WPI_PRICES[product.key];
  if (priceUSD == null || !Number.isSafeInteger(priceUSD) || priceUSD <= 0) return undefined;
  return product.currency === "usd" ? product : { ...product, currency: "usd", priceUSD };
}

/** Native sale currency for a product; the Canadian catalogue defaults to CAD. */
export function productCurrency(product: Pick<EchelonProduct, "currency">): "cad" | "usd" {
  return product.currency ?? "cad";
}

/** The amount to charge, in the product's native currency (cents). */
export function productUnitAmountCents(product: EchelonProduct): number {
  return productCurrency(product) === "usd" ? (product.priceUSD ?? product.priceCAD) : product.priceCAD;
}

/** Currency-aware price label, e.g. "US$129" or "CA$149". */
export function formatProductPrice(product: EchelonProduct): string {
  const cents = productUnitAmountCents(product);
  return productCurrency(product) === "usd" ? `US$${(cents / 100).toFixed(0)}` : `CA$${(cents / 100).toFixed(0)}`;
}

export function getProductByKey(key: string): EchelonProduct | EchelonBundle | undefined {
  return (
    INDIVIDUAL_PRODUCTS.find(p => p.key === key) ??
    US_WASTEWATER_PRODUCTS.find(p => p.key === key) ??
    US_STATE_PRODUCTS.find(p => p.key === key) ??
    US_TRADE_PRODUCTS.find(p => p.key === key) ??
    US_STATE_BUNDLES.find(b => b.key === key) ??
    BUNDLES.find(b => b.key === key)
  );
}

/**
 * Resolves products that are currently available for a new individual checkout.
 * Historical bundles remain available through getProductByKey for entitlement
 * resolution, but must not be offered for sale again.
 */
export function getActiveIndividualProductByKey(key: string): EchelonProduct | undefined {
  return INDIVIDUAL_PRODUCTS.find(product => product.key === key);
}

export function formatPriceCAD(cents: number): string {
  return `CA$${(cents / 100).toFixed(0)}`;
}

// ── Backward-compatible flat list ─────────────────────────────────────────────
// US state banks are included so checkout validation and entitlement resolve,
// but they remain gated by the commercial release allowlist (unpurchasable
// until explicitly released).
export const ALL_PRODUCTS = [...INDIVIDUAL_PRODUCTS, ...US_STATE_PRODUCTS, ...US_WASTEWATER_PRODUCTS, ...US_TRADE_PRODUCTS];

/** Every currently supported individual course, deduplicated. */
export const ALL_INDIVIDUAL_EXAM_TYPES = Array.from(
  new Set(INDIVIDUAL_PRODUCTS.flatMap(product => product.examTypes)),
);

/** Maps product key to quiz and mock exam paths */
export const PRODUCT_STUDY_PATHS: Record<string, ProductStudyPaths> = {
  ...Object.fromEntries(wastewaterStreams.map(stream => [
    wastewaterProductKey(stream), { quizPath: wastewaterStudyHref(stream), mockPath: wastewaterStudyHref(stream) + "?tab=mock" },
  ])),
  "oit":                    { quizPath: "/quiz",                      mockPath: "/oit-mock" },
  "oit-ww":                 { quizPath: "/oit-ww",                    mockPath: "/oit-ww-mock" },
  "class1-water":           { quizPath: "/class1-water",              mockPath: "/class1-water-mock" },
  "class1-ww":              { quizPath: "/class1-ww",                 mockPath: "/class1-ww-mock" },
  "class2-water":           { quizPath: "/class2-water",              mockPath: "/class2-water-mock" },
  "class2-ww":              { quizPath: "/class2-ww",                 mockPath: "/class2-ww-mock" },
  "class3-water":           { quizPath: "/class3-water",              mockPath: "/class3-water-mock" },
  "class3-ww":              { quizPath: "/class3-ww",                 mockPath: "/class3-ww-mock" },
  "class4-water":           { quizPath: "/class4-water",              mockPath: "/class4-water-mock" },
  "class4-ww":              { quizPath: "/class4-ww",                 mockPath: "/class4-ww-mock" },
  "wqa":                    { quizPath: "/wqa",                       mockPath: "/wqa-mock" },
  "wpi-class1-water":       { quizPath: "/wpi-class1-water",          mockPath: "/wpi-class1-water-mock" },
  "us-class1-water":        { quizPath: "/us-class1-water",           mockPath: "/us-class1-water-mock" },
  "us-class1-water-dist":   { quizPath: "/us-class1-water-dist",      mockPath: "/us-class1-water-dist-mock" },
  "us-texas-class-d-water": { quizPath: "/us-texas-class-d-water",    mockPath: "/us-texas-class-d-water-mock" },
  "wpi-class2-water":       { quizPath: "/wpi-class2-water",          mockPath: "/wpi-class2-water-mock" },
  "wpi-class3-water":       { quizPath: "/wpi-class3-water",          mockPath: "/wpi-class3-water-mock" },
  "wpi-class4-water":       { quizPath: "/wpi-class4-water",          mockPath: "/wpi-class4-water-mock" },
  "wpi-class1-wastewater":  { quizPath: "/wpi-class1-wastewater",     mockPath: "/wpi-class1-wastewater-mock" },
  "wpi-class2-wastewater":  { quizPath: "/wpi-class2-wastewater",     mockPath: "/wpi-class2-wastewater-mock" },
  "wpi-class3-wastewater":  { quizPath: "/wpi-class3-wastewater",     mockPath: "/wpi-class3-wastewater-mock" },
  "wpi-class4-wastewater":  { quizPath: "/wpi-class4-wastewater",     mockPath: "/wpi-class4-wastewater-mock" },
  "wpi-class1-water-dist":  { quizPath: "/wpi-class1-water-dist",     mockPath: "/wpi-class1-water-dist-mock" },
  "wpi-class2-water-dist":  { quizPath: "/wpi-class2-water-dist",     mockPath: "/wpi-class2-water-dist-mock" },
  "wpi-class3-water-dist":  { quizPath: "/wpi-class3-water-dist",     mockPath: "/wpi-class3-water-dist-mock" },
  "wpi-class4-water-dist":  { quizPath: "/wpi-class4-water-dist",     mockPath: "/wpi-class4-water-dist-mock" },
  "wpi-class1-water-coll":  { quizPath: "/wpi-class1-water-coll",     mockPath: "/wpi-class1-water-coll-mock" },
  "wpi-class2-water-coll":  { quizPath: "/wpi-class2-water-coll",     mockPath: "/wpi-class2-water-coll-mock" },
  "wpi-class3-water-coll":  { quizPath: "/wpi-class3-water-coll",     mockPath: "/wpi-class3-water-coll-mock" },
  "wpi-class4-water-coll":  { quizPath: "/wpi-class4-water-coll",     mockPath: "/wpi-class4-water-coll-mock" },
  "class1-water-dist":      { quizPath: "/class1-water-dist",         mockPath: "/class1-water-dist-mock" },
  "limited-surface-water":  { quizPath: "/limited-surface-water",     mockPath: "/limited-surface-water-mock" },
  "electrician-309a":       { quizPath: "/electrician-309a",          mockPath: "/electrician-309a-mock" },
  "tx-journeyman-electrician": { quizPath: "/us/texas-electrician",   mockPath: "/us/texas-electrician-mock" },
  "class2-water-dist":      { quizPath: "/class2-water-dist",         mockPath: "/class2-water-dist-mock" },
  "class3-water-dist":      { quizPath: "/class3-water-dist",         mockPath: "/class3-water-dist-mock" },
  "class4-water-dist":      { quizPath: "/class4-water-dist",         mockPath: "/class4-water-dist-mock" },
  "class1-wastewater-coll": { quizPath: "/class1-wastewater-coll",    mockPath: "/class1-wastewater-coll-mock" },
  "class2-wastewater-coll": { quizPath: "/class2-wastewater-coll",    mockPath: "/class2-wastewater-coll-mock" },
  "class3-wastewater-coll": { quizPath: "/class3-wastewater-coll",    mockPath: "/class3-wastewater-coll-mock" },
  "class4-wastewater-coll": { quizPath: "/class4-wastewater-coll",    mockPath: "/class4-wastewater-coll-mock" },
  ...Object.fromEntries(QUEBEC_PRACTICE_BANKS.map(({ courseKey }) => [courseKey, {
    quizPath: `/quebec/pratique/${courseKey}`,
    mockPath: `/quebec/examen/${courseKey}`,
  }])),
};

/**
 * The historical All-Access bundle was sold as every course on the platform,
 * which then meant water and wastewater operators. Resolve it dynamically so
 * renamed or added operator courses do not silently disappear from
 * grandfathered access. It names water, so a new trade is never given away.
 */
export function allAccessExamTypes(examTypes: readonly string[]): string[] {
  return examTypes.filter(examType => tradeForCourse(examType) === "water");
}

/** Given a product key, return all exam types it unlocks */
export function getUnlockedExamTypes(productKey: string): string[] {
  const product = getProductByKey(productKey);
  if (!product) return [];

  if (product.key === "bundle-all-access") return allAccessExamTypes(ALL_INDIVIDUAL_EXAM_TYPES);

  return [...product.examTypes];
}

/** Given a list of purchased product keys, return all unlocked exam types */
export function getAllUnlockedExamTypes(productKeys: string[]): string[] {
  const types = new Set<string>();
  for (const key of productKeys) {
    for (const t of getUnlockedExamTypes(key)) {
      types.add(t);
    }
  }
  return Array.from(types);
}

// ── Team / Org course options ─────────────────────────────────────────────────

export interface TeamCourseOption {
  key: string;
  label: string;
  tier: string;
}

export const TEAM_COURSES_ONTARIO: TeamCourseOption[] = [
  { key: "oit",          label: "OIT (Water)",                    tier: "class1" },
  { key: "oit-ww",       label: "OIT (Wastewater)",               tier: "class1" },
  { key: "class1-water", label: "Class 1 — Water Treatment",      tier: "class1" },
  { key: "class1-ww",    label: "Class 1 — Wastewater Treatment", tier: "class1" },
  { key: "class2-water", label: "Class 2 — Water Treatment",      tier: "class2" },
  { key: "class2-ww",    label: "Class 2 — Wastewater Treatment", tier: "class2" },
  { key: "class3-water", label: "Class 3 — Water Treatment",      tier: "class3" },
  { key: "class3-ww",    label: "Class 3 — Wastewater Treatment", tier: "class3" },
  { key: "class4-water", label: "Class 4 — Water Treatment",      tier: "class4" },
  { key: "class4-ww",    label: "Class 4 — Wastewater Treatment", tier: "class4" },
  { key: "wqa",                label: "Water Quality Analyst (WQA)",        tier: "class4" },
  { key: "class1-water-dist",   label: "Class 1 — Water Distribution and Supply",       tier: "class1" },
  { key: "limited-surface-water", label: "Limited System Surface Water",            tier: "class1" },
  { key: "class1-wastewater-coll", label: "Class 1 — Wastewater Collection",  tier: "class1" },
  { key: "class2-water-dist",   label: "Class 2 — Water Distribution and Supply",       tier: "class2" },
  { key: "class2-wastewater-coll", label: "Class 2 — Wastewater Collection",  tier: "class2" },
  { key: "class3-water-dist",   label: "Class 3 — Water Distribution and Supply",       tier: "class3" },
  { key: "class3-wastewater-coll", label: "Class 3 — Wastewater Collection",  tier: "class3" },
  { key: "class4-water-dist",   label: "Class 4 — Water Distribution and Supply",       tier: "class4" },
  { key: "class4-wastewater-coll", label: "Class 4 — Wastewater Collection",  tier: "class4" },
];

export const TEAM_COURSES_WESTERN: TeamCourseOption[] = [
  { key: "wpi-class1-water",       label: "Class I — Water Treatment",         tier: "class1" },
  { key: "wpi-class1-wastewater",  label: "Class I — Wastewater Treatment",    tier: "class1" },
  { key: "wpi-class1-water-dist",  label: "Class I — Water Distribution",      tier: "class1" },
  { key: "wpi-class1-water-coll",  label: "Class I — Wastewater Collection",   tier: "class1" },
  { key: "wpi-class2-water",       label: "Class II — Water Treatment",        tier: "class2" },
  { key: "wpi-class2-wastewater",  label: "Class II — Wastewater Treatment",   tier: "class2" },
  { key: "wpi-class2-water-dist",  label: "Class II — Water Distribution",     tier: "class2" },
  { key: "wpi-class2-water-coll",  label: "Class II — Wastewater Collection",  tier: "class2" },
  { key: "wpi-class3-water",       label: "Class III — Water Treatment",       tier: "class3" },
  { key: "wpi-class3-wastewater",  label: "Class III — Wastewater Treatment",  tier: "class3" },
  { key: "wpi-class3-water-dist",  label: "Class III — Water Distribution",    tier: "class3" },
  { key: "wpi-class3-water-coll",  label: "Class III — Wastewater Collection", tier: "class3" },
  { key: "wpi-class4-water",       label: "Class IV — Water Treatment",        tier: "class4" },
  { key: "wpi-class4-wastewater",  label: "Class IV — Wastewater Treatment",   tier: "class4" },
  { key: "wpi-class4-water-dist",  label: "Class IV — Water Distribution",     tier: "class4" },
  { key: "wpi-class4-water-coll",  label: "Class IV — Wastewater Collection",  tier: "class4" },
];

/** Get course options for a given province */
export function getTeamCourseOptions(province: string): TeamCourseOption[] {
  // This legacy personal-subscription adapter has no US province or tiers.
  if (province === "united-states") return [];
  if (province === "western") return TEAM_COURSES_WESTERN;
  if (province === "nova-scotia") {
    // Nova Scotia uses WPI exams but does not certify every WPI level. Defer to
    // the canonical rule instead of naming course keys here, so the team
    // selector can never drift away from what checkout actually allows.
    return TEAM_COURSES_WESTERN.filter(course => isNovaScotiaCourseSupported(course.key));
  }
  return TEAM_COURSES_ONTARIO;
}

/** Check whether a courseKey is valid for the given province */
export function isValidCourseKey(courseKey: string, province: string): boolean {
  const options = getTeamCourseOptions(province);
  return options.some(o => o.key === courseKey);
}

/**
 * Given a courseKey, return the subscription tier it maps to.
 * FAIL-CLOSED: returns null for unknown or cross-province keys.
 * Use this for all access-granting paths.
 */
export function courseKeyToTierStrict(courseKey: string, province: string): string | null {
  const options = getTeamCourseOptions(province);
  return options.find(o => o.key === courseKey)?.tier ?? null;
}

/**
 * @deprecated Use courseKeyToTierStrict from shared/courseRegistry.ts instead.
 * This legacy version silently falls back to "all-access" for unknown keys — dangerous for access-granting paths.
 * Kept for backward compatibility only — do not use in new code.
 */
export function courseKeyToTier(courseKey: string, province: string): string {
  return courseKeyToTierStrict(courseKey, province) ?? "all-access";
}

/**
 * @deprecated Use courseKeyToLabel from shared/courseRegistry.ts instead.
 * Kept for backward compatibility only — do not use in new code.
 */
export function courseKeyToLabel(courseKey: string, province: string): string {
  const options = getTeamCourseOptions(province);
  return options.find(o => o.key === courseKey)?.label ?? courseKey;
}

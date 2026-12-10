/**
 * Echelon Institute — Canonical Course Registry
 *
 * This is the SINGLE SOURCE OF TRUTH for all course definitions.
 * It replaces the scattered mappings in products.ts, subscriptionProducts.ts,
 * and access.ts. All province, tier, route, and team-assignability data lives here.
 *
 * Rules:
 * - Unknown course keys MUST fail closed (return undefined / throw).
 * - Ontario and Western/WPI course families MUST NOT accidentally mix.
 * - Legacy aliases resolve to canonical keys explicitly — never implicitly.
 * - Adding a new province requires only adding entries here.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/**
 * Regulatory exam families.
 *
 * "us-wpi" is a SEPARATE family from "western". Both reference WPI-aligned
 * material, but US courses carry their own course keys, question bank keys,
 * products and mock profile. "us-state" is a separate, state-specific US
 * family. A Canadian bank is never reachable from a US course key, and a US
 * bank is never reachable from a Canadian one. Any code branching on family
 * must handle all four cases explicitly.
 */
export type ExamFamily = "ontario" | "western" | "us-wpi" | "us-state";
export type ProvinceOrRegion = "ontario" | "western" | "united-states";
export type TrackType =
  | "water-treatment"
  | "wastewater-treatment"
  | "water-distribution"
  | "wastewater-collection"
  | "water-quality"
  | "oit"
  | "construction-electrician";

export interface CourseEntry {
  /** Canonical course key — used in DB, URLs, and product keys */
  courseKey: string;
  /** Human-readable display name */
  displayName: string;
  /** Short display name for compact UIs */
  shortName: string;
  /** Province / regulatory family */
  provinceOrRegion: ProvinceOrRegion;
  /** Regulatory exam family */
  examFamily: ExamFamily;
  /** Track within the exam family */
  track: TrackType;
  /** Numeric class level (1–4, or 0 for OIT) */
  classLevel: 0 | 1 | 2 | 3 | 4;
  /** Frontend quiz route (e.g. "/class1-water") */
  quizPath: string;
  /** Frontend mock exam route */
  mockExamPath: string;
  /** Frontend flashcard route (null if not available) */
  flashcardPath: string | null;
  /** Frontend formula sheet route (null if not available) */
  formulaPath: string | null;
  /** Individual product key in products.ts */
  productKey: string;
  /** Subscription tier this course belongs to */
  subscriptionTier: "class1" | "class2" | "class3" | "class4" | "all-access";
  /** Question bank key used in the DB */
  questionBankKey: string;
  /** Whether this course can be assigned to team seats */
  teamAssignable: boolean;
  /**
   * Legacy aliases that resolve to this canonical key.
   * These are accepted as input but normalized to courseKey.
   */
  aliases: string[];
  /** Whether this course is actively sold / accessible */
  isActive: boolean;
}

// ---------------------------------------------------------------------------
// Registry
// ---------------------------------------------------------------------------

const REGISTRY: CourseEntry[] = [
  // ── Ontario Skilled Trades ────────────────────────────────────────────────
  {
    courseKey: "electrician-309a",
    displayName: "Ontario 309A Construction Electrician",
    shortName: "Ontario 309A Electrician",
    provinceOrRegion: "ontario",
    examFamily: "ontario",
    track: "construction-electrician",
    classLevel: 0,
    quizPath: "/electrician-309a",
    mockExamPath: "/electrician-309a-mock",
    flashcardPath: "/electrician-309a-flashcards",
    formulaPath: null,
    productKey: "electrician-309a",
    subscriptionTier: "all-access",
    questionBankKey: "electrician-309a",
    teamAssignable: false,
    aliases: ["electrician-309a-demo"],
    isActive: true,
  },
  // ── Ontario OIT ──────────────────────────────────────────────────────────
  {
    courseKey: "oit",
    displayName: "OIT — Water Treatment",
    shortName: "OIT Water",
    provinceOrRegion: "ontario",
    examFamily: "ontario",
    track: "oit",
    classLevel: 0,
    quizPath: "/quiz",
    mockExamPath: "/oit-mock",
    flashcardPath: "/oit-water-flashcards",
    formulaPath: null,
    productKey: "oit",
    subscriptionTier: "class1",
    questionBankKey: "oit",
    teamAssignable: true,
    aliases: [],
    isActive: true,
  },
  {
    courseKey: "oit-ww",
    displayName: "OIT — Wastewater",
    shortName: "OIT Wastewater",
    provinceOrRegion: "ontario",
    examFamily: "ontario",
    track: "oit",
    classLevel: 0,
    quizPath: "/oit-ww",
    mockExamPath: "/oit-ww-mock",
    flashcardPath: "/oit-ww-flashcards",
    formulaPath: null,
    productKey: "oit-ww",
    subscriptionTier: "class1",
    questionBankKey: "oit-ww",
    teamAssignable: true,
    aliases: [],
    isActive: true,
  },
  // ── Ontario Water Treatment ───────────────────────────────────────────────
  {
    courseKey: "class1-water",
    displayName: "Class 1 Water Treatment",
    shortName: "Class 1 Water",
    provinceOrRegion: "ontario",
    examFamily: "ontario",
    track: "water-treatment",
    classLevel: 1,
    quizPath: "/class1-water",
    mockExamPath: "/class1-water-mock",
    flashcardPath: "/class1-water-flashcards",
    formulaPath: "/formulas-water1",
    productKey: "class1-water",
    subscriptionTier: "class1",
    questionBankKey: "class1-water",
    teamAssignable: true,
    aliases: ["class1"],
    isActive: true,
  },
  {
    courseKey: "class2-water",
    displayName: "Class 2 Water Treatment",
    shortName: "Class 2 Water",
    provinceOrRegion: "ontario",
    examFamily: "ontario",
    track: "water-treatment",
    classLevel: 2,
    quizPath: "/class2-water",
    mockExamPath: "/class2-water-mock",
    flashcardPath: "/class2-water-flashcards",
    formulaPath: "/formulas-water2",
    productKey: "class2-water",
    subscriptionTier: "class2",
    questionBankKey: "class2-water",
    teamAssignable: true,
    aliases: [],
    isActive: true,
  },
  {
    courseKey: "class3-water",
    displayName: "Class 3 Water Treatment",
    shortName: "Class 3 Water",
    provinceOrRegion: "ontario",
    examFamily: "ontario",
    track: "water-treatment",
    classLevel: 3,
    quizPath: "/class3-water",
    mockExamPath: "/class3-water-mock",
    flashcardPath: "/class3-water-flashcards",
    formulaPath: "/formulas-water3",
    productKey: "class3-water",
    subscriptionTier: "class3",
    questionBankKey: "class3-water",
    teamAssignable: true,
    aliases: [],
    isActive: true,
  },
  {
    courseKey: "class4-water",
    displayName: "Class 4 Water Treatment",
    shortName: "Class 4 Water",
    provinceOrRegion: "ontario",
    examFamily: "ontario",
    track: "water-treatment",
    classLevel: 4,
    quizPath: "/class4-water",
    mockExamPath: "/class4-water-mock",
    flashcardPath: "/class4-water-flashcards",
    formulaPath: "/formulas-water4",
    productKey: "class4-water",
    subscriptionTier: "class4",
    questionBankKey: "class4-water",
    teamAssignable: true,
    aliases: [],
    isActive: true,
  },
  // ── Ontario Wastewater Treatment ──────────────────────────────────────────
  {
    courseKey: "class1-ww",
    displayName: "Class 1 Wastewater Treatment",
    shortName: "Class 1 Wastewater",
    provinceOrRegion: "ontario",
    examFamily: "ontario",
    track: "wastewater-treatment",
    classLevel: 1,
    quizPath: "/class1-ww",
    mockExamPath: "/class1-ww-mock",
    flashcardPath: "/class1-ww-flashcards",
    formulaPath: "/formulas-ww1",
    productKey: "class1-ww",
    subscriptionTier: "class1",
    questionBankKey: "class1-wastewater",
    teamAssignable: true,
    aliases: ["class1-wastewater"],
    isActive: true,
  },
  {
    courseKey: "class2-ww",
    displayName: "Class 2 Wastewater Treatment",
    shortName: "Class 2 Wastewater",
    provinceOrRegion: "ontario",
    examFamily: "ontario",
    track: "wastewater-treatment",
    classLevel: 2,
    quizPath: "/class2-ww",
    mockExamPath: "/class2-ww-mock",
    flashcardPath: "/class2-ww-flashcards",
    formulaPath: "/formulas-ww2",
    productKey: "class2-ww",
    subscriptionTier: "class2",
    questionBankKey: "class2-wastewater",
    teamAssignable: true,
    aliases: ["class2-wastewater"],
    isActive: true,
  },
  {
    courseKey: "class3-ww",
    displayName: "Class 3 Wastewater Treatment",
    shortName: "Class 3 Wastewater",
    provinceOrRegion: "ontario",
    examFamily: "ontario",
    track: "wastewater-treatment",
    classLevel: 3,
    quizPath: "/class3-ww",
    mockExamPath: "/class3-ww-mock",
    flashcardPath: "/class3-ww-flashcards",
    formulaPath: "/formulas-ww3",
    productKey: "class3-ww",
    subscriptionTier: "class3",
    questionBankKey: "class3-wastewater",
    teamAssignable: true,
    aliases: ["class3-wastewater"],
    isActive: true,
  },
  {
    courseKey: "class4-ww",
    displayName: "Class 4 Wastewater Treatment",
    shortName: "Class 4 Wastewater",
    provinceOrRegion: "ontario",
    examFamily: "ontario",
    track: "wastewater-treatment",
    classLevel: 4,
    quizPath: "/class4-ww",
    mockExamPath: "/class4-ww-mock",
    flashcardPath: "/class4-ww-flashcards",
    formulaPath: "/formulas-ww4",
    productKey: "class4-ww",
    subscriptionTier: "class4",
    questionBankKey: "class4-wastewater",
    teamAssignable: true,
    aliases: ["class4-wastewater"],
    isActive: true,
  },
  // ── Ontario Water Quality Analyst ─────────────────────────────────────────
  {
    courseKey: "wqa",
    displayName: "Water Quality Analyst (WQA)",
    shortName: "WQA",
    provinceOrRegion: "ontario",
    examFamily: "ontario",
    track: "water-quality",
    classLevel: 4,
    quizPath: "/wqa",
    mockExamPath: "/wqa-mock",
    flashcardPath: "/wqa-flashcards",
    formulaPath: "/formulas-wqa",
    productKey: "wqa",
    subscriptionTier: "class4",
    questionBankKey: "wqa",
    teamAssignable: true,
    aliases: [],
    isActive: true,
  },
  // ── Ontario Water Distribution ────────────────────────────────────────────
  {
    courseKey: "class1-water-dist",
    displayName: "Class 1 Water Distribution and Supply",
    shortName: "Class 1 Distribution & Supply",
    provinceOrRegion: "ontario",
    examFamily: "ontario",
    track: "water-distribution",
    classLevel: 1,
    quizPath: "/class1-water-dist",
    mockExamPath: "/class1-water-dist-mock",
    flashcardPath: "/class1-water-dist-flashcards",
    formulaPath: null,
    productKey: "class1-water-dist",
    subscriptionTier: "class1",
    questionBankKey: "class1-water-dist",
    teamAssignable: true,
    aliases: [],
    isActive: true,
  },
  {
    courseKey: "class2-water-dist",
    displayName: "Class 2 Water Distribution and Supply",
    shortName: "Class 2 Distribution & Supply",
    provinceOrRegion: "ontario",
    examFamily: "ontario",
    track: "water-distribution",
    classLevel: 2,
    quizPath: "/class2-water-dist",
    mockExamPath: "/class2-water-dist-mock",
    flashcardPath: "/class2-water-dist-flashcards",
    formulaPath: null,
    productKey: "class2-water-dist",
    subscriptionTier: "class2",
    questionBankKey: "class2-water-dist",
    teamAssignable: true,
    aliases: [],
    isActive: true,
  },
  {
    courseKey: "class3-water-dist",
    displayName: "Class 3 Water Distribution and Supply",
    shortName: "Class 3 Distribution & Supply",
    provinceOrRegion: "ontario",
    examFamily: "ontario",
    track: "water-distribution",
    classLevel: 3,
    quizPath: "/class3-water-dist",
    mockExamPath: "/class3-water-dist-mock",
    flashcardPath: "/class3-water-dist-flashcards",
    formulaPath: null,
    productKey: "class3-water-dist",
    subscriptionTier: "class3",
    questionBankKey: "class3-water-dist",
    teamAssignable: true,
    aliases: [],
    isActive: true,
  },
  {
    courseKey: "class4-water-dist",
    displayName: "Class 4 Water Distribution and Supply",
    shortName: "Class 4 Distribution & Supply",
    provinceOrRegion: "ontario",
    examFamily: "ontario",
    track: "water-distribution",
    classLevel: 4,
    quizPath: "/class4-water-dist",
    mockExamPath: "/class4-water-dist-mock",
    flashcardPath: "/class4-water-dist-flashcards",
    formulaPath: null,
    productKey: "class4-water-dist",
    subscriptionTier: "class4",
    questionBankKey: "class4-water-dist",
    teamAssignable: true,
    aliases: [],
    isActive: true,
  },
  // ── Ontario Wastewater Collection ─────────────────────────────────────────
  {
    courseKey: "class1-wastewater-coll",
    displayName: "Class 1 Wastewater Collection",
    shortName: "Class 1 Collection",
    provinceOrRegion: "ontario",
    examFamily: "ontario",
    track: "wastewater-collection",
    classLevel: 1,
    quizPath: "/class1-wastewater-coll",
    mockExamPath: "/class1-wastewater-coll-mock",
    flashcardPath: "/class1-wastewater-coll-flashcards",
    formulaPath: null,
    productKey: "class1-wastewater-coll",
    subscriptionTier: "class1",
    questionBankKey: "class1-wastewater-coll",
    teamAssignable: true,
    aliases: [],
    isActive: true,
  },
  {
    courseKey: "class2-wastewater-coll",
    displayName: "Class 2 Wastewater Collection",
    shortName: "Class 2 Collection",
    provinceOrRegion: "ontario",
    examFamily: "ontario",
    track: "wastewater-collection",
    classLevel: 2,
    quizPath: "/class2-wastewater-coll",
    mockExamPath: "/class2-wastewater-coll-mock",
    flashcardPath: "/class2-wastewater-coll-flashcards",
    formulaPath: null,
    productKey: "class2-wastewater-coll",
    subscriptionTier: "class2",
    questionBankKey: "class2-wastewater-coll",
    teamAssignable: true,
    aliases: [],
    isActive: true,
  },
  {
    courseKey: "class3-wastewater-coll",
    displayName: "Class 3 Wastewater Collection",
    shortName: "Class 3 Collection",
    provinceOrRegion: "ontario",
    examFamily: "ontario",
    track: "wastewater-collection",
    classLevel: 3,
    quizPath: "/class3-wastewater-coll",
    mockExamPath: "/class3-wastewater-coll-mock",
    flashcardPath: "/class3-wastewater-coll-flashcards",
    formulaPath: null,
    productKey: "class3-wastewater-coll",
    subscriptionTier: "class3",
    questionBankKey: "class3-wastewater-coll",
    teamAssignable: true,
    aliases: [],
    isActive: true,
  },
  {
    courseKey: "class4-wastewater-coll",
    displayName: "Class 4 Wastewater Collection",
    shortName: "Class 4 Collection",
    provinceOrRegion: "ontario",
    examFamily: "ontario",
    track: "wastewater-collection",
    classLevel: 4,
    quizPath: "/class4-wastewater-coll",
    mockExamPath: "/class4-wastewater-coll-mock",
    flashcardPath: "/class4-wastewater-coll-flashcards",
    formulaPath: null,
    productKey: "class4-wastewater-coll",
    subscriptionTier: "class4",
    questionBankKey: "class4-wastewater-coll",
    teamAssignable: true,
    aliases: [],
    isActive: true,
  },
  // ── Western Canada (WPI) Water Treatment ─────────────────────────────────
  {
    courseKey: "wpi-class1-water",
    displayName: "WPI Class I Water Treatment",
    shortName: "WPI Class I Water",
    provinceOrRegion: "western",
    examFamily: "western",
    track: "water-treatment",
    classLevel: 1,
    quizPath: "/wpi-class1-water",
    mockExamPath: "/wpi-class1-water-mock",
    flashcardPath: "/wpi-class1-water-flashcards",
    formulaPath: "/formulas-wpi-class1",
    productKey: "wpi-class1-water",
    subscriptionTier: "class1",
    questionBankKey: "wpi-class1-water",
    teamAssignable: true,
    aliases: [],
    isActive: true,
  },
  {
    courseKey: "wpi-class2-water",
    displayName: "WPI Class II Water Treatment",
    shortName: "WPI Class II Water",
    provinceOrRegion: "western",
    examFamily: "western",
    track: "water-treatment",
    classLevel: 2,
    quizPath: "/wpi-class2-water",
    mockExamPath: "/wpi-class2-water-mock",
    flashcardPath: "/wpi-class2-water-flashcards",
    formulaPath: "/formulas-wpi-class2",
    productKey: "wpi-class2-water",
    subscriptionTier: "class2",
    questionBankKey: "wpi-class2-water",
    teamAssignable: true,
    aliases: [],
    isActive: true,
  },
  {
    courseKey: "wpi-class3-water",
    displayName: "WPI Class III Water Treatment",
    shortName: "WPI Class III Water",
    provinceOrRegion: "western",
    examFamily: "western",
    track: "water-treatment",
    classLevel: 3,
    quizPath: "/wpi-class3-water",
    mockExamPath: "/wpi-class3-water-mock",
    flashcardPath: "/wpi-class3-water-flashcards",
    formulaPath: "/formulas-wpi-class3",
    productKey: "wpi-class3-water",
    subscriptionTier: "class3",
    questionBankKey: "wpi-class3-water",
    teamAssignable: true,
    aliases: [],
    isActive: true,
  },
  {
    courseKey: "wpi-class4-water",
    displayName: "WPI Class IV Water Treatment",
    shortName: "WPI Class IV Water",
    provinceOrRegion: "western",
    examFamily: "western",
    track: "water-treatment",
    classLevel: 4,
    quizPath: "/wpi-class4-water",
    mockExamPath: "/wpi-class4-water-mock",
    flashcardPath: "/wpi-class4-water-flashcards",
    formulaPath: "/formulas-wpi-class4",
    productKey: "wpi-class4-water",
    subscriptionTier: "class4",
    questionBankKey: "wpi-class4-water",
    teamAssignable: true,
    aliases: [],
    isActive: true,
  },
  // ── Western Canada (WPI) Wastewater Treatment ─────────────────────────────
  {
    courseKey: "wpi-class1-wastewater",
    displayName: "WPI Class I Wastewater Treatment",
    shortName: "WPI Class I Wastewater",
    provinceOrRegion: "western",
    examFamily: "western",
    track: "wastewater-treatment",
    classLevel: 1,
    quizPath: "/wpi-class1-wastewater",
    mockExamPath: "/wpi-class1-wastewater-mock",
    flashcardPath: "/wpi-class1-wastewater-flashcards",
    formulaPath: "/formulas-wpi-class1-ww",
    productKey: "wpi-class1-wastewater",
    subscriptionTier: "class1",
    questionBankKey: "wpi-class1-wastewater",
    teamAssignable: true,
    aliases: [],
    isActive: true,
  },
  {
    courseKey: "wpi-class2-wastewater",
    displayName: "WPI Class II Wastewater Treatment",
    shortName: "WPI Class II Wastewater",
    provinceOrRegion: "western",
    examFamily: "western",
    track: "wastewater-treatment",
    classLevel: 2,
    quizPath: "/wpi-class2-wastewater",
    mockExamPath: "/wpi-class2-wastewater-mock",
    flashcardPath: "/wpi-class2-wastewater-flashcards",
    formulaPath: "/formulas-wpi-class2-ww",
    productKey: "wpi-class2-wastewater",
    subscriptionTier: "class2",
    questionBankKey: "wpi-class2-wastewater",
    teamAssignable: true,
    aliases: [],
    isActive: true,
  },
  {
    courseKey: "wpi-class3-wastewater",
    displayName: "WPI Class III Wastewater Treatment",
    shortName: "WPI Class III Wastewater",
    provinceOrRegion: "western",
    examFamily: "western",
    track: "wastewater-treatment",
    classLevel: 3,
    quizPath: "/wpi-class3-wastewater",
    mockExamPath: "/wpi-class3-wastewater-mock",
    flashcardPath: "/wpi-class3-wastewater-flashcards",
    formulaPath: "/formulas-wpi-class3-ww",
    productKey: "wpi-class3-wastewater",
    subscriptionTier: "class3",
    questionBankKey: "wpi-class3-wastewater",
    teamAssignable: true,
    aliases: [],
    isActive: true,
  },
  {
    courseKey: "wpi-class4-wastewater",
    displayName: "WPI Class IV Wastewater Treatment",
    shortName: "WPI Class IV Wastewater",
    provinceOrRegion: "western",
    examFamily: "western",
    track: "wastewater-treatment",
    classLevel: 4,
    quizPath: "/wpi-class4-wastewater",
    mockExamPath: "/wpi-class4-wastewater-mock",
    flashcardPath: "/wpi-class4-wastewater-flashcards",
    formulaPath: "/formulas-wpi-class4-ww",
    productKey: "wpi-class4-wastewater",
    subscriptionTier: "class4",
    questionBankKey: "wpi-class4-wastewater",
    teamAssignable: true,
    aliases: [],
    isActive: true,
  },
  // ── Western Canada (WPI) Water Distribution ───────────────────────────────
  {
    courseKey: "wpi-class1-water-dist",
    displayName: "WPI Class I Water Distribution",
    shortName: "WPI Class I Distribution",
    provinceOrRegion: "western",
    examFamily: "western",
    track: "water-distribution",
    classLevel: 1,
    quizPath: "/wpi-class1-water-dist",
    mockExamPath: "/wpi-class1-water-dist-mock",
    flashcardPath: "/wpi-class1-water-dist-flashcards",
    formulaPath: "/formulas-wpi-class1",
    productKey: "wpi-class1-water-dist",
    subscriptionTier: "class1",
    questionBankKey: "wpi-class1-water-dist",
    teamAssignable: true,
    aliases: [],
    isActive: true,
  },
  {
    courseKey: "wpi-class2-water-dist",
    displayName: "WPI Class II Water Distribution",
    shortName: "WPI Class II Distribution",
    provinceOrRegion: "western",
    examFamily: "western",
    track: "water-distribution",
    classLevel: 2,
    quizPath: "/wpi-class2-water-dist",
    mockExamPath: "/wpi-class2-water-dist-mock",
    flashcardPath: "/wpi-class2-water-dist-flashcards",
    formulaPath: "/formulas-wpi-class2",
    productKey: "wpi-class2-water-dist",
    subscriptionTier: "class2",
    questionBankKey: "wpi-class2-water-dist",
    teamAssignable: true,
    aliases: [],
    isActive: true,
  },
  {
    courseKey: "wpi-class3-water-dist",
    displayName: "WPI Class III Water Distribution",
    shortName: "WPI Class III Distribution",
    provinceOrRegion: "western",
    examFamily: "western",
    track: "water-distribution",
    classLevel: 3,
    quizPath: "/wpi-class3-water-dist",
    mockExamPath: "/wpi-class3-water-dist-mock",
    flashcardPath: "/wpi-class3-water-dist-flashcards",
    formulaPath: "/formulas-wpi-class3",
    productKey: "wpi-class3-water-dist",
    subscriptionTier: "class3",
    questionBankKey: "wpi-class3-water-dist",
    teamAssignable: true,
    aliases: [],
    isActive: true,
  },
  {
    courseKey: "wpi-class4-water-dist",
    displayName: "WPI Class IV Water Distribution",
    shortName: "WPI Class IV Distribution",
    provinceOrRegion: "western",
    examFamily: "western",
    track: "water-distribution",
    classLevel: 4,
    quizPath: "/wpi-class4-water-dist",
    mockExamPath: "/wpi-class4-water-dist-mock",
    flashcardPath: "/wpi-class4-water-dist-flashcards",
    formulaPath: "/formulas-wpi-class4",
    productKey: "wpi-class4-water-dist",
    subscriptionTier: "class4",
    questionBankKey: "wpi-class4-water-dist",
    teamAssignable: true,
    aliases: [],
    isActive: true,
  },
  // ── Western Canada (WPI) Wastewater Collection ────────────────────────────
  {
    courseKey: "wpi-class1-water-coll",
    displayName: "WPI Class I Wastewater Collection",
    shortName: "WPI Class I Collection",
    provinceOrRegion: "western",
    examFamily: "western",
    track: "wastewater-collection",
    classLevel: 1,
    quizPath: "/wpi-class1-water-coll",
    mockExamPath: "/wpi-class1-water-coll-mock",
    flashcardPath: "/wpi-class1-water-coll-flashcards",
    formulaPath: "/formulas-wpi-class1-ww",
    productKey: "wpi-class1-water-coll",
    subscriptionTier: "class1",
    questionBankKey: "wpi-class1-wastewater-coll",
    teamAssignable: true,
    aliases: ["wpi-class1-wastewater-coll"],
    isActive: true,
  },
  {
    courseKey: "wpi-class2-water-coll",
    displayName: "WPI Class II Wastewater Collection",
    shortName: "WPI Class II Collection",
    provinceOrRegion: "western",
    examFamily: "western",
    track: "wastewater-collection",
    classLevel: 2,
    quizPath: "/wpi-class2-water-coll",
    mockExamPath: "/wpi-class2-water-coll-mock",
    flashcardPath: "/wpi-class2-water-coll-flashcards",
    formulaPath: "/formulas-wpi-class2-ww",
    productKey: "wpi-class2-water-coll",
    subscriptionTier: "class2",
    questionBankKey: "wpi-class2-wastewater-coll",
    teamAssignable: true,
    aliases: ["wpi-class2-wastewater-coll"],
    isActive: true,
  },
  {
    courseKey: "wpi-class3-water-coll",
    displayName: "WPI Class III Wastewater Collection",
    shortName: "WPI Class III Collection",
    provinceOrRegion: "western",
    examFamily: "western",
    track: "wastewater-collection",
    classLevel: 3,
    quizPath: "/wpi-class3-water-coll",
    mockExamPath: "/wpi-class3-water-coll-mock",
    flashcardPath: "/wpi-class3-water-coll-flashcards",
    formulaPath: "/formulas-wpi-class3-ww",
    productKey: "wpi-class3-water-coll",
    subscriptionTier: "class3",
    questionBankKey: "wpi-class3-wastewater-coll",
    teamAssignable: true,
    aliases: ["wpi-class3-wastewater-coll"],
    isActive: true,
  },
  {
    courseKey: "wpi-class4-water-coll",
    displayName: "WPI Class IV Wastewater Collection",
    shortName: "WPI Class IV Collection",
    provinceOrRegion: "western",
    examFamily: "western",
    track: "wastewater-collection",
    classLevel: 4,
    quizPath: "/wpi-class4-water-coll",
    mockExamPath: "/wpi-class4-water-coll-mock",
    flashcardPath: "/wpi-class4-water-coll-flashcards",
    formulaPath: "/formulas-wpi-class4-ww",
    productKey: "wpi-class4-water-coll",
    subscriptionTier: "class4",
    questionBankKey: "wpi-class4-wastewater-coll",
    teamAssignable: true,
    aliases: ["wpi-class4-wastewater-coll"],
    isActive: true,
  },
  // ── United States Class I (held pending content approval) ─────────────────
  // These carry their own question bank keys and products. They are inactive
  // until father approves the reviewed US content, so they are excluded from
  // every active-course listing, SEO page and purchasable catalogue.
  {
    courseKey: "us-class1-water",
    displayName: "US Class I Water Treatment",
    shortName: "US Class I Water",
    provinceOrRegion: "united-states",
    examFamily: "us-wpi",
    track: "water-treatment",
    classLevel: 1,
    quizPath: "/us-class1-water",
    mockExamPath: "/us-class1-water-mock",
    flashcardPath: "/us-class1-water-flashcards",
    formulaPath: "/formulas-us-class1",
    productKey: "us-class1-water",
    subscriptionTier: "class1",
    questionBankKey: "us-class1-water",
    teamAssignable: false,
    aliases: [],
    isActive: true,
  },
  {
    courseKey: "us-class1-water-dist",
    displayName: "US Class I Water Distribution",
    shortName: "US Class I Distribution",
    provinceOrRegion: "united-states",
    examFamily: "us-wpi",
    track: "water-distribution",
    classLevel: 1,
    quizPath: "/us-class1-water-dist",
    mockExamPath: "/us-class1-water-dist-mock",
    flashcardPath: "/us-class1-water-dist-flashcards",
    formulaPath: "/formulas-us-class1",
    productKey: "us-class1-water-dist",
    subscriptionTier: "class1",
    questionBankKey: "us-class1-water-dist",
    teamAssignable: false,
    aliases: [],
    isActive: true,
  },
  // ── Texas Class D Water (state-specific, governed commercial release) ──
  // Texas Class D is a combined entry credential spanning treatment and
  // distribution. This separate family prevents it from inheriting any WPI or
  // Canadian entitlement, bank, route or source claim.
  {
    courseKey: "us-texas-class-d-water",
    displayName: "Texas Class D Water",
    shortName: "Texas Class D Water",
    provinceOrRegion: "united-states",
    examFamily: "us-state",
    track: "water-treatment",
    classLevel: 0,
    quizPath: "/us-texas-class-d-water",
    mockExamPath: "/us-texas-class-d-water-mock",
    flashcardPath: "/us-texas-class-d-water-flashcards",
    formulaPath: "/formulas-us-texas-class-d-water",
    productKey: "us-texas-class-d-water",
    subscriptionTier: "all-access",
    questionBankKey: "us-texas-class-d-water",
    teamAssignable: false,
    aliases: [],
    isActive: true,
  },
  // Independent state learner registration: standard preview and exact-course guards apply.
  // No catalogue product, checkout release, Canadian subscription or team grant.
  {
      "courseKey": "fl-water-distribution-l3",
      "displayName": "Florida Water Distribution Level 3",
      "shortName": "FL Level 3 Distribution",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-distribution",
      "classLevel": 0,
      "quizPath": "/us/practice/fl-water-distribution-l3",
      "mockExamPath": "/us/mock/fl-water-distribution-l3",
      "flashcardPath": "/us/flashcards/fl-water-distribution-l3",
      "formulaPath": null,
      "productKey": "fl-water-distribution-l3",
      "subscriptionTier": "all-access",
      "questionBankKey": "fl-water-distribution-l3",
      "teamAssignable": false,
      "aliases": [],
      "isActive": true
  },
  {
      "courseKey": "pa-class-e-water-distribution",
      "displayName": "Pennsylvania Class E Water Distribution",
      "shortName": "PA Class E Distribution",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-distribution",
      "classLevel": 0,
      "quizPath": "/us/practice/pa-class-e-water-distribution",
      "mockExamPath": "/us/mock/pa-class-e-water-distribution",
      "flashcardPath": "/us/flashcards/pa-class-e-water-distribution",
      "formulaPath": null,
      "productKey": "pa-class-e-water-distribution",
      "subscriptionTier": "all-access",
      "questionBankKey": "pa-class-e-water-distribution",
      "teamAssignable": false,
      "aliases": [],
      "isActive": true
  },
  {
      "courseKey": "pa-wastewater-collection-e4",
      "displayName": "Pennsylvania Wastewater Collection (Class E, Subclass 4)",
      "shortName": "PA E4 Collection",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "wastewater-collection",
      "classLevel": 0,
      "quizPath": "/us/practice/pa-wastewater-collection-e4",
      "mockExamPath": "/us/mock/pa-wastewater-collection-e4",
      "flashcardPath": "/us/flashcards/pa-wastewater-collection-e4",
      "formulaPath": null,
      "productKey": "pa-wastewater-collection-e4",
      "subscriptionTier": "all-access",
      "questionBankKey": "pa-wastewater-collection-e4",
      "teamAssignable": false,
      "aliases": [],
      "isActive": true
  },

  // State practice banks registered inactive: routes stay private until the guarded import and owner release.
  {
      "courseKey": "ca-wastewater-collection-csm1",
      "displayName": "California Collection System Maintenance Grade 1",
      "shortName": "CA CSM Grade 1 Collection",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "wastewater-collection",
      "classLevel": 0,
      "quizPath": "/us/practice/ca-wastewater-collection-csm1",
      "mockExamPath": "/us/mock/ca-wastewater-collection-csm1",
      "flashcardPath": "/us/flashcards/ca-wastewater-collection-csm1",
      "formulaPath": null,
      "productKey": "ca-wastewater-collection-csm1",
      "subscriptionTier": "all-access",
      "questionBankKey": "ca-wastewater-collection-csm1",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "ca-water-distribution-d1",
      "displayName": "California Water Distribution Grade D1",
      "shortName": "CA D1 Distribution",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-distribution",
      "classLevel": 0,
      "quizPath": "/us/practice/ca-water-distribution-d1",
      "mockExamPath": "/us/mock/ca-water-distribution-d1",
      "flashcardPath": "/us/flashcards/ca-water-distribution-d1",
      "formulaPath": null,
      "productKey": "ca-water-distribution-d1",
      "subscriptionTier": "all-access",
      "questionBankKey": "ca-water-distribution-d1",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "ca-water-treatment-t1",
      "displayName": "California Water Treatment Grade T1",
      "shortName": "CA T1 Treatment",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/ca-water-treatment-t1",
      "mockExamPath": "/us/mock/ca-water-treatment-t1",
      "flashcardPath": "/us/flashcards/ca-water-treatment-t1",
      "formulaPath": null,
      "productKey": "ca-water-treatment-t1",
      "subscriptionTier": "all-access",
      "questionBankKey": "ca-water-treatment-t1",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "fl-water-treatment-c",
      "displayName": "Florida Drinking Water Treatment Class C",
      "shortName": "FL Class C Treatment",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/fl-water-treatment-c",
      "mockExamPath": "/us/mock/fl-water-treatment-c",
      "flashcardPath": "/us/flashcards/fl-water-treatment-c",
      "formulaPath": null,
      "productKey": "fl-water-treatment-c",
      "subscriptionTier": "all-access",
      "questionBankKey": "fl-water-treatment-c",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "nm-cs1-wastewater-collection",
      "displayName": "New Mexico Wastewater Collection Level 1 (CS1)",
      "shortName": "NM CS1 Collection",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "wastewater-collection",
      "classLevel": 0,
      "quizPath": "/us/practice/nm-cs1-wastewater-collection",
      "mockExamPath": "/us/mock/nm-cs1-wastewater-collection",
      "flashcardPath": "/us/flashcards/nm-cs1-wastewater-collection",
      "formulaPath": null,
      "productKey": "nm-cs1-wastewater-collection",
      "subscriptionTier": "all-access",
      "questionBankKey": "nm-cs1-wastewater-collection",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "pa-wastewater-treatment-part1-general",
      "displayName": "Pennsylvania Wastewater Treatment: Part I General",
      "shortName": "PA WW Treatment Part I",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "wastewater-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/pa-wastewater-treatment-part1-general",
      "mockExamPath": "/us/mock/pa-wastewater-treatment-part1-general",
      "flashcardPath": "/us/flashcards/pa-wastewater-treatment-part1-general",
      "formulaPath": null,
      "productKey": "pa-wastewater-treatment-part1-general",
      "subscriptionTier": "all-access",
      "questionBankKey": "pa-wastewater-treatment-part1-general",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "tx-wastewater-d",
      "displayName": "Texas Wastewater Treatment Class D",
      "shortName": "TX Class D Wastewater",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "wastewater-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/tx-wastewater-d",
      "mockExamPath": "/us/mock/tx-wastewater-d",
      "flashcardPath": "/us/flashcards/tx-wastewater-d",
      "formulaPath": null,
      "productKey": "tx-wastewater-d",
      "subscriptionTier": "all-access",
      "questionBankKey": "tx-wastewater-d",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "tx-wastewater-treatment-c",
      "displayName": "Texas Wastewater Treatment Class C",
      "shortName": "TX Class C Wastewater",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "wastewater-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/tx-wastewater-treatment-c",
      "mockExamPath": "/us/mock/tx-wastewater-treatment-c",
      "flashcardPath": "/us/flashcards/tx-wastewater-treatment-c",
      "formulaPath": null,
      "productKey": "tx-wastewater-treatment-c",
      "subscriptionTier": "all-access",
      "questionBankKey": "tx-wastewater-treatment-c",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "tx-wastewater-b",
      "displayName": "Texas Wastewater Treatment Class B",
      "shortName": "TX Class B Wastewater",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "wastewater-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/tx-wastewater-b",
      "mockExamPath": "/us/mock/tx-wastewater-b",
      "flashcardPath": "/us/flashcards/tx-wastewater-b",
      "formulaPath": null,
      "productKey": "tx-wastewater-b",
      "subscriptionTier": "all-access",
      "questionBankKey": "tx-wastewater-b",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "tx-wastewater-a",
      "displayName": "Texas Wastewater Treatment Class A",
      "shortName": "TX Class A Wastewater",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "wastewater-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/tx-wastewater-a",
      "mockExamPath": "/us/mock/tx-wastewater-a",
      "flashcardPath": "/us/flashcards/tx-wastewater-a",
      "formulaPath": null,
      "productKey": "tx-wastewater-a",
      "subscriptionTier": "all-access",
      "questionBankKey": "tx-wastewater-a",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "tx-water-c",
      "displayName": "Texas Public Water System Operator Class C",
      "shortName": "TX Class C Water",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/tx-water-c",
      "mockExamPath": "/us/mock/tx-water-c",
      "flashcardPath": "/us/flashcards/tx-water-c",
      "formulaPath": null,
      "productKey": "tx-water-c",
      "subscriptionTier": "all-access",
      "questionBankKey": "tx-water-c",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "tx-water-b",
      "displayName": "Texas Public Water System Operator Class B",
      "shortName": "TX Class B Water",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/tx-water-b",
      "mockExamPath": "/us/mock/tx-water-b",
      "flashcardPath": "/us/flashcards/tx-water-b",
      "formulaPath": null,
      "productKey": "tx-water-b",
      "subscriptionTier": "all-access",
      "questionBankKey": "tx-water-b",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "tx-water-a",
      "displayName": "Texas Public Water System Operator Class A",
      "shortName": "TX Class A Water",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/tx-water-a",
      "mockExamPath": "/us/mock/tx-water-a",
      "flashcardPath": "/us/flashcards/tx-water-a",
      "formulaPath": null,
      "productKey": "tx-water-a",
      "subscriptionTier": "all-access",
      "questionBankKey": "tx-water-a",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "ut-water-distribution-d1",
      "displayName": "Utah Water Distribution Grade I (D1)",
      "shortName": "UT D1 Distribution",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-distribution",
      "classLevel": 0,
      "quizPath": "/us/practice/ut-water-distribution-d1",
      "mockExamPath": "/us/mock/ut-water-distribution-d1",
      "flashcardPath": "/us/flashcards/ut-water-distribution-d1",
      "formulaPath": null,
      "productKey": "ut-water-distribution-d1",
      "subscriptionTier": "all-access",
      "questionBankKey": "ut-water-distribution-d1",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "la-water-distribution",
      "displayName": "Louisiana Water Distribution Classes 1-4",
      "shortName": "LA Water Distribution",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-distribution",
      "classLevel": 0,
      "quizPath": "/us/practice/la-water-distribution",
      "mockExamPath": "/us/mock/la-water-distribution",
      "flashcardPath": "/us/flashcards/la-water-distribution",
      "formulaPath": null,
      "productKey": "la-water-distribution",
      "subscriptionTier": "all-access",
      "questionBankKey": "la-water-distribution",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },

  {
      "courseKey": "de-wastewater-treatment",
      "displayName": "Delaware Wastewater Operator Levels I-II",
      "shortName": "DE WW Levels I-II",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "wastewater-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/de-wastewater-treatment",
      "mockExamPath": "/us/mock/de-wastewater-treatment",
      "flashcardPath": "/us/flashcards/de-wastewater-treatment",
      "formulaPath": null,
      "productKey": "de-wastewater-treatment",
      "subscriptionTier": "all-access",
      "questionBankKey": "de-wastewater-treatment",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "ky-water-treatment-surface",
      "displayName": "Kentucky Surface Water Treatment Classes I-III",
      "shortName": "KY Surface Water Treatment",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/ky-water-treatment-surface",
      "mockExamPath": "/us/mock/ky-water-treatment-surface",
      "flashcardPath": "/us/flashcards/ky-water-treatment-surface",
      "formulaPath": null,
      "productKey": "ky-water-treatment-surface",
      "subscriptionTier": "all-access",
      "questionBankKey": "ky-water-treatment-surface",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "ky-water-treatment-groundwater",
      "displayName": "Kentucky Groundwater Treatment Classes I-III",
      "shortName": "KY Groundwater Treatment",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/ky-water-treatment-groundwater",
      "mockExamPath": "/us/mock/ky-water-treatment-groundwater",
      "flashcardPath": "/us/flashcards/ky-water-treatment-groundwater",
      "formulaPath": null,
      "productKey": "ky-water-treatment-groundwater",
      "subscriptionTier": "all-access",
      "questionBankKey": "ky-water-treatment-groundwater",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "ne-water-operator-grade-iv",
      "displayName": "Nebraska Water Operator Grade IV",
      "shortName": "NE Grade IV Water",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-distribution",
      "classLevel": 0,
      "quizPath": "/us/practice/ne-water-operator-grade-iv",
      "mockExamPath": "/us/mock/ne-water-operator-grade-iv",
      "flashcardPath": "/us/flashcards/ne-water-operator-grade-iv",
      "formulaPath": null,
      "productKey": "ne-water-operator-grade-iv",
      "subscriptionTier": "all-access",
      "questionBankKey": "ne-water-operator-grade-iv",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },

  {
      "courseKey": "nd-water-distribution",
      "displayName": "North Dakota Water Distribution Grades IA-II",
      "shortName": "ND Distribution IA-II",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-distribution",
      "classLevel": 0,
      "quizPath": "/us/practice/nd-water-distribution",
      "mockExamPath": "/us/mock/nd-water-distribution",
      "flashcardPath": "/us/flashcards/nd-water-distribution",
      "formulaPath": null,
      "productKey": "nd-water-distribution",
      "subscriptionTier": "all-access",
      "questionBankKey": "nd-water-distribution",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "nm-water-distribution-ds1",
      "displayName": "New Mexico Water Distribution Level 1 (DS1)",
      "shortName": "NM DS1 Distribution",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-distribution",
      "classLevel": 0,
      "quizPath": "/us/practice/nm-water-distribution-ds1",
      "mockExamPath": "/us/mock/nm-water-distribution-ds1",
      "flashcardPath": "/us/flashcards/nm-water-distribution-ds1",
      "formulaPath": null,
      "productKey": "nm-water-distribution-ds1",
      "subscriptionTier": "all-access",
      "questionBankKey": "nm-water-distribution-ds1",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "wi-wastewater-general",
      "displayName": "Wisconsin Wastewater-General Exam",
      "shortName": "WI Wastewater-General",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "wastewater-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/wi-wastewater-general",
      "mockExamPath": "/us/mock/wi-wastewater-general",
      "flashcardPath": "/us/flashcards/wi-wastewater-general",
      "formulaPath": null,
      "productKey": "wi-wastewater-general",
      "subscriptionTier": "all-access",
      "questionBankKey": "wi-wastewater-general",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "newea-collection-grade-1",
      "displayName": "NEWEA Collection Systems Grade I (New Hampshire)",
      "shortName": "NEWEA Collection Grade I",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "wastewater-collection",
      "classLevel": 0,
      "quizPath": "/us/practice/newea-collection-grade-1",
      "mockExamPath": "/us/mock/newea-collection-grade-1",
      "flashcardPath": "/us/flashcards/newea-collection-grade-1",
      "formulaPath": null,
      "productKey": "newea-collection-grade-1",
      "subscriptionTier": "all-access",
      "questionBankKey": "newea-collection-grade-1",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },

  {
      "courseKey": "tx-water-c-distribution",
      "displayName": "Texas Class C Water Distribution Operator",
      "shortName": "TX Class C Distribution",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-distribution",
      "classLevel": 0,
      "quizPath": "/us/practice/tx-water-c-distribution",
      "mockExamPath": "/us/mock/tx-water-c-distribution",
      "flashcardPath": "/us/flashcards/tx-water-c-distribution",
      "formulaPath": null,
      "productKey": "tx-water-c-distribution",
      "subscriptionTier": "all-access",
      "questionBankKey": "tx-water-c-distribution",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "tx-water-c-groundwater",
      "displayName": "Texas Class C Groundwater Operator",
      "shortName": "TX Class C Groundwater",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/tx-water-c-groundwater",
      "mockExamPath": "/us/mock/tx-water-c-groundwater",
      "flashcardPath": "/us/flashcards/tx-water-c-groundwater",
      "formulaPath": null,
      "productKey": "tx-water-c-groundwater",
      "subscriptionTier": "all-access",
      "questionBankKey": "tx-water-c-groundwater",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "tx-water-c-surface",
      "displayName": "Texas Class C Surface Water Operator",
      "shortName": "TX Class C Surface Water",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/tx-water-c-surface",
      "mockExamPath": "/us/mock/tx-water-c-surface",
      "flashcardPath": "/us/flashcards/tx-water-c-surface",
      "formulaPath": null,
      "productKey": "tx-water-c-surface",
      "subscriptionTier": "all-access",
      "questionBankKey": "tx-water-c-surface",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "tx-water-b-distribution",
      "displayName": "Texas Class B Water Distribution Operator",
      "shortName": "TX Class B Distribution",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-distribution",
      "classLevel": 0,
      "quizPath": "/us/practice/tx-water-b-distribution",
      "mockExamPath": "/us/mock/tx-water-b-distribution",
      "flashcardPath": "/us/flashcards/tx-water-b-distribution",
      "formulaPath": null,
      "productKey": "tx-water-b-distribution",
      "subscriptionTier": "all-access",
      "questionBankKey": "tx-water-b-distribution",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "tx-water-b-groundwater",
      "displayName": "Texas Class B Groundwater Operator",
      "shortName": "TX Class B Groundwater",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/tx-water-b-groundwater",
      "mockExamPath": "/us/mock/tx-water-b-groundwater",
      "flashcardPath": "/us/flashcards/tx-water-b-groundwater",
      "formulaPath": null,
      "productKey": "tx-water-b-groundwater",
      "subscriptionTier": "all-access",
      "questionBankKey": "tx-water-b-groundwater",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "tx-water-b-surface",
      "displayName": "Texas Class B Surface Water Operator",
      "shortName": "TX Class B Surface Water",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/tx-water-b-surface",
      "mockExamPath": "/us/mock/tx-water-b-surface",
      "flashcardPath": "/us/flashcards/tx-water-b-surface",
      "formulaPath": null,
      "productKey": "tx-water-b-surface",
      "subscriptionTier": "all-access",
      "questionBankKey": "tx-water-b-surface",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "tx-wastewater-collection-i",
      "displayName": "Texas Wastewater Collection System Operator, Class I",
      "shortName": "TX Class I Collection",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "wastewater-collection",
      "classLevel": 0,
      "quizPath": "/us/practice/tx-wastewater-collection-i",
      "mockExamPath": "/us/mock/tx-wastewater-collection-i",
      "flashcardPath": "/us/flashcards/tx-wastewater-collection-i",
      "formulaPath": null,
      "productKey": "tx-wastewater-collection-i",
      "subscriptionTier": "all-access",
      "questionBankKey": "tx-wastewater-collection-i",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "tx-wastewater-collection-ii",
      "displayName": "Texas Wastewater Collection System Operator, Class II",
      "shortName": "TX Class II Collection",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "wastewater-collection",
      "classLevel": 0,
      "quizPath": "/us/practice/tx-wastewater-collection-ii",
      "mockExamPath": "/us/mock/tx-wastewater-collection-ii",
      "flashcardPath": "/us/flashcards/tx-wastewater-collection-ii",
      "formulaPath": null,
      "productKey": "tx-wastewater-collection-ii",
      "subscriptionTier": "all-access",
      "questionBankKey": "tx-wastewater-collection-ii",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "tx-wastewater-collection-iii",
      "displayName": "Texas Wastewater Collection System Operator, Class III",
      "shortName": "TX Class III Collection",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "wastewater-collection",
      "classLevel": 0,
      "quizPath": "/us/practice/tx-wastewater-collection-iii",
      "mockExamPath": "/us/mock/tx-wastewater-collection-iii",
      "flashcardPath": "/us/flashcards/tx-wastewater-collection-iii",
      "formulaPath": null,
      "productKey": "tx-wastewater-collection-iii",
      "subscriptionTier": "all-access",
      "questionBankKey": "tx-wastewater-collection-iii",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },

  {
      "courseKey": "pa-water-treatment",
      "displayName": "Pennsylvania Drinking Water Treatment (Part I + Conventional Filtration)",
      "shortName": "PA Water Treatment",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/pa-water-treatment",
      "mockExamPath": "/us/mock/pa-water-treatment",
      "flashcardPath": "/us/flashcards/pa-water-treatment",
      "formulaPath": null,
      "productKey": "pa-water-treatment",
      "subscriptionTier": "all-access",
      "questionBankKey": "pa-water-treatment",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "ca-wastewater-treatment",
      "displayName": "California Wastewater Treatment Operator, Grades II-III",
      "shortName": "CA Wastewater Treatment",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "wastewater-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/ca-wastewater-treatment",
      "mockExamPath": "/us/mock/ca-wastewater-treatment",
      "flashcardPath": "/us/flashcards/ca-wastewater-treatment",
      "formulaPath": null,
      "productKey": "ca-wastewater-treatment",
      "subscriptionTier": "all-access",
      "questionBankKey": "ca-wastewater-treatment",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },

  {
      "courseKey": "wi-water-treatment",
      "displayName": "Wisconsin Surface Water Treatment Operator (Subclass S)",
      "shortName": "WI Water Treatment",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/wi-water-treatment",
      "mockExamPath": "/us/mock/wi-water-treatment",
      "flashcardPath": "/us/flashcards/wi-water-treatment",
      "formulaPath": null,
      "productKey": "wi-water-treatment",
      "subscriptionTier": "all-access",
      "questionBankKey": "wi-water-treatment",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "wi-water-distribution",
      "displayName": "Wisconsin Water Distribution Operator (Subclass D)",
      "shortName": "WI Water Distribution",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-distribution",
      "classLevel": 0,
      "quizPath": "/us/practice/wi-water-distribution",
      "mockExamPath": "/us/mock/wi-water-distribution",
      "flashcardPath": "/us/flashcards/wi-water-distribution",
      "formulaPath": null,
      "productKey": "wi-water-distribution",
      "subscriptionTier": "all-access",
      "questionBankKey": "wi-water-distribution",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "ut-water-treatment",
      "displayName": "Utah Water Treatment Operator, Grades I-IV",
      "shortName": "UT Water Treatment",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/ut-water-treatment",
      "mockExamPath": "/us/mock/ut-water-treatment",
      "flashcardPath": "/us/flashcards/ut-water-treatment",
      "formulaPath": null,
      "productKey": "ut-water-treatment",
      "subscriptionTier": "all-access",
      "questionBankKey": "ut-water-treatment",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "ky-water-distribution",
      "displayName": "Kentucky Water Distribution Operator, Classes I-III",
      "shortName": "KY Water Distribution",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-distribution",
      "classLevel": 0,
      "quizPath": "/us/practice/ky-water-distribution",
      "mockExamPath": "/us/mock/ky-water-distribution",
      "flashcardPath": "/us/flashcards/ky-water-distribution",
      "formulaPath": null,
      "productKey": "ky-water-distribution",
      "subscriptionTier": "all-access",
      "questionBankKey": "ky-water-distribution",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },

  {
      "courseKey": "de-water-treatment",
      "displayName": "Delaware Water Treatment Operator (base license + treatment endorsements)",
      "shortName": "DE Water Treatment",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/de-water-treatment",
      "mockExamPath": "/us/mock/de-water-treatment",
      "flashcardPath": "/us/flashcards/de-water-treatment",
      "formulaPath": null,
      "productKey": "de-water-treatment",
      "subscriptionTier": "all-access",
      "questionBankKey": "de-water-treatment",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "de-water-distribution",
      "displayName": "Delaware Water Distribution Operator (base license + distribution endorsement)",
      "shortName": "DE Water Distribution",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-distribution",
      "classLevel": 0,
      "quizPath": "/us/practice/de-water-distribution",
      "mockExamPath": "/us/mock/de-water-distribution",
      "flashcardPath": "/us/flashcards/de-water-distribution",
      "formulaPath": null,
      "productKey": "de-water-distribution",
      "subscriptionTier": "all-access",
      "questionBankKey": "de-water-distribution",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "ne-water-treatment",
      "displayName": "Nebraska Water Treatment Operator",
      "shortName": "NE Water Treatment",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/ne-water-treatment",
      "mockExamPath": "/us/mock/ne-water-treatment",
      "flashcardPath": "/us/flashcards/ne-water-treatment",
      "formulaPath": null,
      "productKey": "ne-water-treatment",
      "subscriptionTier": "all-access",
      "questionBankKey": "ne-water-treatment",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },

  {
      "courseKey": "nm-water-treatment",
      "displayName": "New Mexico Water Supply Operator",
      "shortName": "NM Water Treatment",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/nm-water-treatment",
      "mockExamPath": "/us/mock/nm-water-treatment",
      "flashcardPath": "/us/flashcards/nm-water-treatment",
      "formulaPath": null,
      "productKey": "nm-water-treatment",
      "subscriptionTier": "all-access",
      "questionBankKey": "nm-water-treatment",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "nm-wastewater-treatment",
      "displayName": "New Mexico Public Wastewater Facility Operator",
      "shortName": "NM Wastewater Treatment",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "wastewater-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/nm-wastewater-treatment",
      "mockExamPath": "/us/mock/nm-wastewater-treatment",
      "flashcardPath": "/us/flashcards/nm-wastewater-treatment",
      "formulaPath": null,
      "productKey": "nm-wastewater-treatment",
      "subscriptionTier": "all-access",
      "questionBankKey": "nm-wastewater-treatment",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "fl-wastewater-treatment",
      "displayName": "Florida Domestic Wastewater Treatment Plant Operator (Class A-D)",
      "shortName": "FL Wastewater Treatment",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "wastewater-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/fl-wastewater-treatment",
      "mockExamPath": "/us/mock/fl-wastewater-treatment",
      "flashcardPath": "/us/flashcards/fl-wastewater-treatment",
      "formulaPath": null,
      "productKey": "fl-wastewater-treatment",
      "subscriptionTier": "all-access",
      "questionBankKey": "fl-wastewater-treatment",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "ne-wastewater-treatment",
      "displayName": "Nebraska Wastewater Treatment Facility Operator",
      "shortName": "NE Wastewater Treatment",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "wastewater-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/ne-wastewater-treatment",
      "mockExamPath": "/us/mock/ne-wastewater-treatment",
      "flashcardPath": "/us/flashcards/ne-wastewater-treatment",
      "formulaPath": null,
      "productKey": "ne-wastewater-treatment",
      "subscriptionTier": "all-access",
      "questionBankKey": "ne-wastewater-treatment",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "wi-wastewater-ss-basic",
      "displayName": "Wisconsin Wastewater Subclass SS: Sanitary Sewer Collection System",
      "shortName": "WI Collection (SS)",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "wastewater-collection",
      "classLevel": 0,
      "quizPath": "/us/practice/wi-wastewater-ss-basic",
      "mockExamPath": "/us/mock/wi-wastewater-ss-basic",
      "flashcardPath": "/us/flashcards/wi-wastewater-ss-basic",
      "formulaPath": null,
      "productKey": "wi-wastewater-ss-basic",
      "subscriptionTier": "all-access",
      "questionBankKey": "wi-wastewater-ss-basic",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },

  {
      "courseKey": "ky-wastewater-treatment",
      "displayName": "Kentucky Wastewater Treatment Plant Operator, Classes I-IV",
      "shortName": "KY Wastewater Treatment",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "wastewater-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/ky-wastewater-treatment",
      "mockExamPath": "/us/mock/ky-wastewater-treatment",
      "flashcardPath": "/us/flashcards/ky-wastewater-treatment",
      "formulaPath": null,
      "productKey": "ky-wastewater-treatment",
      "subscriptionTier": "all-access",
      "questionBankKey": "ky-wastewater-treatment",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "ky-wastewater-collection",
      "displayName": "Kentucky Wastewater Collection System Operator, Classes I-IV",
      "shortName": "KY Collection",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "wastewater-collection",
      "classLevel": 0,
      "quizPath": "/us/practice/ky-wastewater-collection",
      "mockExamPath": "/us/mock/ky-wastewater-collection",
      "flashcardPath": "/us/flashcards/ky-wastewater-collection",
      "formulaPath": null,
      "productKey": "ky-wastewater-collection",
      "subscriptionTier": "all-access",
      "questionBankKey": "ky-wastewater-collection",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "ut-wastewater-treatment",
      "displayName": "Utah Wastewater Treatment Operator, Grades I-IV",
      "shortName": "UT Wastewater Treatment",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "wastewater-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/ut-wastewater-treatment",
      "mockExamPath": "/us/mock/ut-wastewater-treatment",
      "flashcardPath": "/us/flashcards/ut-wastewater-treatment",
      "formulaPath": null,
      "productKey": "ut-wastewater-treatment",
      "subscriptionTier": "all-access",
      "questionBankKey": "ut-wastewater-treatment",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "ut-wastewater-collection",
      "displayName": "Utah Wastewater Collection System Operator, Grades I-IV",
      "shortName": "UT Collection",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "wastewater-collection",
      "classLevel": 0,
      "quizPath": "/us/practice/ut-wastewater-collection",
      "mockExamPath": "/us/mock/ut-wastewater-collection",
      "flashcardPath": "/us/flashcards/ut-wastewater-collection",
      "formulaPath": null,
      "productKey": "ut-wastewater-collection",
      "subscriptionTier": "all-access",
      "questionBankKey": "ut-wastewater-collection",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },

  {
      "courseKey": "oh-water-treatment",
      "displayName": "Ohio Water Supply (Drinking Water Treatment) Operator",
      "shortName": "OH Water Treatment",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/oh-water-treatment",
      "mockExamPath": "/us/mock/oh-water-treatment",
      "flashcardPath": "/us/flashcards/oh-water-treatment",
      "formulaPath": null,
      "productKey": "oh-water-treatment",
      "subscriptionTier": "all-access",
      "questionBankKey": "oh-water-treatment",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "oh-water-distribution",
      "displayName": "Ohio Water Distribution Operator (Class I-II)",
      "shortName": "OH Water Distribution",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-distribution",
      "classLevel": 0,
      "quizPath": "/us/practice/oh-water-distribution",
      "mockExamPath": "/us/mock/oh-water-distribution",
      "flashcardPath": "/us/flashcards/oh-water-distribution",
      "formulaPath": null,
      "productKey": "oh-water-distribution",
      "subscriptionTier": "all-access",
      "questionBankKey": "oh-water-distribution",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "oh-wastewater-treatment",
      "displayName": "Ohio Water Reclamation (Wastewater Treatment) Operator",
      "shortName": "OH Wastewater Treatment",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "wastewater-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/oh-wastewater-treatment",
      "mockExamPath": "/us/mock/oh-wastewater-treatment",
      "flashcardPath": "/us/flashcards/oh-wastewater-treatment",
      "formulaPath": null,
      "productKey": "oh-wastewater-treatment",
      "subscriptionTier": "all-access",
      "questionBankKey": "oh-wastewater-treatment",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "oh-wastewater-collection",
      "displayName": "Ohio Wastewater Collection Operator (Class I-II)",
      "shortName": "OH Collection",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "wastewater-collection",
      "classLevel": 0,
      "quizPath": "/us/practice/oh-wastewater-collection",
      "mockExamPath": "/us/mock/oh-wastewater-collection",
      "flashcardPath": "/us/flashcards/oh-wastewater-collection",
      "formulaPath": null,
      "productKey": "oh-wastewater-collection",
      "subscriptionTier": "all-access",
      "questionBankKey": "oh-wastewater-collection",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },

  {
      "courseKey": "nc-water-treatment",
      "displayName": "North Carolina Water Treatment Facility Operator",
      "shortName": "NC Water Treatment",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/nc-water-treatment",
      "mockExamPath": "/us/mock/nc-water-treatment",
      "flashcardPath": "/us/flashcards/nc-water-treatment",
      "formulaPath": null,
      "productKey": "nc-water-treatment",
      "subscriptionTier": "all-access",
      "questionBankKey": "nc-water-treatment",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "nc-water-distribution",
      "displayName": "North Carolina Water Distribution Operator",
      "shortName": "NC Water Distribution",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-distribution",
      "classLevel": 0,
      "quizPath": "/us/practice/nc-water-distribution",
      "mockExamPath": "/us/mock/nc-water-distribution",
      "flashcardPath": "/us/flashcards/nc-water-distribution",
      "formulaPath": null,
      "productKey": "nc-water-distribution",
      "subscriptionTier": "all-access",
      "questionBankKey": "nc-water-distribution",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "nc-wastewater-treatment",
      "displayName": "North Carolina Biological Wastewater Treatment Operator (WW-1 to WW-4)",
      "shortName": "NC Wastewater Treatment",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "wastewater-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/nc-wastewater-treatment",
      "mockExamPath": "/us/mock/nc-wastewater-treatment",
      "flashcardPath": "/us/flashcards/nc-wastewater-treatment",
      "formulaPath": null,
      "productKey": "nc-wastewater-treatment",
      "subscriptionTier": "all-access",
      "questionBankKey": "nc-wastewater-treatment",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "nc-wastewater-collection",
      "displayName": "North Carolina Wastewater Collection System Operator (CS-1 to CS-4)",
      "shortName": "NC Collection",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "wastewater-collection",
      "classLevel": 0,
      "quizPath": "/us/practice/nc-wastewater-collection",
      "mockExamPath": "/us/mock/nc-wastewater-collection",
      "flashcardPath": "/us/flashcards/nc-wastewater-collection",
      "formulaPath": null,
      "productKey": "nc-wastewater-collection",
      "subscriptionTier": "all-access",
      "questionBankKey": "nc-wastewater-collection",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },

  {
      "courseKey": "abc-water-treatment",
      "displayName": "WPI/ABC Water Treatment Operator (multi-state reference)",
      "shortName": "ABC Water Treatment",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/abc-water-treatment",
      "mockExamPath": "/us/mock/abc-water-treatment",
      "flashcardPath": "/us/flashcards/abc-water-treatment",
      "formulaPath": null,
      "productKey": "abc-water-treatment",
      "subscriptionTier": "all-access",
      "questionBankKey": "abc-water-treatment",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "abc-water-distribution",
      "displayName": "WPI/ABC Water Distribution Operator (multi-state reference)",
      "shortName": "ABC Water Distribution",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-distribution",
      "classLevel": 0,
      "quizPath": "/us/practice/abc-water-distribution",
      "mockExamPath": "/us/mock/abc-water-distribution",
      "flashcardPath": "/us/flashcards/abc-water-distribution",
      "formulaPath": null,
      "productKey": "abc-water-distribution",
      "subscriptionTier": "all-access",
      "questionBankKey": "abc-water-distribution",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "abc-wastewater-treatment",
      "displayName": "WPI/ABC Wastewater Treatment Operator (multi-state reference)",
      "shortName": "ABC Wastewater Treatment",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "wastewater-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/abc-wastewater-treatment",
      "mockExamPath": "/us/mock/abc-wastewater-treatment",
      "flashcardPath": "/us/flashcards/abc-wastewater-treatment",
      "formulaPath": null,
      "productKey": "abc-wastewater-treatment",
      "subscriptionTier": "all-access",
      "questionBankKey": "abc-wastewater-treatment",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "abc-wastewater-collection",
      "displayName": "WPI/ABC Wastewater Collection Operator (multi-state reference)",
      "shortName": "ABC Collection",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "wastewater-collection",
      "classLevel": 0,
      "quizPath": "/us/practice/abc-wastewater-collection",
      "mockExamPath": "/us/mock/abc-wastewater-collection",
      "flashcardPath": "/us/flashcards/abc-wastewater-collection",
      "formulaPath": null,
      "productKey": "abc-wastewater-collection",
      "subscriptionTier": "all-access",
      "questionBankKey": "abc-wastewater-collection",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },

  {
      "courseKey": "il-water-supply",
      "displayName": "Illinois Public Water Supply Operator (treatment & distribution)",
      "shortName": "IL Water Supply",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "water-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/il-water-supply",
      "mockExamPath": "/us/mock/il-water-supply",
      "flashcardPath": "/us/flashcards/il-water-supply",
      "formulaPath": null,
      "productKey": "il-water-supply",
      "subscriptionTier": "all-access",
      "questionBankKey": "il-water-supply",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "il-wastewater-treatment",
      "displayName": "Illinois Wastewater Treatment Plant Operator, Class 1-4",
      "shortName": "IL Wastewater Treatment",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "wastewater-treatment",
      "classLevel": 0,
      "quizPath": "/us/practice/il-wastewater-treatment",
      "mockExamPath": "/us/mock/il-wastewater-treatment",
      "flashcardPath": "/us/flashcards/il-wastewater-treatment",
      "formulaPath": null,
      "productKey": "il-wastewater-treatment",
      "subscriptionTier": "all-access",
      "questionBankKey": "il-wastewater-treatment",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
  {
      "courseKey": "il-wastewater-collection",
      "displayName": "Illinois Wastewater Collection System Operator",
      "shortName": "IL Collection",
      "provinceOrRegion": "united-states",
      "examFamily": "us-state",
      "track": "wastewater-collection",
      "classLevel": 0,
      "quizPath": "/us/practice/il-wastewater-collection",
      "mockExamPath": "/us/mock/il-wastewater-collection",
      "flashcardPath": "/us/flashcards/il-wastewater-collection",
      "formulaPath": null,
      "productKey": "il-wastewater-collection",
      "subscriptionTier": "all-access",
      "questionBankKey": "il-wastewater-collection",
      "teamAssignable": false,
      "aliases": [],
      "isActive": false
  },
];

// ---------------------------------------------------------------------------
// Internal index — built once at module load time
// ---------------------------------------------------------------------------

/** Primary index: canonical courseKey → entry */
const BY_KEY = new Map<string, CourseEntry>();
/** Alias index: alias → canonical entry */
const BY_ALIAS = new Map<string, CourseEntry>();

for (const entry of REGISTRY) {
  BY_KEY.set(entry.courseKey, entry);
  for (const alias of entry.aliases) {
    BY_ALIAS.set(alias, entry);
  }
}

// ---------------------------------------------------------------------------
// Public helpers
// ---------------------------------------------------------------------------

/**
 * Look up a course by its canonical key.
 * Returns undefined for unknown keys — callers must handle this (fail closed).
 */
export function getCourseByKey(key: string): CourseEntry | undefined {
  return BY_KEY.get(key);
}

/**
 * Look up a course by a legacy alias.
 * Returns undefined if the alias is not registered.
 */
export function getCourseByAlias(alias: string): CourseEntry | undefined {
  return BY_ALIAS.get(alias);
}

/**
 * Resolve a key that may be either canonical or an alias.
 * Returns the canonical CourseEntry, or undefined if not found.
 * Use this at input boundaries (e.g. team seat assignment, quiz route).
 */
export function resolveCourseKey(key: string): CourseEntry | undefined {
  return BY_KEY.get(key) ?? BY_ALIAS.get(key);
}

/**
 * Check whether a key is a valid canonical course key for the given exam family.
 * FAIL CLOSED: returns false for unknown keys or cross-family keys.
 */
export function isValidCourseKeyForFamily(
  key: string,
  family: ExamFamily,
): boolean {
  const entry = BY_KEY.get(key);
  return entry !== undefined && entry.examFamily === family && entry.isActive;
}

/**
 * Return all active courses for a given exam family.
 */
export function getCoursesForFamily(family: ExamFamily): CourseEntry[] {
  return REGISTRY.filter((e) => e.examFamily === family && e.isActive);
}

/**
 * Return all active courses for a given subscription tier and exam family.
 */
export function getCoursesForSubscriptionTier(
  tier: CourseEntry["subscriptionTier"],
  family: ExamFamily,
): CourseEntry[] {
  return REGISTRY.filter(
    (e) => e.subscriptionTier === tier && e.examFamily === family && e.isActive,
  );
}

/**
 * Return all team-assignable courses for a given exam family.
 */
export function getTeamAssignableCourses(family: ExamFamily): CourseEntry[] {
  return REGISTRY.filter(
    (e) => e.examFamily === family && e.teamAssignable && e.isActive,
  );
}

/**
 * Given a canonical course key and exam family, return the subscription tier.
 * FAIL CLOSED: returns null for unknown or cross-family keys.
 */
export function courseKeyToTierStrict(
  key: string,
  family: ExamFamily,
): CourseEntry["subscriptionTier"] | null {
  const entry = BY_KEY.get(key);
  if (!entry || entry.examFamily !== family || !entry.isActive) return null;
  return entry.subscriptionTier;
}

/**
 * Return the quiz and mock exam routes for a course key.
 * Returns null if the key is unknown.
 */
export function getRouteForCourse(
  key: string,
): { quizPath: string; mockExamPath: string } | null {
  const entry = BY_KEY.get(key);
  if (!entry) return null;
  return { quizPath: entry.quizPath, mockExamPath: entry.mockExamPath };
}

/**
 * Return all active course keys as a flat array.
 * Useful for validation schemas.
 */
export function getAllActiveCourseKeys(): string[] {
  return REGISTRY.filter((e) => e.isActive).map((e) => e.courseKey);
}

/**
 * Return all active course keys for a given exam family as a flat array.
 */
export function getAllActiveCourseKeysForFamily(family: ExamFamily): string[] {
  return REGISTRY.filter((e) => e.examFamily === family && e.isActive).map(
    (e) => e.courseKey,
  );
}

/**
 * True when a course may be presented to a learner studying in the United
 * States. Two different families qualify, and they are NOT interchangeable:
 *
 * - "us-wpi": a dedicated US Class I course with its own US question bank,
 *   blueprint and formula sheet.
 * - "western": the shared WPI-aligned Canadian course that US learners can
 *   also buy, presented honestly as shared preparation.
 * - "us-state": a dedicated state-specific US course with a state-owned bank
 *   identity and no implied WPI match.
 *
 * Callers that need to distinguish the two must test `examFamily` directly.
 * This helper exists only so US-context presentation (course bar labels,
 * study-context links) covers both instead of silently falling back to an
 * Ontario label.
 */
export function isUSPresentableFamily(family: ExamFamily | undefined): boolean {
  return family === "us-wpi" || family === "us-state" || family === "western";
}

/**
 * Return the full registry (read-only view).
 * Prefer the typed helpers above for most use cases.
 */
export function getAllCourses(): readonly CourseEntry[] {
  return REGISTRY;
}

/**
 * Returns the exam type(s) for a given courseKey.
 * For most courses this is a single-element array [questionBankKey].
 * Returns [] for unknown keys (fail closed).
 */
export function getExamTypesForCourseKey(courseKey: string): string[] {
  const entry = resolveCourseKey(courseKey);
  if (!entry) return [];
  return [entry.questionBankKey];
}

/**
 * Returns a human-readable label for a courseKey.
 * Equivalent to the legacy courseKeyToLabel from products.ts.
 * Falls back to the courseKey itself if not found.
 * The province parameter is accepted for API compatibility but not used
 * (province is encoded in the courseKey itself via the registry).
 */
export function courseKeyToLabel(courseKey: string, _province?: string): string {
  const entry = resolveCourseKey(courseKey);
  return entry?.displayName ?? courseKey;
}

/**
 * Returns team-assignable courses for a province as { key, label } pairs.
 * Drop-in replacement for the legacy getTeamCourseOptions from products.ts.
 * Province values: "ontario" | "western" (or any string — unknown maps to ontario).
 */
export function getTeamCourseOptions(
  province: string,
): { key: string; label: string }[] {
  const family: ExamFamily = province === "western" || province === "nova-scotia" ? "western" : "ontario";
  return getTeamAssignableCourses(family).filter((e) =>
    province !== "nova-scotia" || e.classLevel < 4 ||
    (e.track !== "water-distribution" && e.track !== "wastewater-collection"),
  ).map((e) => ({
    key: e.courseKey,
    label: e.displayName,
  }));
}

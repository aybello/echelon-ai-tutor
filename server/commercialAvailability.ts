import { wastewaterProductKey, wastewaterStreamForProduct, wastewaterStreams, wastewaterVersion } from "../shared/wastewaterPaths";
import { and, count, inArray } from "drizzle-orm";
import { questions } from "../drizzle/schema";
import { getCourseByKey } from "../shared/courseRegistry";
import type { EchelonProduct } from "../shared/products";
import { learnerVisibleQuestionFilter } from "./questionGovernance";
import { US_TEAM_LIBRARY } from "../shared/usTeamLibrary";
import type { TeamStreamTier } from "../shared/teamPricing";
import { US_COMMERCIAL_RELEASE_KEYS } from "../shared/usCommercialRelease";

/** Courses that may be learner-visible but cannot enter individual checkout. None today. */
export const NON_COMMERCIAL_PRODUCT_KEYS: readonly string[] = [];
const NON_COMMERCIAL_PRODUCT_KEY_SET = new Set<string>(NON_COMMERCIAL_PRODUCT_KEYS);

/**
 * A deliberate commercial release boundary for the clean-database relaunch.
 * Adding a product here is a reviewed launch decision, not an automatic side
 * effect of content staging. The matching bank must also meet the minimum
 * live inventory requirement below before checkout can be created.
 */
export const COMMERCIAL_RELEASE_PRODUCT_KEYS = [
  "oit",
  "oit-ww",
  "class1-water",
  "class2-water",
  "class3-water",
  "class4-water",
  "class1-ww",
  "class2-ww",
  "class3-ww",
  "class4-ww",
  "wqa",
  "wpi-class1-water",
  "wpi-class2-water",
  "wpi-class3-water",
  "wpi-class4-water",
  "wpi-class1-wastewater",
  "wpi-class2-wastewater",
  "wpi-class3-wastewater",
  "wpi-class4-wastewater",
  "wpi-class1-water-coll",
  "wpi-class2-water-coll",
  "wpi-class3-water-coll",
  "wpi-class4-water-coll",
  "class1-water-dist",
  "limited-surface-water",
  // Ontario construction electrician, sold to individuals only. Checkout opens
  // once its practice bank is visible and meets the minimum below.
  "electrician-309a",
  "class2-water-dist",
  "class3-water-dist",
  "class4-water-dist",
  "class1-wastewater-coll",
  "class2-wastewater-coll",
  "class3-wastewater-coll",
  "class4-wastewater-coll",
  "wpi-class1-water-dist",
  "wpi-class2-water-dist",
  "wpi-class3-water-dist",
  "wpi-class4-water-dist",
  // US Class I, released 2026-10-08. 398 reviewed questions imported and
  // verified live; both banks clear the minimum inventory requirement.
  "us-class1-water",
  "us-class1-water-dist",
  // Texas Class D, released after governed content review and activation.
  "us-texas-class-d-water",
  // Texas Journeyman Electrician, sold to individuals only. Checkout opens once its
  // practice bank is visible and meets the minimum below.
  "tx-journeyman-electrician",
  "qc-opa",
  "qc-ord",
  "qc-ost",
  "qc-otufd",
  "qc-otund",
  "qc-oschv",
  "qc-ouca",
  "qc-odci",
  "qc-ocare",
  "qc-ocare-uv",
  ...US_COMMERCIAL_RELEASE_KEYS,
  ...wastewaterStreams.map(wastewaterProductKey),
] as const;
const COMMERCIAL_RELEASE_PRODUCT_KEY_SET = new Set<string>(COMMERCIAL_RELEASE_PRODUCT_KEYS);
export const MINIMUM_LIVE_QUESTION_COUNT = 100;

/**
 * New organization sales may proceed only for the verified commercial library.
 * Historical customer recovery remains a separate evidence-gated process and
 * is never triggered by a new Team or Flex checkout.
 */
export const ORGANIZATION_COMMERCE_ENABLED = true;
export const ORGANIZATION_COMMERCE_HOLD_MESSAGE =
  "Team checkout is temporarily unavailable. Please contact abello@echeloninstitute.ca for help.";

/**
 * Separate approvals for US employer terms and tax treatment. These controls
 * never disable individual sales or deny a previously paid term.
 */
export function usTeamRelease(terms?: string, tax?: string) {
  // A generic truthy environment value cannot approve a future offer. Keep
  // both decisions independent and fail closed on a missing or stale value.
  const policy = tax === "stripe-automatic" ? "stripe-automatic" as const : null;
  return { enabled: terms === "usd-annual-449-749-v1" && policy !== null, policy };
}
const usTeams = usTeamRelease(process.env.US_TEAM_OFFER_RELEASE, process.env.US_TEAM_TAX_POLICY);
export const US_TEAM_COMMERCE_ENABLED = usTeams.enabled;
export const US_TEAM_TAX_POLICY = usTeams.policy;
// Enable each new offer only for its reviewed price. These switches gate
// new purchases, never a paid licence or an existing subscription renewal.
export function usTeamAdditionalOffers(baseEnabled: boolean, sixMonth?: string, flex?: string) {
  return {
    sixMonth: baseEnabled && sixMonth === "usd-six-month-429-v1",
    flex: baseEnabled && flex === "usd-flex-80-v1",
  };
}

const additional = usTeamAdditionalOffers(US_TEAM_COMMERCE_ENABLED,
  process.env.US_TEAM_SIX_MONTH_RELEASE, process.env.US_TEAM_FLEX_RELEASE);
export const US_TEAM_SIX_MONTH_ENABLED = additional.sixMonth;
export const US_TEAM_FLEX_ENABLED = additional.flex;

export async function currentUsTeamKeys(tier: string, db: Parameters<typeof getCommercialAvailability>[0]) {
  if (!Object.hasOwn(US_TEAM_LIBRARY, tier)) return [];
  const keys = US_TEAM_LIBRARY[tier as TeamStreamTier];
  return (await getCommercialAvailability(db, keys.map(key => ({ key })))).map(row => row.key);
}

// Recheck the entire advertised stream at checkout, even after a quote.
export async function canSellUsTeamTier(tier: string, db: Parameters<typeof getCommercialAvailability>[0]) {
  if (!ORGANIZATION_COMMERCE_ENABLED || !US_TEAM_COMMERCE_ENABLED || US_TEAM_TAX_POLICY !== "stripe-automatic") return false;
  const keys = await currentUsTeamKeys(tier, db);
  return keys.length > 0 && keys.length === US_TEAM_LIBRARY[tier as TeamStreamTier].length;
}
export const US_TEAM_COMMERCE_HOLD_MESSAGE =
  "US team plans are not open for purchase yet. Contact abello@echeloninstitute.ca to be notified.";

export type CommercialAvailability = {
  key: string;
  questionCount: number;
};

type ProductWithKey = Pick<EchelonProduct, "key">;

export function selectCommercialAvailability(
  products: readonly ProductWithKey[],
  questionCountsByBank: ReadonlyMap<string, number>,
  publishedInventory?: ReadonlyMap<string, number>,
): CommercialAvailability[] {
  return products.flatMap((product) => {
    if (NON_COMMERCIAL_PRODUCT_KEY_SET.has(product.key)) return [];
    if (!COMMERCIAL_RELEASE_PRODUCT_KEY_SET.has(product.key)) return [];
    const course = getCourseByKey(product.key);
    if (!course || !course.isActive) return [];

    // A SQL row with a matching string must never release a file-backed pass.
    const counts = wastewaterStreamForProduct(product.key) ? publishedInventory : questionCountsByBank;
    const questionCount = Number(counts?.get(course.questionBankKey) ?? 0);
    if (!Number.isSafeInteger(questionCount) || questionCount < MINIMUM_LIVE_QUESTION_COUNT) return [];

    return [{ key: product.key, questionCount }];
  });
}

export async function getCommercialAvailability(
  db: {
    select: (...args: any[]) => any;
  },
  products: readonly ProductWithKey[],
): Promise<CommercialAvailability[]> {
  const requested = new Set(products.map(p => p.key));
  const candidateCourses = COMMERCIAL_RELEASE_PRODUCT_KEYS
    .filter(key => requested.has(key) && !wastewaterStreamForProduct(key))
    .map((productKey) => getCourseByKey(productKey))
    .filter((course): course is NonNullable<typeof course> => Boolean(course?.isActive));
  const bankKeys = candidateCourses.map((course) => course.questionBankKey);
  const rows = bankKeys.length === 0 ? [] : await db
    .select({ bankKey: questions.bankKey, questionCount: count() })
    .from(questions)
    .where(and(inArray(questions.bankKey, bankKeys), learnerVisibleQuestionFilter()))
    .groupBy(questions.bankKey);

  const questionCountsByBank = new Map<string, number>(
    (rows as Array<{ bankKey: string; questionCount: number | string }>).map((row) => [
      row.bankKey,
      Number(row.questionCount),
    ]),
  );
  // Manus can enable the reviewed revision or pause new orders without
  // affecting previously purchased access. New revisions require fresh review.
  const published = process.env.US_WASTEWATER_RELEASE === wastewaterVersion &&
    products.some(product => wastewaterStreamForProduct(product.key))
    ? (await import("./wastewaterCourses/inventory")).wastewaterInventory : undefined;
  return selectCommercialAvailability(products, questionCountsByBank, published);
}

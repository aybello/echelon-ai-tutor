import { and, count, eq } from "drizzle-orm";
import { questions } from "../../drizzle/schema";
import { getCourseByKey } from "../../shared/courseRegistry";
import { learnerVisibleQuestionFilter } from "../questionGovernance";
import type { Organization, OrganizationMember } from "../../drizzle/schema";
import { US_TEAM_BILLING, US_TEAM_SIX_MONTH_BILLING } from "../../shared/usTeamBilling";
import { US_TEAM_LIBRARY } from "../../shared/usTeamLibrary";
import { currentUsTeamKeys, MINIMUM_LIVE_QUESTION_COUNT } from "../commercialAvailability";

type Contract = Partial<Pick<Organization, "province" | "billingType" | "tier" | "status" | "termStart" | "termEnd" | "stripeCustomerId" | "stripeSubscriptionId" | "seatsTotal">>;
type Seat = Pick<OrganizationMember, "role" | "status" | "revokedAt" | "email" | "courseKey" | "courseKeys">;
type InventoryDb = Parameters<typeof currentUsTeamKeys>[1];

// These billing types are issued exclusively by the verified paid-invoice handler.
// Neither an open checkout nor a subscription update establishes a paid term.
export function paidUsTeam(org: Contract, now: Date): boolean {
  return org.province === "united-states" &&
    (org.billingType === US_TEAM_BILLING || (org.billingType === US_TEAM_SIX_MONTH_BILLING && org.tier === "all-access")) &&
    org.status === "active" && !!org.tier && Object.hasOwn(US_TEAM_LIBRARY, org.tier) &&
    !!org.stripeCustomerId && !!org.stripeSubscriptionId &&
    Number.isSafeInteger(org.seatsTotal) && org.seatsTotal! >= 2 && org.seatsTotal! <= 500 &&
    org.termStart instanceof Date && org.termStart <= now &&
    org.termEnd instanceof Date && org.termEnd > now;
}

/** Reuse one inventory read for a batch, never across requests or tiers.
 * The membership, identity and paid term still have to qualify on every call. */
export function usSeatReader(db: InventoryDb) {
  const inventory = new Map<string, ReturnType<typeof currentUsTeamKeys>>();
  return (org: Contract, seat: Seat, verifiedEmail: string, now: Date) =>
    readUsSeatKeys(db, org, seat, verifiedEmail, now, inventory);
}

export function usSeatKeys(db: InventoryDb, org: Contract, seat: Seat, verifiedEmail: string, now: Date) {
  return usSeatReader(db)(org, seat, verifiedEmail, now);
}

async function readUsSeatKeys(
  db: InventoryDb, org: Contract, seat: Seat, verifiedEmail: string, now: Date,
  inventory: Map<string, ReturnType<typeof currentUsTeamKeys>>,
) {
  if (!verifiedEmail || seat.email !== verifiedEmail || !paidUsTeam(org, now) ||
      seat.role !== "operator" || seat.status !== "assigned" || seat.revokedAt !== null) return [];
  // A US membership always has an explicit list. Never expand a tier or fall
  // back to the legacy single field when a record is incomplete.
  let parsed: unknown;
  try { parsed = JSON.parse(seat.courseKeys ?? "null"); } catch { return []; }
  if (!Array.isArray(parsed) || !parsed.length || parsed.length > 10 ||
      parsed[0] !== seat.courseKey || !parsed.every(key => typeof key === "string")) return [];
  const tier = org.tier!;
  if (!inventory.has(tier)) inventory.set(tier, currentUsTeamKeys(tier, db));
  const allowed = await inventory.get(tier)!;
  const assigned = allowed.filter(key => parsed.includes(key));

  // The combined Florida course is retired from sale when Classes A–D
  // launch. Honour only an existing explicit assignment for its paid term.
  // Do not add the retired key to options, or convert it to class passes.
  const legacy = "fl-wastewater-treatment";
  if ((org.tier !== "stream-wastewater" && org.tier !== "all-access") ||
      !parsed.includes(legacy) || US_TEAM_LIBRARY[org.tier].includes(legacy)) return assigned;
  const course = getCourseByKey(legacy);
  if (!course?.isActive || course.questionBankKey !== legacy) return assigned;
  const rows = await db.select({ bankKey: questions.bankKey, questionCount: count() })
    .from(questions)
    .where(and(eq(questions.bankKey, legacy), learnerVisibleQuestionFilter()))
    .groupBy(questions.bankKey);
  const visible = Number(rows.find((row: { bankKey: string }) => row.bankKey === legacy)?.questionCount);
  if (Number.isSafeInteger(visible) && visible >= MINIMUM_LIVE_QUESTION_COUNT) assigned.push(legacy);
  return assigned;
}

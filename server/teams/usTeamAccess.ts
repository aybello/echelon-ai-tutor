import type { Organization, OrganizationMember } from "../../drizzle/schema";
import { US_TEAM_LIBRARY } from "../../shared/usTeamLibrary";
import { currentUsTeamKeys } from "../commercialAvailability";

type Contract = Partial<Pick<Organization, "province" | "billingType" | "tier" | "status" | "termStart" | "termEnd" | "stripeCustomerId" | "stripeSubscriptionId" | "seatsTotal">>;
type Seat = Pick<OrganizationMember, "role" | "status" | "revokedAt" | "email" | "courseKey" | "courseKeys">;
type InventoryDb = Parameters<typeof currentUsTeamKeys>[1];

// This billing type is issued exclusively by the verified paid-invoice handler.
// Neither an open checkout nor a subscription update establishes a paid term.
export function paidUsTeam(org: Contract, now: Date): boolean {
  return org.province === "united-states" && org.billingType === "stripe-us-12m" &&
    org.status === "active" && !!org.tier && Object.hasOwn(US_TEAM_LIBRARY, org.tier) &&
    !!org.stripeCustomerId && !!org.stripeSubscriptionId &&
    Number.isSafeInteger(org.seatsTotal) && org.seatsTotal! >= 2 && org.seatsTotal! <= 500 &&
    org.termStart instanceof Date && org.termStart <= now &&
    org.termEnd instanceof Date && org.termEnd > now;
}

export async function usSeatKeys(db: InventoryDb, org: Contract, seat: Seat, verifiedEmail: string, now: Date) {
  if (!verifiedEmail || seat.email !== verifiedEmail || !paidUsTeam(org, now) ||
      seat.role !== "operator" || seat.status !== "assigned" || seat.revokedAt !== null) return [];
  // A US membership always has an explicit list. Never expand a tier or fall
  // back to the legacy single field when a record is incomplete.
  let parsed: unknown;
  try { parsed = JSON.parse(seat.courseKeys ?? "null"); } catch { return []; }
  if (!Array.isArray(parsed) || !parsed.length || parsed.length > 10 ||
      parsed[0] !== seat.courseKey || !parsed.every(key => typeof key === "string")) return [];
  const allowed = await currentUsTeamKeys(org.tier!, db);
  return allowed.filter(key => parsed.includes(key));
}

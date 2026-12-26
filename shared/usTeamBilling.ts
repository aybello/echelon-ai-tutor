import type { TeamTermMonths } from "./teamPricing";

// These markers are reserved for paid Stripe subscriptions. A US region
// alone must never be treated as proof of a paid term.
export const US_TEAM_BILLING = "stripe-us-12m";
export const US_TEAM_SIX_MONTH_BILLING = "stripe-us-6m";

export function usTeamBillingType(termMonths: TeamTermMonths = 12) {
  return termMonths === 6 ? US_TEAM_SIX_MONTH_BILLING : US_TEAM_BILLING;
}

export function isUsTeamBilling(value: unknown) {
  return value === US_TEAM_BILLING || value === US_TEAM_SIX_MONTH_BILLING;
}

/** Route inconsistent region/billing pairs into US validation, never the Canadian fallback. */
export function isUsTeamOrganization(org?: { province?: string | null; billingType?: string | null } | null) {
  return org?.province === "united-states" || isUsTeamBilling(org?.billingType);
}

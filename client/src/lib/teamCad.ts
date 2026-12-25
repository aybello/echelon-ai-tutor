import { formatTeamPriceCAD } from "@shared/teamPricing";
import { currentSiteLanguage } from "@/lib/siteLanguage";

/** Keep the plan cards, calculator and quote in the same display language. */
export function teamAmount(cents: number): string {
  if (currentSiteLanguage() !== "fr") return formatTeamPriceCAD(cents);
  const digits = cents % 100 !== 0 ? 2 : 0;
  return new Intl.NumberFormat("fr-CA", {
    style: "currency", currency: "CAD", minimumFractionDigits: digits, maximumFractionDigits: digits,
  }).format(cents / 100);
}

export function teamCad(cents: number): string {
  const amount = teamAmount(cents);
  return currentSiteLanguage() === "fr" ? `${amount} CA` : `CA${amount}`;
}

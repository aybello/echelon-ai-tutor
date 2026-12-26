import { SITE_ORIGINS } from "../../shared/sitePolicy";
import { ENV } from "../_core/env";

/** The paid organization's market selects the claim site, never the sender's browser. */
export function flexInvitationUrl(province: string | null | undefined, token: string) {
  const origin = province === "united-states" ? SITE_ORIGINS.US : ENV.appBaseUrl;
  return `${origin}/course-pass/claim?token=${encodeURIComponent(token)}`;
}

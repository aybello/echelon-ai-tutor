import { describe, expect, it } from "vitest";
import { isShareableLink } from "./ShareLink";

const home = "https://echelonpass.com";
const referral = "1a".repeat(16);
const invitation = "A_B-".repeat(10) + "abc";

describe("public share destinations", () => {
  it("accepts both public sites and the supported links", () => {
    for (const site of [home, "https://echeloninstitute.ca", "https://www.echeloninstitute.ca"]) {
      for (const path of ["/", "/us", "/crew-challenge", "/equipment-lab/centrifugal-pump", "/#ref=" + referral, "/community#crew=" + invitation]) {
        expect(isShareableLink(site + path), path).toBe(true);
      }
    }
  });

  it("keeps preview invitations on the current origin", () => {
    const preview = "http://localhost:3000";
    expect(isShareableLink(preview + "/community#crew=" + invitation, preview)).toBe(true);
    expect(isShareableLink(preview + "/community#crew=" + invitation, home)).toBe(false);
  });

  it("rejects private details, arbitrary URLs and malformed invitations", () => {
    for (const path of [
      "/dashboard?examResult=passed", "/login/otp", "/account", "/checkout", "/#access_token=secret",
      "/?ref=" + referral, "/#ref=" + referral + "&email=someone", "/#ref=" + referral.slice(1),
      "/community#crew=" + invitation + "A", "/community?returnTo=/account#crew=" + invitation,
      "/crew-challenge?score=10", "/equipment-lab/centrifugal-pump#session=5", "/../crew-challenge",
    ]) expect(isShareableLink(home + path), path).toBe(false);
    const withCredentials = new URL(home);
    withCredentials.username = "fixture";
    for (const link of ["", "javascript:alert(1)", "https://other.invalid/", withCredentials.href, "https://echelonpass.com:8443/"]) {
      expect(isShareableLink(link, home), link).toBe(false);
    }
  });
});

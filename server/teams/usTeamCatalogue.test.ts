import { teamCoverage, teamStateOptions } from "../../client/src/lib/usTeamCoverage";
import { expect, it } from "vitest";
import { getTeamCourseOptions } from "../../shared/courseRegistry";
import { US_TEAM_LIBRARY } from "../../shared/usTeamLibrary";
import { usTeamAdditionalOffers, usTeamRelease } from "../commercialAvailability";
import { auditUSCatalogue } from "../../scripts/audit-us-catalogue";
import { validateOrgCourseKeys } from "../stripe/subscriptionProducts";

const bySubject = {
  "water-treatment": "stream-water",
  "water-distribution": "stream-water-dist",
  "wastewater-treatment": "stream-wastewater",
  "wastewater-collection": "stream-wastewater-coll",
} as const;

it("requires independent explicit annual terms and tax choices", () => {
  const terms = "usd-annual-449-749-v1";
  expect(usTeamRelease()).toEqual({ enabled: false, policy: null });
  for (const value of ["", "yes", "true", "1", "usd-annual-v0", undefined]) {
    expect(usTeamRelease(value, "stripe-automatic").enabled).toBe(false);
    expect(usTeamRelease(terms, value).enabled).toBe(false);
  }
  expect(usTeamRelease(terms, "stripe-automatic")).toEqual({ enabled: true, policy: "stripe-automatic" });
});

it("keeps US Flex and six months separately gated behind the base offer and tax check", () => {
  const six = "usd-six-month-429-v1", flex = "usd-flex-80-v1";
  const closed = { sixMonth: false, flex: false };
  expect(usTeamAdditionalOffers(false, six, flex)).toEqual(closed);
  for (const value of [undefined, "", "true", "yes", "1", "usd-annual-449-749-v1"]) {
    expect(usTeamAdditionalOffers(true, value, value)).toEqual(closed);
  }
  expect(usTeamAdditionalOffers(true, flex, six)).toEqual(closed);
  expect(usTeamAdditionalOffers(true, six)).toEqual({ sixMonth: true, flex: false });
  expect(usTeamAdditionalOffers(true, undefined, flex)).toEqual({ sixMonth: false, flex: true });
  expect(usTeamAdditionalOffers(true, six, flex)).toEqual({ sixMonth: true, flex: true });
});

it("maps every US catalogue placement to the correct employer stream and to the assignable list", () => {
  const catalogue = auditUSCatalogue();
  expect(catalogue).toHaveLength(200);
  const all = new Set(catalogue.flatMap(r => r.products.map(p => p.key)));
  expect(all.size).toBe(155);
  expect(US_TEAM_LIBRARY["all-access"].slice().sort()).toEqual([...all].sort());
  expect(getTeamCourseOptions("united-states").map(c => c.key).sort()).toEqual([...all].sort());
  for (const [subject, tier] of Object.entries(bySubject)) {
    const placements = catalogue.filter(r => r.stream === subject);
    expect(new Set(placements.map(r => r.code)).size).toBe(50);
    for (const row of placements) {
      const keys = row.products.map(p => p.key).sort();
      expect(teamCoverage(row.code, subject as keyof typeof bySubject).map(o => o.key).sort()).toEqual(keys);
      expect([...teamStateOptions(row.code, tier).keys()].sort()).toEqual(keys);
      for (const key of keys) expect(teamStateOptions(row.code, "all-access").has(key)).toBe(true);
    }
    const expected = new Set(placements.flatMap(r => r.products.map(p => p.key)));
    expect(US_TEAM_LIBRARY[tier].slice().sort()).toEqual([...expected].sort());
    for (const key of all) {
      if (expected.has(key)) expect(validateOrgCourseKeys([key], tier, "united-states")).toEqual([key]);
      else expect(() => validateOrgCourseKeys([key], tier, "united-states")).toThrow();
    }
  }
});

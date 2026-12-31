import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync(new URL("./Pricing.tsx", import.meta.url), "utf8");

describe("Pricing commercial availability", () => {
  it("states the live individual and Teams access terms accurately", () => {
    expect(source).toContain("12 months of access from successful payment");
    expect(source).toContain("Teams Flex gives each named operator 6 months of access to one course.");
    expect(source).toContain("Teams Annual supports year-round organizational access by stream");
    expect(source).not.toMatch(/3- or 6-month|3 ou 6 mois|CA\$39/);
    expect(source).not.toContain("Team purchasing is temporarily paused");
  });

  it("routes US inquiries and Canadian team purchases to their own pages", () => {
    expect(source).toContain('const teamsHref = isUSPreparation ? `/us/teams${discovery}` : "/teams"');
    expect(source).toContain('window.location.href = teamsHref');
    expect(source).toContain('href={teamsHref}');
  });
});

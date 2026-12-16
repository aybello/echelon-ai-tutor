import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const teams = readFileSync(resolve(import.meta.dirname, "../components/HomepageTeams.tsx"), "utf8");

describe("homepage employer offer scope", () => {
  it("describes preparation and study records without implying Echelon certifies operators", () => {
    expect(teams).not.toContain("Get your crew certified");
    expect(teams).not.toContain("Faites certifier votre équipe");
    expect(teams).toContain("certification exam");
    expect(teams).toContain("examen de certification");
    expect(teams).toContain("does not issue operator certification");
    expect(teams).toContain("ne délivre pas de certification");
  });
  it("qualifies the lowest Flex price by course, term and supported region", () => {
    expect(teams).toContain("Ontario OIT");
    expect(teams).toContain("3-month");
    expect(teams).toContain("Ontario, Western Canada and Nova Scotia");
    expect(teams).toContain("Quebec employer");
    expect(teams).toContain("employeurs du Québec");
  });
  it("does not present the maximum marginal discount as an order-wide discount", () => {
    expect(teams).toContain("Graduated");
    expect(teams).toContain("50 onward");
    expect(teams).toContain("not the whole order");
    expect(teams).toContain("progressive");
  });
  it("does not invent a manager-request history and identifies recorded outcomes", () => {
    expect(teams).not.toContain("both exist because the managers who use Echelon asked for them");
    expect(teams).toContain("manager-recorded");
  });
});

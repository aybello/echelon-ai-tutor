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
    expect(teams).toContain("6-month licence");
    expect(teams).toContain("licence de 6 mois");
    expect(teams).not.toMatch(/3-month|3 mois/);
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
  it("keeps the employer FAQ consistent with supported team regions and human review", () => {
    const landing = readFileSync(resolve(import.meta.dirname, "Landing.tsx"), "utf8");
    const faq = landing.split('question={t("Can my employer pay for my training?"')[1]?.split("<FaqItem")[0] ?? "";
    expect(faq).toContain("Ontario, Western Canada and Nova Scotia");
    expect(faq).toContain("Quebec employers");
    expect(faq).toContain("employeurs du Québec");
    expect(faq).toContain("reviewed before any invoice or access is created");
    expect(faq).not.toContain("CA$39");
    expect(faq).not.toContain("39 $ CA");
  });
});

import { describe, expect, it } from "vitest";
import { frenchLabel } from "./frenchLabels";

describe("French labels for shared team tables", () => {
  it("translates regions, streams and volume bands", () => {
    expect(frenchLabel("Western Canada (WPI)")).toBe("Ouest canadien (WPI)");
    expect(frenchLabel("All Streams")).toBe("Tous les volets");
    expect(frenchLabel("5-9 licences")).toBe("5 à 9 licences");
    expect(frenchLabel("100+ licences")).toBe("100 licences et plus");
  });
  it("translates course names and prefers the longest stream match", () => {
    expect(frenchLabel("Class 2 Water Distribution and Supply")).toBe("Classe 2 - Distribution et approvisionnement en eau");
    expect(frenchLabel("WPI Class 3 Wastewater Collection")).toBe("WPI Classe 3 - Collecte des eaux usées");
  });
  it("leaves unknown labels unchanged", () => {
    expect(frenchLabel("Something new")).toBe("Something new");
  });
});

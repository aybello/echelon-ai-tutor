import { expect, it } from "vitest";
import { safeCurrentDestination, signInHref } from "./funnelNavigation";

it.each([["MA", "1"], ["MA", "2"], ["MA", "3"], ["MA", "4"], ["MA", "5C"], ["MA", "6C"], ["MD", "5A"], ["NY", "1A"],
  ["TN", "I"], ["TN", "II"], ["TN", "III"], ["TN", "IV"], ["WY", "1"], ["WY", "2"], ["WY", "3"], ["WY", "4"]])(
  "returns to %s wastewater treatment %s after sign-in", (state, grade) => {
    const path = "/us/wastewater/treatment?state=" + state + "&tab=mock&grade=" + grade;
    expect(signInHref(path + "&token=private&next=other")).toBe("/account?next=" + encodeURIComponent(path));
  });

it.each(["MA&grade=5A", "MA&grade=1&grade=2", "MD&grade=1", "MD&state=MA&grade=5A", "NY&grade=5A", "CA&grade=5A",
  "TN&grade=BNS", "TN&grade=1A", "TN&grade=III&grade=IV"])(
  "drops unmatched or ambiguous grades on return (%s)", query => {
    const path = "/us/wastewater/";
    for (const stream of ["treatment", "collection"]) {
      expect(safeCurrentDestination(path + stream + "?tab=mock&state=" + query)).not.toContain("grade=");
    }
  });

it("limits Wyoming collection to two levels", () => {
  for (const grade of ["1", "2", "3", "4", "I"]) {
    const root = "/us/wastewater/collection?state=WY&tab=mock";
    const path = root + "&grade=" + grade;
    expect(safeCurrentDestination(path)).toBe(grade === "1" || grade === "2" ? path : root);
  }
});

it.each(["collection", "treatment"])("retains only the South Dakota %s choices through sign-in", stream => {
  const root = "/us/wastewater/" + stream + "?state=SD&tab=mock";
  for (const grade of ["all", "I", "II", "III", "IV", "general", ...(stream === "treatment" ? ["SP"] : [])]) {
    const path = root + "&grade=" + grade;
    expect(signInHref(path + "&token=private&next=other")).toBe("/account?next=" + encodeURIComponent(path));
  }
  for (const grade of ["1", "5A", "I&grade=II", "I&state=NY", ...(stream === "collection" ? ["SP"] : [])]) {
    expect(safeCurrentDestination(root + "&grade=" + grade)).not.toContain("grade=");
  }
});

import { describe, expect, it } from "vitest";
import { defaultManagerFilters, managerFiltersFor, managerHref, managerViewFor, type ManagerView } from "./managerNavigation";

describe("manager navigation", () => {
  it.each(["operators", "desk", "reports", "recruitment", "managers"] as ManagerView[])("round-trips %s through a shareable path", view => {
    const link = managerHref("?query=private@example.test&member=29&orgId=3", view);
    expect(link).not.toMatch(/private|member|orgId/);
    expect(managerViewFor(new URL(link, "https://app.example.test").search)).toBe(view);
  });
  it("keeps allowed return and feedback destinations without accepting arbitrary search values", () => {
    expect(managerHref("?session_id=cs_test_X&flex_order_id=73&query=test", "desk", true))
      .toBe("/team?session_id=cs_test_X&flex_order_id=73&view=desk#desk-feedback");
    expect(managerHref("?session_id=attacker&flex_order_id=73", "recruitment")).toBe("/team?view=hiring");
    expect(managerViewFor("?view=reports&view=managers")).toBe("operators");
    expect(managerViewFor("?view=unknown")).toBe("operators");
  });
  it("only restores allowed filters for the verified organization", () => {
    const filters = { stage: "studying", status: "at_risk", sort: "accuracy", direction: "asc" };
    const entry = { orgId: 7, search: "private", ...filters };
    expect(managerFiltersFor(entry, 7)).toEqual(filters);
    expect(managerFiltersFor(entry, 8)).toEqual(defaultManagerFilters);
    expect(managerFiltersFor(entry)).toEqual(defaultManagerFilters);
    expect(managerFiltersFor({ orgId: 7, sort: "name", stage: "private", status: "bad", direction: "invalid" }, 7))
      .toEqual(defaultManagerFilters);
  });
});

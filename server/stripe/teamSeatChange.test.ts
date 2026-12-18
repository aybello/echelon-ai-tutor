import { describe, expect, it } from "vitest";
import { resolveTeamSeatChange } from "./teamSeatChange";

describe("team quantity uses live Stripe state", () => {
  it("rejects the stale DB 10, live 20, requested 15 accidental reduction", () => {
    expect(() => resolveTeamSeatChange(15, 10, 20, 5)).toThrow("Seat reductions take effect at renewal");
  });
  it("does not treat an unchanged stored count as permission to reduce live seats", () => {
    expect(() => resolveTeamSeatChange(10, 10, 20, 5)).toThrow();
  });
  it("returns unchanged for a retry already applied at Stripe", () => {
    expect(resolveTeamSeatChange(20, 10, 20, 5)).toBe("unchanged");
  });
  it("permits only an increase above both live and consumed counts", () => {
    expect(resolveTeamSeatChange(25, 10, 20, 20)).toBe("increase");
    expect(() => resolveTeamSeatChange(20, 10, 15, 21)).toThrow();
  });
  it("rejects an invalid live quantity", () => {
    expect(() => resolveTeamSeatChange(20, 10, 0, 5)).toThrow();
  });
});

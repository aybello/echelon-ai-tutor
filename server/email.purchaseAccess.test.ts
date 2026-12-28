import { describe, expect, it } from "vitest";
import { purchaseAccessLabel, purchaseAccessSummary } from "./email";

describe("purchaseAccessSummary", () => {
  it("discloses the exact recorded expiry for a new Individual Exam Pass", () => {
    expect(purchaseAccessSummary(new Date("2027-09-21T14:30:00.000Z")))
      .toBe("Access expires September 21, 2027 at 14:30 UTC.");
  });

  it("does not invent a term for historical purchases without an expiry", () => {
    expect(purchaseAccessSummary(null))
      .toBe("Your recorded access term is available in your account.");
  });

  it("uses the recorded-term fallback for an invalid serialized expiry", () => {
    expect(purchaseAccessLabel("not-a-date"))
      .toBe("Your recorded access term is available in your account");
  });

  it("keeps nonzero seconds and the same UTC instant in both receipt languages", () => {
    const expiry = "2029-02-28T07:34:56-05:00";
    expect(purchaseAccessLabel(expiry)).toBe("Access expires February 28, 2029 at 12:34:56 UTC");
    expect(purchaseAccessLabel(expiry, "fr")).toBe("Accès valide jusqu'au 28 février 2029 à 12 h 34 min 56 s UTC");
  });

  it("handles serialized queue payload timestamps", () => {
    expect(purchaseAccessSummary("2027-09-21T14:30:00.000Z"))
      .toBe("Access expires September 21, 2027 at 14:30 UTC.");
  });

  it("uses a punctuation-free label inside the purchase summary card", () => {
    expect(purchaseAccessLabel("2027-09-21T14:30:00.000Z"))
      .toBe("Access expires September 21, 2027 at 14:30 UTC");
  });
});

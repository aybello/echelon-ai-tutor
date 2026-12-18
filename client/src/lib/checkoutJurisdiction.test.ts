import { afterEach, describe, expect, it, vi } from "vitest";
import { PROVINCE_STORAGE_KEY } from "@/hooks/useProvince";
import { readCheckoutJurisdiction, readIndividualCheckoutContext } from "./checkoutJurisdiction";

describe("readCheckoutJurisdiction", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("prefers a valid route province over the saved preference", () => {
    expect(readCheckoutJurisdiction("province=BC", "ns")).toBe("BC");
  });

  it("uses the saved Nova Scotia province for a bookmarked or direct route", () => {
    expect(readCheckoutJurisdiction("", "ns")).toBe("NS");
  });

  it("reads Nova Scotia from the same localStorage key written by useProvince", () => {
    vi.stubGlobal("window", { localStorage: { getItem: vi.fn((key: string) => key === PROVINCE_STORAGE_KEY ? "ns" : null) } });
    expect(readCheckoutJurisdiction("")).toBe("NS");
  });

  it("ignores malformed route and stored province values", () => {
    expect(readCheckoutJurisdiction("province=XX", "invalid")).toBeUndefined();
  });
});

describe("individual US checkout jurisdiction", () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each(["us-state", "us-wpi", "western"] as const)("does not inherit Nova Scotia for %s in US context", family => {
    vi.stubGlobal("window", { localStorage: { getItem: () => "ns" } });
    const query = family === "western" ? "country=US" : "";
    expect(readIndividualCheckoutContext(query, family)).toEqual({ isUSStudy: true, jurisdiction: undefined });
    expect(readIndividualCheckoutContext("province=NS&country=US", family).jurisdiction).toBe("NS");
  });

  it("keeps Canadian province restrictions in Canadian flows", () => {
    vi.stubGlobal("window", { localStorage: { getItem: () => "ns" } });
    expect(readIndividualCheckoutContext("", "western")).toEqual({ isUSStudy: false, jurisdiction: "NS" });
    expect(readIndividualCheckoutContext("country=US", "ontario")).toEqual({ isUSStudy: false, jurisdiction: "NS" });
  });
});

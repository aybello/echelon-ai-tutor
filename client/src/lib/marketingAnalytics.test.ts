import { describe, expect, it } from "vitest";
import {
  deriveMarketingAttribution,
  getMarketingAttribution,
  marketingDeviceForWidth,
  marketingProvinceForPath,
  resolveSessionMarketingSource,
} from "./marketingAnalytics";

describe("marketing attribution", () => {
  it("uses coarse source categories without retaining the raw referrer or query", () => {
    expect(deriveMarketingAttribution({
      path: "/pricing",
      search: "?utm_source=fall-campaign&utm_campaign=operator-growth",
      referrer: "https://example.test/private?email=operator@example.com",
      viewportWidth: 390,
    })).toEqual({ source: "campaign", device: "mobile", province: "unknown", market: "CA", region: "unknown", channel: "unknown" });
  });

  it("classifies search, social, referral, and direct visits consistently", () => {
    expect(deriveMarketingAttribution({ path: "/courses/oit", referrer: "https://www.google.ca/search?q=operator+exam" }).source).toBe("organic");
    expect(deriveMarketingAttribution({ path: "/teams", referrer: "https://www.linkedin.com/feed/" }).source).toBe("social");
    expect(deriveMarketingAttribution({ path: "/pricing", referrer: "https://utility.example/training" }).source).toBe("referral");
    expect(deriveMarketingAttribution({ path: "/pricing" }).source).toBe("direct");
  });

  it("uses stable device and region categories", () => {
    expect(marketingDeviceForWidth(767)).toBe("mobile");
    expect(marketingDeviceForWidth(768)).toBe("tablet");
    expect(marketingDeviceForWidth(1100)).toBe("desktop");
    expect(marketingProvinceForPath("/wpi-class2-water")).toBe("western");
    expect(marketingProvinceForPath("/wpi-class2-water", "province=NS")).toBe("nova-scotia");
    expect(marketingProvinceForPath("/canada/ontario")).toBe("ontario");
    expect(marketingProvinceForPath("/account")).toBe("unknown");
  });

  it("has a server-safe fallback for pre-rendered routes", () => {
    expect(getMarketingAttribution("/teams")).toEqual({
      source: "direct",
      device: "desktop",
      province: "unknown", market: "CA", region: "unknown", channel: "unknown",
    });
  });

  it("keeps the first-touch acquisition source through SPA navigation", () => {
    expect(resolveSessionMarketingSource("organic", "campaign")).toBe("campaign");
    expect(resolveSessionMarketingSource("organic", "social")).toBe("social");
    expect(resolveSessionMarketingSource("campaign", "organic", true)).toBe("campaign");
    expect(resolveSessionMarketingSource("organic", null)).toBe("organic");
  });

  it("recognizes full search hostnames instead of accidental partial matches", () => {
    expect(deriveMarketingAttribution({ path: "/pricing", referrer: "https://evilgoogle.com/" }).source).toBe("referral");
    expect(deriveMarketingAttribution({ path: "/pricing", referrer: "https://maps.google.com/" }).source).toBe("organic");
  });
});

import { US_STATE_NAMES } from "../../../shared/usStateNames";
import { employerProvinces } from "../../../shared/employerRegions";
import { vi } from "vitest";

describe("storefront and acquisition reporting", () => {
  it("classifies every state and every Canadian province or territory without a default province", () => {
    expect(deriveMarketingAttribution({ origin: "https://echelonpass.com", path: "/" })).toMatchObject({market: "US",region:"unknown",province:"unknown"});
    for (const state of US_STATE_NAMES) {
      expect(deriveMarketingAttribution({path: "/us/states/" + state.slug, search:"?state=ZZ"})).toMatchObject({market:"US",region:"US-"+state.code,province:"unknown"});
      expect(deriveMarketingAttribution({path:"/pricing",search:"?country=US&province=BC&state="+state.code})).toMatchObject({market:"US",region:"US-"+state.code});
    }
    for (const [code, name] of employerProvinces) {
      expect(deriveMarketingAttribution({path:"/canada/"+name.toLowerCase().replaceAll(" ","-")})).toMatchObject({market:"CA",region:"CA-"+code});
    }
  });
  it("keeps only bounded paid source signals and clears them on opt-out", () => {
    const store = new Map<string,string>();
    const location = {pathname:"/",origin:"https://echelonpass.com",search:"?gclid=never_retained"};
    const navigator = {globalPrivacyControl:false};
    vi.stubGlobal("window",{location, navigator,localStorage:{getItem:()=>null}});
    vi.stubGlobal("document",{referrer:""});
    vi.stubGlobal("sessionStorage",{getItem:store.get.bind(store),setItem:store.set.bind(store),removeItem:store.delete.bind(store)});
    try {
      expect(getMarketingAttribution().channel).toBe("google");
      location.search = "";
      expect(getMarketingAttribution("/us/courses").channel).toBe("google");
      expect([...store.values()]).not.toContain("never_retained");
      location.search = "?utm_source=facebook&utm_medium=paid_social";
      expect(getMarketingAttribution().channel).toBe("meta");
      navigator.globalPrivacyControl = true;
      expect(getMarketingAttribution().channel).toBe("unknown");
      expect(store.size).toBe(0);
    } finally { vi.unstubAllGlobals(); }
    expect(deriveMarketingAttribution({path:"/",search:"?fbclid=abc"}).channel).toBe("unknown");
  });
});

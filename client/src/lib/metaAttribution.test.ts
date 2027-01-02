import { afterEach, describe, expect, it, vi } from "vitest";
import { canadianMetaLink, canadianMetaLinks, matchMetaAd, metaAdCountry, metaAdMarket, usMetaLink, usMetaMarkets } from "../../../shared/metaCampaigns";
import { US_STATE_NAMES } from "../../../shared/usStateNames";
import { getStateBySlug } from "../../../shared/usExamRouting";
import { getCourseByKey } from "../../../shared/courseRegistry";
import { getMarketingAttribution, paidCheckoutContext } from "./marketingAnalytics";

const tags = [
  ["calgary", "calgary_wwt_jan2027", "operator_levels_1_4", "calgary-levels"],
  ["vancouver", "bc_metro_vancouver_7d", "operators_teams_feed", "vancouver-crew"],
  ["toronto-peel", "on_wwt2_gta_7d", "humber_feed", "toronto-humber"],
  ["toronto-peel", "on_wwt2_gta_7d", "clarkson_feed", "peel-clarkson"],
  ["toronto-peel", "on_wwt2_gta_7d", "north_toronto_feed", "toronto-north"],
  ["toronto-peel", "on_wwt2_gta_7d", "ashbridges_bay_feed", "toronto-ashbridges"],
  ["toronto-peel", "on_wwt2_gta_7d", "ge_booth_feed", "peel-booth"],
  ["toronto-peel", "on_wwt2_gta_7d", "highland_creek_feed", "toronto-highland"],
  ["ottawa", "ottawa_wwt2", "ropec_class2", "ottawa-class2"],
] as const;
function link(campaign: string, creative: string) {
  return "?utm_source=meta&utm_medium=paid_social&utm_campaign=" + campaign +
    "&utm_content=" + creative + "&fbclid=not-stored&email=private%40example.test";
}
function setup(search = link(tags[0][1], tags[0][2])) {
  const storage = new Map<string, string>();
  const location = { pathname: "/", origin: "https://echeloninstitute.ca", search };
  const navigator = { globalPrivacyControl: false, doNotTrack: "0" };
  const localStorage = { getItem: vi.fn((): string | null => null) };
  vi.stubGlobal("window", { location, navigator, localStorage, innerWidth: 390 });
  vi.stubGlobal("document", { referrer: "https://example.test/?private" });
  vi.stubGlobal("sessionStorage", {
    getItem: storage.get.bind(storage), setItem: storage.set.bind(storage), removeItem: storage.delete.bind(storage),
  });
  return { storage, location, navigator, localStorage };
}
afterEach(() => vi.unstubAllGlobals());

describe("bounded Canadian Meta campaign codes", () => {
  it("leaves an untagged referral checkout free of marketing storage", () => {
    const { location, storage } = setup("?country=US&state=NY");
    location.pathname = "/us/courses";
    location.origin = "https://echelonpass.com";
    storage.set("echelon.referral", "synthetic");
    expect(paidCheckoutContext()).toEqual({});
    expect([...storage]).toEqual([["echelon.referral", "synthetic"]]);
    storage.delete("echelon.referral");
    expect(paidCheckoutContext()).toEqual({});
    expect(storage.size).toBe(0);
  });

  it.each(tags)("carries %s %s %s through plain navigation and checkout", (market, campaign, creative, id) => {
    const { storage, location } = setup(link(campaign, creative));
    if (market === "ottawa") location.pathname = "/class2-ww";
    const entry = getMarketingAttribution();
    expect(entry.metaAd).toBe(id);
    expect(metaAdMarket(entry.metaAd)).toBe(market);
    location.pathname = "/pricing";
    location.search = "?province=ON&product=class2-ww";
    const checkout = paidCheckoutContext();
    expect(checkout).toMatchObject({ analyticsContext: { metaAd: id, channel: "meta", region: "CA-ON" } });
    const stored = JSON.stringify([checkout, ...storage.entries()]);
    for (const raw of [campaign, creative, "private", "not-stored", "fbclid", "utm_", "example.test"]) {
      expect(stored).not.toContain(raw);
    }
  });

  it.each(["?utm_source=other", "?utm_campaign=unknown", "?utm_medium=organic",
    "?fbclid=social-share", "?gclid=another", "?utm_source=meta&utm_medium=paid_social"])(
    "removes stale ad codes after another entry %s", search => {
      const { location } = setup();
      expect(getMarketingAttribution().metaAd).toBe("calgary-levels");
      location.search = search;
      expect(getMarketingAttribution().metaAd).toBeUndefined();
      location.search = "";
      expect(getMarketingAttribution().metaAd).toBeUndefined();
    }
  );

  it.each(["?utm_medium=organic", "?utm_campaign=other", "?fbclid=shared", "?utm_content=unrecognized",
    "?utm_source=meta&utm_medium=paid_social&gclid=another", "?utm_source=meta&utm_medium=paid_social&wbraid=another"])(
    "does not give a later checkout stale paid credit after %s", search => {
      const { location } = setup();
      expect(getMarketingAttribution().channel).toBe("meta");
      location.search = search;
      expect(getMarketingAttribution().channel).toBe("unknown");
      location.pathname = "/pricing";
      location.search = "";
      expect(paidCheckoutContext()).toEqual({});
    }
  );

  it("does not revive an old campaign when tab writes fail on the next arrival", () => {
    const { location, storage } = setup();
    expect(getMarketingAttribution().metaAd).toBe("calgary-levels");
    location.search = "?utm_source=other";
    vi.stubGlobal("sessionStorage", {
      getItem: storage.get.bind(storage), removeItem: storage.delete.bind(storage),
      setItem() { throw Error("full"); },
    });
    expect(paidCheckoutContext()).toEqual({});
    location.search = "";
    sessionStorage.setItem = storage.set.bind(storage);
    expect(paidCheckoutContext()).toEqual({});
  });

  it("replaces earlier campaigns and rejects mixed, duplicated, unknown and US tags", () => {
    const { location } = setup();
    expect(getMarketingAttribution().metaAd).toBe("calgary-levels");
    location.search = link(tags[1][1], tags[1][2]);
    expect(getMarketingAttribution().metaAd).toBe("vancouver-crew");
    for (const suffix of ["&utm_content=operators_teams_feed", "&utm_campaign=two", "&utm_source=meta",
      "&utm_medium=paid_social", "&gclid=google", "&wbraid=mixed", "&gbraid=other"]) {
      expect(matchMetaAd(new URLSearchParams(location.search + suffix))).toBeUndefined();
    }
    expect(matchMetaAd(new URLSearchParams(link(tags[0][1], tags[1][2])))).toBeUndefined();
    expect(metaAdMarket("__proto__")).toBeUndefined();
    location.origin = "https://echelonpass.com";
    expect(getMarketingAttribution().metaAd).toBeUndefined();
    location.origin = "https://echeloninstitute.ca";
    location.pathname = "/account";
    expect(getMarketingAttribution().metaAd).toBeUndefined();
  });

  it.each(["gpc", "dnt", "refusal", "disabled"])("forgets the tab attribution on %s", reason => {
    const { storage, navigator, localStorage, location } = setup();
    expect(getMarketingAttribution().metaAd).toBeDefined();
    location.search = "";
    if (reason === "gpc") navigator.globalPrivacyControl = true;
    if (reason === "dnt") navigator.doNotTrack = "1";
    if (reason === "refusal") localStorage.getItem.mockReturnValue("denied");
    if (reason === "disabled") localStorage.getItem.mockImplementation(() => { throw Error("blocked"); });
    expect(paidCheckoutContext()).toEqual({});
    expect(storage.size).toBe(0);
  });

  it("leaves a purchase available when tab storage fails", () => {
    setup();
    vi.stubGlobal("sessionStorage", { getItem() { throw Error("disabled"); } });
    expect(paidCheckoutContext()).toEqual({});
  });
});

function openUS(target: string) {
  const url = new URL(usMetaLink(target)!);
  const browser = setup(url.search);
  browser.location.pathname = url.pathname;
  browser.location.origin = url.origin;
  return browser;
}

describe("US state and nationwide operator links", () => {
  it("provides one link for every state, one for nationwide ads and one for Texas electricians", () => {
    const targets = new Set(usMetaMarkets.map(market => usMetaLink(market.id)));
    expect(targets.size).toBe(52);
    expect(targets.has(undefined)).toBe(false);
    for (const key of ["CA", "US-XX", "US-__proto__", "https://elsewhere.example.test"]) {
      expect(usMetaLink(key)).toBeUndefined();
    }
    expect(usMetaLink("US-NC")).toBe("https://echelonpass.com/us/states/north-carolina?utm_source=meta&utm_medium=paid_social&utm_campaign=us_nc_operators&utm_content=operator_practice");
  });

  it.each(US_STATE_NAMES)("round trips the reviewed $name state route through checkout", state => {
    const id = "US-" + state.code;
    const { location, storage } = openUS(id);
    expect(location.origin).toBe("https://echelonpass.com");
    expect(location.pathname).toBe("/us/states/" + state.slug);
    expect(getStateBySlug(state.slug)?.code).toBe(state.code);
    location.search += "&fbclid=not-stored";
    const arrival = getMarketingAttribution();
    expect(arrival).toMatchObject({ market: "US", region: id, channel: "meta" });
    expect(metaAdMarket(arrival.metaAd)).toBe(id);
    expect(metaAdCountry(arrival.metaAd)).toBe("US");
    location.pathname = "/pricing";
    location.search = "?country=US&state=TX";
    expect(paidCheckoutContext()).toMatchObject({
      analyticsContext: { market: "US", channel: "meta", region: "US-TX", metaAd: arrival.metaAd },
    });
    expect(JSON.stringify([...storage])).not.toMatch(/fbclid|not-stored|utm_|echelonpass|operator_practice/);
  });

  it("keeps nationwide visits distinct from the state selected later", () => {
    const { location } = openUS("US");
    expect(location.pathname).toBe("/");
    expect(getMarketingAttribution().metaAd).toBe("us-national-operators");
    location.pathname = "/us";
    expect(getMarketingAttribution().metaAd).toBe("us-national-operators");
    location.pathname = "/us/states/california";
    location.search = "";
    expect(getMarketingAttribution()).toMatchObject({
      market: "US", region: "US-CA", metaAd: "us-national-operators",
    });
  });

  it("does not assign US ads from an ordinary state visit or the wrong public page", () => {
    const { location } = openUS("US-CA");
    const valid = { ...location };
    for (const overrides of [
      { origin: "https://echeloninstitute.ca" }, { origin: "https://echelonpass.com.example.test" },
      { pathname: "/account" }, { pathname: "/us/states/new-york" }, { search: "?state=CA" },
      { search: valid.search.replace("us_ca_operators", "us_zz_operators") },
      { search: valid.search.replace("paid_social", "organic") },
      { search: valid.search.replace("operator_practice", "arbitrary") },
      ...["&utm_source=meta", "&utm_medium=paid_social", "&utm_campaign=us_ca_operators",
        "&utm_content=operator_practice", "&wbraid=second", "&state=TX", "&state=CA&state=CA",
        "&province=BC", "&country=CA"].map(suffix => ({ search: valid.search + suffix })),
    ]) {
      Object.assign(location, valid, overrides);
      expect(getMarketingAttribution().metaAd).toBeUndefined();
    }
  });

  it("respects opt-outs, replaces the last tagged market and clears it across storefronts", () => {
    const { location, navigator, storage } = openUS("US-CA");
    expect(getMarketingAttribution().metaAd).toBe("us-ca-operators");
    const tx = new URL(usMetaLink("US-TX")!);
    Object.assign(location, { origin: "https://www.echelonpass.com", pathname: tx.pathname, search: tx.search });
    expect(getMarketingAttribution().metaAd).toBe("us-tx-operators");
    location.search = "";
    navigator.globalPrivacyControl = true;
    expect(paidCheckoutContext()).toEqual({});
    expect(storage.size).toBe(0);
    navigator.globalPrivacyControl = false;
    expect(getMarketingAttribution().metaAd).toBeUndefined();
    location.search = tx.search;
    expect(getMarketingAttribution().metaAd).toBe("us-tx-operators");
    Object.assign(location, { origin: "https://echeloninstitute.ca", pathname: "/pricing", search: "" });
    expect(getMarketingAttribution().metaAd).toBeUndefined();
  });
});

describe("electrician ads in both countries", () => {
  const ads = [
    { market: "ca-electricians", country: "CA", link: canadianMetaLink("ca-electricians")!, course: "electrician-309a", checkout: "/pricing", search: "?product=electrician-309a&province=BC" },
    { market: "US-TX-electricians", country: "US", link: usMetaLink("US-TX-electricians")!, course: "tx-journeyman-electrician", checkout: "/courses/tx-journeyman-electrician", search: "" },
  ] as const;
  function arrive(link: string, pathname?: string) {
    const url = new URL(link);
    const browser = setup(url.search);
    Object.assign(browser.location, { origin: url.origin, pathname: pathname ?? url.pathname });
    return browser;
  }

  it("offers the exact links to put in the ads", () => {
    expect(ads.map(ad => ad.link)).toEqual([
      "https://echeloninstitute.ca/courses/electrician-309a?utm_source=meta&utm_medium=paid_social&utm_campaign=ca_electricians&utm_content=electrician_practice",
      "https://echelonpass.com/courses/tx-journeyman-electrician?utm_source=meta&utm_medium=paid_social&utm_campaign=us_tx_electricians&utm_content=electrician_practice",
    ]);
    expect(canadianMetaLinks.map(market => market.id)).toEqual(["ca-electricians"]);
    expect(canadianMetaLink("calgary")).toBeUndefined();
  });

  it.each(ads)("credits $market from the course page or its free questions, through to checkout", ad => {
    for (const path of [`/courses/${ad.course}`, getCourseByKey(ad.course)!.quizPath]) {
      const { location } = arrive(ad.link, path);
      const arrival = getMarketingAttribution();
      expect(arrival.channel, path).toBe("meta");
      expect(metaAdMarket(arrival.metaAd)).toBe(ad.market);
      expect(metaAdCountry(arrival.metaAd)).toBe(ad.country);
      Object.assign(location, { pathname: ad.checkout, search: ad.search });
      expect(paidCheckoutContext()).toMatchObject({ analyticsContext: { channel: "meta", market: ad.country, metaAd: arrival.metaAd } });
    }
  });

  it.each(ads)("never counts $market from a water page, the other country or another state", ad => {
    for (const path of ["/", "/class2-ww", "/us", "/us/states/texas", "/pricing"]) {
      arrive(ad.link, path);
      expect(getMarketingAttribution().metaAd, path).toBeUndefined();
    }
    const other = arrive(ad.link);
    other.location.origin = ad.country === "CA" ? "https://echelonpass.com" : "https://echeloninstitute.ca";
    expect(getMarketingAttribution().metaAd).toBeUndefined();
    if (ad.country === "US") {
      arrive(ad.link + "&state=TX");
      expect(getMarketingAttribution().metaAd).toBe("us-tx-electricians");
      arrive(ad.link + "&state=OK");
      expect(getMarketingAttribution().metaAd).toBeUndefined();
    }
  });

  it("keeps water ads off the electrician pages", () => {
    arrive(usMetaLink("US-TX")!, "/courses/tx-journeyman-electrician");
    expect(getMarketingAttribution().metaAd).toBeUndefined();
    const { location } = setup(link(tags[0][1], tags[0][2]));
    location.pathname = "/courses/electrician-309a";
    expect(getMarketingAttribution().metaAd).toBeUndefined();
  });
});

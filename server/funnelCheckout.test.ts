import { canadianAnnualPrice } from "./stripe/canadianAnnualPrice.fixture";
import { resetTeamPriceCache } from "./stripe/teamGraduatedPrice";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { paymentDimensions } from "./marketingDimensions";
import { stripeRouter } from "./routers/stripeRouter";
import { teamFlexRouter } from "./routers/teamFlexRouter";
import type { TrpcContext } from "./_core/context";
import { ENV } from "./_core/env";
import { ALL_PRODUCTS, usPricedProduct } from "../shared/products";
import { matchedUSCourses, US_STATE_CONFIGS } from "../shared/usExamRouting";

const mocks = vi.hoisted(() => ({ create: vi.fn(), priceList: vi.fn(), priceCreate: vi.fn(), getDb: vi.fn(), availability: vi.fn(), track: vi.fn(), paymentSchemaReady: vi.fn() }));
vi.mock("./stripe/stripe", () => ({ stripe: { prices: { list: mocks.priceList, create: mocks.priceCreate }, checkout: { sessions: { create: mocks.create } } } }));
vi.mock("./db", () => ({ getDb: mocks.getDb }));
vi.mock("./commercialAvailability", () => ({ getCommercialAvailability: mocks.availability, ORGANIZATION_COMMERCE_ENABLED: true }));
vi.mock("./stripe/paymentSchemaReadiness", () => ({ assertIndividualPaymentSchemaReady: mocks.paymentSchemaReady }));
vi.mock("./analytics", () => ({ trackEvent: mocks.track, hashAnalyticsAnonymousId: vi.fn() }));
vi.mock("./_core/notification", () => ({ notifyOwner: vi.fn() }));
vi.mock("./_core/env", () => ({ ENV: {
  appBaseUrl: "https://echeloninstitute.ca", isProduction: false, cookieSecret: "synthetic-funnel-secret",
} }));

function caller(referrer?: string, province: string | null = null, host = "echeloninstitute.ca", origin: string | undefined = `https://${host}`) {
  return stripeRouter.createCaller({
    user: province ? { province } as TrpcContext["user"] : null, studentEmail: null,
    req: { headers: { referer: referrer, host, origin }, protocol: "https" },
    res: {},
  } as TrpcContext);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.create.mockResolvedValue({ url: "https://checkout.example.test/synthetic-session" });
  mocks.getDb.mockResolvedValue({});
  mocks.availability.mockResolvedValue(ALL_PRODUCTS.map(product => ({ key: product.key, questionCount: 400 })));
  mocks.paymentSchemaReady.mockResolvedValue(undefined);
  mocks.track.mockResolvedValue(undefined);
});

it.each([
  ["echeloninstitute.ca", "ottawa-class2", "class3-water", "cad"],
  ["echelonpass.com", "us-tx-operators", "wpi-class3-water", "usd"],
])("keeps signed-in admin checks out of Meta conversions on %s", async (host, metaAd, productKey, currency) => {
  const client = stripeRouter.createCaller({
    user: { role: "admin", id: 7, email: "review@example.test" }, studentEmail: null,
    req: { headers: { host, origin: "https://" + host, "x-echelon-activity": "allowed" }, protocol: "https" },
    res: {},
  } as unknown as TrpcContext);
  await client.createCheckoutSession({
    productKey, ...(currency === "cad" ? { province: "ON" as const } : { studyState: "TX" }),
    analyticsContext: { source: "campaign", channel: "meta", device: "mobile", province: "unknown",
      surface: "pricing", metaAd },
  });
  const params = mocks.create.mock.calls[0][0];
  expect(params.line_items[0].price_data.currency).toBe(currency);
  expect(params.metadata.analytics_meta_ad).toBeUndefined();
  expect(params.metadata.analytics_channel).toBe("unknown");
});

it.each([
  {}, { "x-echelon-activity": "denied" },
  { "x-echelon-activity": "allowed", dnt: "1" }, { "x-echelon-activity": "allowed", "sec-gpc": "1" },
])("respects measurement preferences for legacy Meta links %j", async headers => {
  const host = "echelonpass.com";
  const client = stripeRouter.createCaller({
    user: null, studentEmail: null,
    req: { headers: { host, origin: "https://" + host, ...headers }, protocol: "https" }, res: {},
  } as unknown as TrpcContext);
  await client.createCheckoutSession({
    productKey: "wpi-class3-water", studyState: "NY",
    utmSource: "meta", utmMedium: "paid_social", utmCampaign: "ny_ww_treatment",
  });
  expect(mocks.create.mock.calls[0][0].metadata).toMatchObject({
    analytics_channel: "unknown", utm_source: "", utm_medium: "", utm_campaign: "",
  });
});

describe("Canadian individual campaign attribution", () => {
  it.each([
    ["allowed", "meta", "ottawa-class2", "ottawa-class2"],
    ["denied", "meta", "ottawa-class2", undefined],
    ["allowed", "google", "ottawa-class2", undefined],
    ["allowed", "meta", "arbitrary", undefined],
    ["allowed", "meta", "us-ca-operators", undefined],
    ["allowed", "meta", 123, undefined],
  ] as const)("keeps pricing independent of %s / %s / %s", async (preference, channel, hint, expected) => {
    const host = "echeloninstitute.ca";
    const client = stripeRouter.createCaller({
      user: null, studentEmail: null,
      req: { headers: { host, origin: "https://" + host, "x-echelon-activity": preference }, protocol: "https" },
      res: {},
    } as unknown as TrpcContext);
    await client.createCheckoutSession({
      productKey: "class3-water", province: "ON",
      analyticsContext: { source: "campaign", channel, device: "mobile", province: "ontario",
        surface: "pricing", metaAd: hint as string },
    });
    const params = mocks.create.mock.calls[0][0];
    expect(params.line_items[0].price_data.unit_amount).toBe(ALL_PRODUCTS.find(p => p.key === "class3-water")!.priceCAD);
    expect(params.metadata.analytics_meta_ad).toBe(expected);
    expect(paymentDimensions(params.metadata)).toEqual({
      market: "CA", region: "CA-ON", channel: preference === "allowed" ? channel : "unknown",
      ...(expected ? { metaAd: expected } : {}),
    });
  });
});

describe("US individual campaign attribution", () => {
  it.each([
    ["allowed", "meta", "us-nc-operators", "us-nc-operators"],
    ["allowed", "meta", "us-national-operators", "us-national-operators"],
    ["allowed", "meta", "us-ca-operators", "us-ca-operators"],
    ["denied", "meta", "us-ca-operators", undefined],
    ["allowed", "meta", "ottawa-class2", undefined],
    ["allowed", "google", "us-ca-operators", undefined],
    ["allowed", "meta", "us-zz-operators", undefined],
  ] as const)("validates %s / %s / %s against the actual US checkout", async (preference, channel, hint, expected) => {
    const host = "echelonpass.com";
    const client = stripeRouter.createCaller({
      user: null, studentEmail: null,
      req: { headers: { host, origin: "https://" + host, "x-echelon-activity": preference }, protocol: "https" },
      res: {},
    } as unknown as TrpcContext);
    await client.createCheckoutSession({
      productKey: "wpi-class3-water", studyState: "TX",
      analyticsContext: { source: "campaign", channel, device: "mobile", province: "unknown",
        surface: "quiz-gate", market: "CA", region: "US-TX", metaAd: hint },
    });
    const params = mocks.create.mock.calls[0][0];
    expect(params.line_items[0].price_data).toMatchObject({ currency: "usd", unit_amount: 17900 });
    expect(params.metadata).toMatchObject({ checkout_site: "US", analytics_market: "US" });
    expect(params.metadata.analytics_meta_ad).toBe(expected);
    expect(paymentDimensions(params.metadata)).toEqual({
      market: "US", channel: preference === "allowed" ? channel : "unknown", region: "US-TX",
      ...(expected ? { metaAd: expected } : {}),
    });
  });
});

describe("individual checkout funnel cancellation", () => {
  it("returns every active Missouri WPI buyer to their own course even with no referrer", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2027-01-01T06:00:00Z"));
      const courses = matchedUSCourses(US_STATE_CONFIGS.MO);
      expect(courses.length).toBeGreaterThan(0);
      const host = "www.echelonpass.com";
      for (const { productKey } of courses) {
        const product = usPricedProduct(ALL_PRODUCTS.find(item => item.key === productKey))!;
        for (const [referer, studyState] of [
          [undefined, "MO"],
          ["https://outside.example.test/?state=TN", "MO"],
          [`https://${host}/us/states/missouri?token=private`, undefined],
        ]) {
          await caller(referer, null, host).createCheckoutSession({ productKey, studyState });
          const session = mocks.create.mock.lastCall![0];
          expect(session.metadata).toMatchObject({ product_key: productKey, checkout_site: "US", checkout_state: "MO" });
          expect(session.cancel_url).toBe(`https://${host}/pricing?product=${productKey}&country=US&state=MO`);
          expect(session.success_url).toBe(`https://${host}/purchase-success?session_id={CHECKOUT_SESSION_ID}&studyState=MO`);
          expect(session.line_items[0].price_data).toMatchObject({
            currency: "usd",
            unit_amount: product.priceUSD,
          });
        }
      }
    } finally { vi.useRealTimers(); }
  });

  it.each([
    "country=CA&state=MO",
    "country=CA&country=US&state=MO",
    "country=US&country=CA&state=MO",
    "country=US&country=US&state=MO",
    "country=US&state=MO&state=MO",
    "country=US&state=MO&state=AZ",
    "country=US&state=MO&province=BC",
    "country=US&state=MO&province=AB",
  ])("does not let an explicit MO hint override trusted catalogue context: %s", async search => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2027-01-01T06:00:00Z"));
      const productKey = "wpi-class2-water-dist";
      const host = "echelonpass.com";
      for (const studyState of [undefined, "MO"]) {
        await caller(`https://${host}/us/courses?${search}&usProduct=${productKey}`, null, host)
          .createCheckoutSession({ productKey, studyState });
        const session = mocks.create.mock.lastCall![0];
        expect(session.metadata.checkout_state).toBeUndefined();
        expect(session.success_url).not.toContain("studyState=");
        expect(session.cancel_url).not.toContain("state=MO");
        expect(session.metadata.product_key).toBe(productKey);
      }
    } finally { vi.useRealTimers(); }
  });

  it.each(["country=CA", "country=CA&country=US", "state=MO&state=MO"])(
    "rejects conflicting state-page context before path normalization: %s", async search => {
      vi.useFakeTimers({ toFake: ["Date"] });
      try {
        vi.setSystemTime(new Date("2027-01-01T06:00:00Z"));
        for (const studyState of [undefined, "MO"]) {
          await caller(`https://echelonpass.com/us/states/missouri?${search}`, null, "echelonpass.com")
            .createCheckoutSession({ productKey: "wpi-class2-water-dist", studyState });
          const session = mocks.create.mock.lastCall![0];
          expect(session.metadata.checkout_state).toBeUndefined();
          expect(session.success_url).not.toContain("studyState=");
          expect(session.cancel_url).not.toContain("state=MO");
        }
      } finally { vi.useRealTimers(); }
    },
  );

  it.each(["country=CA&state=MO", "country=CA&country=US&state=MO"])(
    "keeps the client-filtered no-referrer checkout free of MO context: %s", async _publicSearch => {
      vi.useFakeTimers({ toFake: ["Date"] });
      try {
        vi.setSystemTime(new Date("2027-01-01T06:00:00Z"));
        // The server cannot see a suppressed public URL. The browser regression
        // proves these URLs omit studyState; exercise exactly that wire payload.
        await caller(undefined, null, "echelonpass.com")
          .createCheckoutSession({ productKey: "wpi-class2-water-dist" });
        const session = mocks.create.mock.lastCall![0];
        expect(session.metadata.checkout_state).toBeUndefined();
        expect(session.success_url).not.toContain("studyState=");
        expect(session.cancel_url).not.toContain("state=MO");
      } finally { vi.useRealTimers(); }
    },
  );

  it.each([
    "/us/courses?state=MO",
    "/us/courses",
    "/us/states/missouri",
    "/us/states/missouri?state=AZ",
    "/pricing?country=US&state=MO&province=BC",
  ])("retains an explicit MO hint for compatible trusted public context: %s", async path => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2027-01-01T06:00:00Z"));
      const productKey = "wpi-class2-water-dist";
      await caller(`https://echelonpass.com${path}`, null, "echelonpass.com")
        .createCheckoutSession({ productKey, studyState: "MO", ...(path.startsWith("/pricing") ? { province: "BC" as const } : {}) });
      const session = mocks.create.mock.lastCall![0];
      expect(session.metadata.checkout_state).toBe("MO");
      expect(session.cancel_url).toBe(`https://echelonpass.com/pricing?product=${productKey}&country=US&state=MO`);
      expect(session.success_url).toContain("&studyState=MO");
    } finally { vi.useRealTimers(); }
  });

  it("keeps Missouri on the legacy BC pricing tab with or without a referrer", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2027-01-01T06:00:00Z"));
      const productKey = "wpi-class2-water-dist";
      const host = "echelonpass.com";
      const pricing = `https://${host}/pricing?product=${productKey}&country=US&state=MO`;
      for (const [referrer, studyState] of [[undefined, "MO"], [pricing + "&province=BC", undefined]]) {
        await caller(referrer, null, host).createCheckoutSession({ productKey, province: "BC", studyState });
        const session = mocks.create.mock.lastCall![0];
        expect(session.cancel_url).toBe(pricing);
        expect(session.success_url).toBe(`https://${host}/purchase-success?session_id={CHECKOUT_SESSION_ID}&studyState=MO`);
        expect(session.metadata.checkout_state).toBe("MO");
      }
    } finally { vi.useRealTimers(); }
  });

  it("rejects early, mismatched, ambiguous and Canadian Missouri WPI hints", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      const host = "echelonpass.com";
      const key = "wpi-class2-water-dist";
      vi.setSystemTime(new Date("2027-01-01T05:59:59.999Z"));
      await caller(`https://${host}/us/states/missouri`, null, host).createCheckoutSession({ productKey: key, studyState: "MO" });
      vi.setSystemTime(new Date("2027-01-01T06:00:00Z"));
      await caller().createCheckoutSession({ productKey: key, studyState: "MO" });
      for (const productKey of ["us-class1-water-dist", "wpi-class2-water-coll"]) {
        await caller(undefined, null, host).createCheckoutSession({ productKey, studyState: "MO" });
      }
      for (const search of ["state=MO&state=AZ", "state=MO&country=US&country=CA"]) {
        await caller(`https://${host}/us/courses?${search}`, null, host).createCheckoutSession({ productKey: key });
      }
      for (const path of ["pricing?province=AB", "pricing?province=NS", "pricing?province=BC&province=BC", "wpi-class2-water-dist?province=BC"]) {
        await caller(`https://${host}/${path}&country=US&state=MO`, null, host).createCheckoutSession({ productKey: key });
      }
      for (const [session] of mocks.create.mock.calls) {
        expect(session.metadata.checkout_state).toBeUndefined();
        expect(session.success_url).not.toContain("studyState=");
        expect(session.cancel_url).not.toContain("state=MO");
      }
    } finally { vi.useRealTimers(); }
  });

  it.each([
    ["echelonpass.com", "class3-water"],
    ["www.echelonpass.com", "wpi-class1-water"],
    ["echeloninstitute.ca", "us-class1-water-dist"],
    ["www.echeloninstitute.ca", "us-ww-treatment"],
  ])("blocks a pass outside its storefront before Stripe (%s, %s)", async (host, productKey) => {
    await expect(caller(undefined, null, host).createCheckoutSession({ productKey, studyState: "MO" }))
      .rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("blocks stale US offers viewed on a Canadian origin before opening a CAD cart", async () => {
    await expect(caller("https://echeloninstitute.ca/us/courses?country=US").createCheckoutSession({
      productKey: "wpi-class2-water-coll",
    })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("adds automatic exclusive tax to every individual catalogue pass without changing its base price", async () => {
    for (const product of ALL_PRODUCTS) {
      await caller(undefined, null, product.currency === "usd" ? "echelonpass.com" : "echeloninstitute.ca").createCheckoutSession({ productKey: product.key });
      const params = mocks.create.mock.lastCall![0];
      expect(params).toMatchObject({
        automatic_tax: { enabled: true },
        allow_promotion_codes: true,
        line_items: [{ quantity: 1, price_data: {
          currency: product.currency ?? "cad",
          unit_amount: product.currency === "usd" ? product.priceUSD : product.priceCAD,
          tax_behavior: "exclusive",
        } }],
      });
    }
  });

  it.each([
    { product: "class3-water", referrer: "https://echeloninstitute.ca/pricing?product=oit&province=ON", province: "ON" },
    { product: "wpi-class3-water", referrer: "https://echeloninstitute.ca/wpi-class3-water?province=AB", province: "AB" },
    { product: "wpi-class3-water", referrer: "https://outside.example.test/pricing?province=MB", province: "BC" },
    { product: "class3-water", referrer: "https://echeloninstitute.ca/pricing?province=BC", province: "ON" },
    { product: "wpi-class3-water", referrer: "invalid referrer", province: "BC" },
  ])("keeps $product and safe $province context without accepting a caller-selected origin", async ({ product, referrer, province }) => {
    await expect(caller(referrer).createCheckoutSession({ productKey: product })).resolves.toEqual({ url: "https://checkout.example.test/synthetic-session" });
    const canonical = ALL_PRODUCTS.find(item => item.key === product)!;
    expect(mocks.create).toHaveBeenCalledTimes(1);
    expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({
      cancel_url: `https://echeloninstitute.ca/pricing?product=${product}&province=${province}`,
      success_url: "https://echeloninstitute.ca/purchase-success?session_id={CHECKOUT_SESSION_ID}",
      line_items: [expect.objectContaining({ price_data: expect.objectContaining({ currency: "cad", unit_amount: canonical.priceCAD }) })],
      metadata: expect.objectContaining({ product_key: product, individual_access_policy: "individual-exam-pass-12-month-v1" }),
    }));
  });

  it("shows Stripe's page in French only for a French visitor, with the same price and currency", async () => {
    const referrer = "https://echeloninstitute.ca/pricing?product=class3-water&province=ON";
    const canonical = ALL_PRODUCTS.find(item => item.key === "class3-water")!;
    await caller(referrer).createCheckoutSession({ productKey: "class3-water", locale: "fr" });
    expect(mocks.create).toHaveBeenLastCalledWith(expect.objectContaining({
      locale: "fr-CA",
      line_items: [expect.objectContaining({ price_data: expect.objectContaining({ currency: "cad", unit_amount: canonical.priceCAD }) })],
      metadata: expect.objectContaining({ product_key: "class3-water", site_locale: "fr" }),
    }));
    mocks.create.mockClear();
    await caller(referrer).createCheckoutSession({ productKey: "class3-water" });
    const english = mocks.create.mock.calls[0][0];
    expect(english).not.toHaveProperty("locale");
    expect(english.metadata.site_locale).toBe("en");
  });

  it("fails closed for an unavailable requested product before creating any checkout", async () => {
    mocks.availability.mockResolvedValue([{ key: "oit", questionCount: 400 }]);
    await expect(caller().createCheckoutSession({ productKey: "wpi-class3-water" })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("blocks unsupported Nova Scotia products before creating a Stripe session", async () => {
    await expect(caller("https://echeloninstitute.ca/pricing?province=NS").createCheckoutSession({ productKey: "wpi-class4-water-dist", province: "NS" }))
      .rejects.toMatchObject({ code: "PRECONDITION_FAILED", message: expect.stringMatching(/Nova Scotia/) });
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("does not allow a caller to replace Nova Scotia page context with another province", async () => {
    await expect(caller("https://echeloninstitute.ca/pricing?province=NS").createCheckoutSession({ productKey: "wpi-class4-water-dist", province: "BC" }))
      .rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it.each([
    { user: "ns", query: "province=BC&country=US", key: "tx-water-a", province: "BC" },
    { user: "ns", query: "country=US", key: "wpi-class4-water-coll", province: "BC" },
    { user: null, query: "province=BC&province=ns&country=US", key: "tx-water-a", province: "BC" },
    { user: null, query: "province=BC&country=US", key: "tx-water-a", province: "NS" },
  ] as const)("blocks conflicting NS checkout context for $key ($query)", async ({ user, query, key, province }) => {
    const host = "echelonpass.com";
    await expect(caller(`https://${host}/us/courses?${query}`, user, host)
      .createCheckoutSession({ productKey: key, province })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it.each(["/us/courses?province=BC", "/pricing?country=US&province=BC"])("keeps signed-in NS scope for US links on the Canadian host: %s", async path => {
    await expect(caller(`https://echeloninstitute.ca${path}`, "ns")
      .createCheckoutSession({ productKey: "wpi-class4-water-dist", province: "BC" })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("allows published Nova Scotia streams and enforces a signed-in Nova Scotia preference", async () => {
    await expect(caller("https://echeloninstitute.ca/pricing?province=NS").createCheckoutSession({ productKey: "wpi-class3-water-dist", province: "NS" }))
      .resolves.toEqual({ url: "https://checkout.example.test/synthetic-session" });
    expect(mocks.create).toHaveBeenCalledOnce();
    mocks.create.mockClear();
    await expect(caller(undefined, "ns").createCheckoutSession({ productKey: "wpi-class4-water-coll" }))
      .rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("uses explicit checkout context before a stale signed-in province preference", async () => {
    await expect(caller(undefined, "ns").createCheckoutSession({ productKey: "wpi-class4-water-coll", province: "BC" }))
      .resolves.toEqual({ url: "https://checkout.example.test/synthetic-session" });
    expect(mocks.create).toHaveBeenCalledOnce();
  });
});

for (const host of ["echeloninstitute.ca", "www.echeloninstitute.ca", "echelonpass.com", "www.echelonpass.com"]) {
  it(`returns individual checkout to its exact host ${host}`, async () => {
    await caller(`https://${host}/wpi-class3-water`, null, host).createCheckoutSession({ productKey: "wpi-class3-water", currency: "cad" });
    const us = host.endsWith(".com");
    expect(mocks.create.mock.calls[0][0].line_items[0].price_data).toMatchObject({
      currency: us ? "usd" : "cad", unit_amount: us ? 17900 : 24900,
    });
    expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ success_url: `https://${host}/purchase-success?session_id={CHECKOUT_SESSION_ID}`, cancel_url: expect.stringMatching(new RegExp(`^https://${host.replaceAll(".", "\\.")}/pricing`)) }));
  });
}
it.each([
  ["echelonpass.com.evil.test", "https://echelonpass.com"],
  ["echelonpass.com", "https://evil.test"],
  ["echelonpass.com", "https://echeloninstitute.ca"],
  ["echelonpass.com:444", "https://echelonpass.com:444"],
  ["echelonpass.com", "null"],
])("rejects authority/origin %s %s before database and Stripe", async (host, origin) => {
  await expect(caller(undefined, null, host, origin).createCheckoutSession({ productKey: "oit" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  expect(mocks.getDb).not.toHaveBeenCalled(); expect(mocks.create).not.toHaveBeenCalled();
});
it("keeps new US employer checkout enquiry-only even with a Canadian province", async () => {
  await expect(caller(undefined, null, "echelonpass.com").createTeamCheckout({ orgName: "Synthetic utility", managerEmail: "manager@example.test", province: "ontario", seats: 5 })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
  expect(mocks.create).not.toHaveBeenCalled(); expect(mocks.getDb).not.toHaveBeenCalled();
});

it("blocks US Flex and Hiring acquisition before database or Stripe writes", async () => {
  const ctx = { user: null, studentEmail: null, req: { headers: { host: "echelonpass.com", origin: "https://echelonpass.com" } }, res: {} } as TrpcContext;
  await expect(teamFlexRouter.createCaller(ctx).createOrder({ managerEmail: "manager@example.test", organizationName: "Synthetic utility", province: "ontario", items: [{ courseKey: "oit", quantity: 1, termMonths: 6 }], overlapAcknowledged: false })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
  await expect(stripeRouter.createCaller(ctx).createHiringCheckout({ orgId: 1 })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
  expect(mocks.getDb).not.toHaveBeenCalled(); expect(mocks.create).not.toHaveBeenCalled();
});

it("rejects unknown employer authority with a US Origin before any writes", async () => {
  const ctx = { user: null, studentEmail: null, req: { headers: { host: "preview.example.test", origin: "https://echelonpass.com" } }, res: {} } as TrpcContext;
  await expect(stripeRouter.createCaller(ctx).createTeamCheckout({ orgName: "Synthetic utility", managerEmail: "manager@example.test", province: "ontario", seats: 5 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  await expect(teamFlexRouter.createCaller(ctx).createOrder({ managerEmail: "manager@example.test", organizationName: "Synthetic utility", province: "ontario", items: [{ courseKey: "oit", quantity: 1, termMonths: 6 }] })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  expect(mocks.getDb).not.toHaveBeenCalled(); expect(mocks.create).not.toHaveBeenCalled();
});

it("accepts configured development loopback authority before Flex business validation", async () => {
  const previous = ENV.appBaseUrl;
  ENV.appBaseUrl = "http://localhost:3000";
  mocks.getDb.mockResolvedValue(null);
  try {
    const ctx = { user: null, studentEmail: null, req: { headers: { host: "localhost:3000", origin: "http://localhost:3000" } }, res: {} } as TrpcContext;
    await expect(teamFlexRouter.createCaller(ctx).createOrder({ managerEmail: "manager@example.test", organizationName: "Synthetic utility", province: "ontario", items: [{ courseKey: "oit", quantity: 1, termMonths: 6 }] })).rejects.not.toMatchObject({ code: "BAD_REQUEST", message: "Unsupported request origin." });
    expect(mocks.getDb).toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  } finally { ENV.appBaseUrl = previous; }
});

// Amount and currency are explicit expectations, not copied from the catalogue.
it.each(["us-class1-water", "us-class1-water-dist", "us-texas-class-d-water"])("creates %s only at US$129 even when the legacy client sends CAD", async productKey => {
  await caller(undefined, null, "echelonpass.com").createCheckoutSession({ productKey, currency: "cad" });
  expect(mocks.create).toHaveBeenCalledOnce();
  expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({
    line_items: [expect.objectContaining({ price_data: expect.objectContaining({ currency: "usd", unit_amount: 12900 }) })],
    metadata: expect.objectContaining({ product_key: productKey, currency: "usd" }),
  }));
});

describe("Canadian Teams subscription checkout", () => {
  const order = { orgName: "Synthetic utility", managerEmail: "manager@example.test", province: "ontario", seats: 10 } as const;
  beforeEach(() => resetTeamPriceCache());

  it.each(["ontario", "western", "nova-scotia"] as const)("charges the reviewed annual All Streams total in %s", async province => {
    mocks.priceList.mockResolvedValue({ data: [canadianAnnualPrice()] });
    await caller().createTeamCheckout({ ...order, province, expectedTotalBeforeTaxCents: 593010 });
    expect(mocks.priceList).toHaveBeenCalledWith({
      lookup_keys: ["echelon_teams_annual_all-access_59900_20260921"], active: true, limit: 1, expand: ["data.tiers"],
    });
    expect(mocks.create.mock.calls[0][0]).toMatchObject({
      mode: "subscription", line_items: [{ price: "price_cad_599", quantity: 10 }],
      metadata: { term_months: "12", expected_total_cents: "593010" },
      automatic_tax: { enabled: true },
      subscription_data: { metadata: { term_months: "12", subscription_tier: "all-access", subscription_province: province } },
    });
    expect(mocks.priceCreate).not.toHaveBeenCalled();
  });

  it.each([undefined, 543510, 593011])("blocks missing or outdated annual quotes (%s) before contacting Stripe", async expectedTotalBeforeTaxCents => {
    await expect(caller().createTeamCheckout({ ...order, expectedTotalBeforeTaxCents }))
      .rejects.toMatchObject({ code: "CONFLICT" });
    expect(mocks.priceList).not.toHaveBeenCalled();
    expect(mocks.priceCreate).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("uses graduated six-month recurring billing and restores the selection on cancellation", async () => {
    mocks.priceList.mockResolvedValue({ data: [] });
    mocks.priceCreate.mockResolvedValue({ id: "price_six" });
    await caller().createTeamCheckout({ ...order, termMonths: 6 });
    expect(mocks.priceCreate.mock.calls[0][0]).toMatchObject({
      currency: "cad", tax_behavior: "exclusive", billing_scheme: "tiered", tiers_mode: "graduated",
      recurring: { interval: "month", interval_count: 6 }, lookup_key: expect.stringContaining("_6mo_"),
      metadata: { list_price_cents: "32900", stream_tier: "all-access" },
    });
    expect(mocks.create.mock.calls[0][0]).toMatchObject({
      mode: "subscription", line_items: [{ price: "price_six", quantity: 10 }],
      metadata: { term_months: "6", expected_total_cents: "325710" },
      automatic_tax: { enabled: true }, subscription_data: { metadata: { term_months: "6", subscription_tier: "all-access" } },
      cancel_url: "https://echeloninstitute.ca/teams?plan=six-month&seats=10&tier=all-access&region=ontario",
    });
  });

  it("preserves annual single-stream orders when the term is omitted", async () => {
    mocks.priceList.mockResolvedValue({ data: [] });
    mocks.priceCreate.mockResolvedValue({ id: "price_stream" });
    await caller().createTeamCheckout({ ...order, tier: "stream-water" });
    expect(mocks.priceCreate.mock.calls[0][0].recurring).toEqual({ interval: "year" });
    expect(mocks.create.mock.calls[0][0]).toMatchObject({
      mode: "subscription", line_items: [{ price: "price_stream", quantity: 10 }],
      metadata: { term_months: "12", expected_total_cents: "444510" },
    });
  });

  it("rejects invalid seats, stream, region or cadence before contacting Stripe", async () => {
    for (const changes of [{ seats: 4 }, { seats: 501 }, { tier: "stream-water" }, { province: "united-states" }] as const) {
      await expect(caller().createTeamCheckout({ ...order, termMonths: 6, ...changes })).rejects.toThrow();
    }
    // @ts-expect-error Simulate a client bypassing the allowed billing periods.
    await expect(caller().createTeamCheckout({ ...order, termMonths: 3 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(mocks.priceList).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });
});

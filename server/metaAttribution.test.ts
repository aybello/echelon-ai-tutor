import { afterEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";
import { trackEvent, persistAnalyticsEvent } from "./analytics";
import { paymentDimensions } from "./marketingDimensions";
import { metaAdForRequest, recordMetaPreviewSignup } from "./metaAttribution";
import { funnelAnalyticsRouter } from "./routers/funnelAnalyticsRouter";

vi.mock("./analytics", () => ({
  trackEvent: vi.fn().mockResolvedValue(undefined),
  persistAnalyticsEvent: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("./_core/env", () => ({ ENV: { isProduction: true, appBaseUrl: "https://echeloninstitute.ca" } }));

const allowed = { host: "echeloninstitute.ca", origin: "https://echeloninstitute.ca", "x-echelon-activity": "allowed" };
const visitorId = "synthetic_browser_123456789";
const metaAd = "vancouver-crew";
const extra = { channel: "meta", metaAd };
function api(headers: Record<string, string>) {
  return funnelAnalyticsRouter.createCaller({
    req: { headers }, res: {}, user: null, studentEmail: "synthetic@example.test",
  } as TrpcContext);
}
afterEach(() => { vi.clearAllMocks(); vi.unstubAllEnvs(); });

describe("campaign measurement", () => {
  it("allows a Canadian origin behind the approved production proxy without trusting other origins", () => {
    expect(metaAdForRequest({ headers: { ...allowed, host: "proxy.internal:3000" } }, metaAd)).toBe(metaAd);
    expect(metaAdForRequest({ headers: { ...allowed, host: "proxy.internal:3000", origin: undefined } }, metaAd)).toBeUndefined();
  });

  it.each([{}, { ...allowed, "x-echelon-activity": "denied" }, { ...allowed, dnt: "1" },
    { ...allowed, "sec-gpc": "1" }, { ...allowed, origin: "https://echelonpass.com" },
    { ...allowed, host: "echelonpass.com", origin: "https://echelonpass.com" },
    { ...allowed, origin: "https://untrusted.example.test" }])("fails closed for %j", async headers => {
    const req = { headers: headers as Record<string, string> };
    expect(metaAdForRequest(req, metaAd)).toBeUndefined();
    await api(req.headers).track({ event: "meta_landing", visitorId, metaAd });
    await api(req.headers).track({ event: "meta_practice_started", visitorId, metaAd });
    await recordMetaPreviewSignup(req, metaAd, "learner@example.test");
    expect(trackEvent).not.toHaveBeenCalled();
    expect(persistAnalyticsEvent).not.toHaveBeenCalled();
  });

  it("keeps browsing anonymous and ignores storage sentinels and arbitrary codes", async () => {
    const client = api(allowed);
    for (const event of ["meta_landing", "meta_practice_started"] as const) {
      await client.track({ event, visitorId, metaAd });
      await client.track({ event, visitorId, metaAd: "__proto__" });
      await client.track({ event, visitorId: "browser-storage-unavailable", metaAd });
      expect(trackEvent).toHaveBeenCalledWith(event, { anonymousId: visitorId, extra });
    }
    expect(trackEvent).toHaveBeenCalledTimes(2);
    await expect(client.track({ event: "meta_landing", visitorId: "private@example.test", metaAd })).rejects.toThrow();
  });

  it("uses a dedicated preview event and skips internal and synthetic signups", async () => {
    vi.stubEnv("INTERNAL_BUYER_EMAILS", "staff@example.test");
    for (const email of ["agent@echelon.test", "staff@example.test", "learner@example.test"]) {
      await recordMetaPreviewSignup({ headers: allowed }, metaAd, email);
    }
    expect(persistAnalyticsEvent).toHaveBeenCalledTimes(1);
    expect(persistAnalyticsEvent).toHaveBeenCalledWith({
      event: "meta_preview_signup", ts: expect.any(String), email: "learner@example.test", extra,
    });
    vi.mocked(persistAnalyticsEvent).mockRejectedValueOnce(new Error("offline"));
    await expect(recordMetaPreviewSignup({ headers: allowed }, metaAd, "other@example.test")).resolves.toBeUndefined();
  });

  it("revalidates the channel, storefront and code on the payment path", () => {
    const base = { analytics_market: "CA", analytics_channel: "meta", analytics_meta_ad: metaAd };
    expect(paymentDimensions(base)).toMatchObject(extra);
    for (const invalid of [{ analytics_market: "US" }, { analytics_channel: "google" }, { analytics_meta_ad: "__proto__" }]) {
      expect(paymentDimensions({ ...base, ...invalid })).not.toHaveProperty("metaAd");
    }
  });
});

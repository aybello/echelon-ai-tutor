import { beforeEach, describe, expect, it, vi } from "vitest";
import { organizations, teamFlexExtensions, teamFlexLicences } from "../../drizzle/schema";
import {
  checkExtensionEligibility,
  createRetakeExtensionCheckout,
  fulfilRetakeExtension,
  recoverRetakeExtensionCheckout,
} from "./flexExtensionService";

const mock = vi.hoisted(() => ({
  db: null as any, create: vi.fn(), retrieve: vi.fn(), available: vi.fn(),
}));
vi.mock("../db", () => ({ getDb: async () => mock.db }));
vi.mock("../stripe/stripe", () => ({
  stripe: { checkout: { sessions: { create: mock.create, retrieve: mock.retrieve } } },
}));
vi.mock("../stripe/products", () => ({ ALL_PRODUCTS: [] }));
vi.mock("../_core/env", () => ({ ENV: { appBaseUrl: "https://example.test" } }));
vi.mock("../commercialAvailability", () => ({ getCommercialAvailability: mock.available }));

const buyer = { userId: null, email: "operator@example.test" };
const checkout = { id: "cs_test_existing", url: "https://checkout.stripe.com/c/pay/cs_test_existing" };
const makePass = () => {
  const expiry = new Date(Date.now() + 7 * 86400000);
  return {
    id: 5, operatorUserId: null, invitedEmail: buyer.email, courseKey: "class1-water", status: "active",
    accessEndsAt: expiry, originalAccessEndsAt: expiry, reportingEndsAt: new Date(expiry.getTime() + 30 * 86400000),
    revokedAt: null as Date | null, suspendedAt: null, organizationId: 77, extensionApplied: false,
  };
};
let licence: ReturnType<typeof makePass>;
let extension: typeof teamFlexExtensions.$inferSelect;
let org: { province: string };
function providerSession() {
  const request = mock.create.mock.calls[0][0];
  return {
    ...checkout, mode: "payment", currency: "cad", customer_email: buyer.email,
    amount_subtotal: request.line_items[0].price_data.unit_amount, metadata: request.metadata,
    status: "open", payment_status: "unpaid", expires_at: request.expires_at,
  };
}

beforeEach(async () => {
  vi.resetAllMocks();
  licence = makePass();
  org = { province: "ontario" };
  const records = new Map<unknown, any[]>([[teamFlexLicences, [licence]], [teamFlexExtensions, []], [organizations, [org]]]);
  // Single synthetic pass and extension. No network, email, database or Stripe client.
  mock.db = {
    select: () => ({ from: (table: unknown) => ({ where: () => ({ limit: async () => records.get(table)!.map(row => ({ ...row })) }) }) }),
    insert: (table: unknown) => ({ values: async (data: any) => {
      records.get(table)!.push({ ...data, id: 1 });
      return [{ insertId: 1 }];
    } }),
    update: (table: unknown) => ({ set: (changes: unknown) => ({ where: async () => {
      Object.assign(records.get(table)![0], changes);
      return [{ affectedRows: 1 }];
    } }) }),
    transaction: async (run: (tx: any) => unknown) => run(mock.db),
    execute: async () => [],
  };
  mock.available.mockResolvedValue([{ key: licence.courseKey }]);
  mock.create.mockResolvedValue(checkout);
  await createRetakeExtensionCheckout(licence.id, buyer);
  extension = records.get(teamFlexExtensions)![0];
  mock.retrieve.mockResolvedValue(providerSession());
});

describe("Retake Extension checkout recovery", () => {
  it("selects the pass on both returns and resumes only the existing unpaid session", async () => {
    const request = mock.create.mock.calls[0][0];
    expect(request.cancel_url).toBe("https://example.test/course-pass/claim?extension_licence_id=5");
    expect(request.success_url).toContain("extension_licence_id=5&extension_session_id={CHECKOUT_SESSION_ID}");
    const pending = await checkExtensionEligibility(5, buyer);
    expect(pending).toMatchObject({ eligible: false, pendingCheckout: true });
    expect(JSON.stringify(pending)).not.toContain(checkout.id);
    await expect(recoverRetakeExtensionCheckout(5, buyer)).resolves.toEqual({ state: "open", url: checkout.url, licenceId: 5 });
    expect(mock.retrieve).toHaveBeenCalledWith(checkout.id);
    await expect(createRetakeExtensionCheckout(5, buyer)).rejects.toMatchObject({ code: "CONFLICT" });
    expect(mock.create).toHaveBeenCalledTimes(1);
    expect(licence.extensionApplied).toBe(false);
  });

  function setReportingTimeLeft(minutes: number) {
    licence.status = "expired";
    licence.reportingEndsAt = new Date(Date.now() + minutes * 60_000);
    licence.originalAccessEndsAt = licence.accessEndsAt = new Date(licence.reportingEndsAt.getTime() - 30 * 86_400_000);
  }

  it("caps a new checkout at the existing reporting cutoff and accepts an exact-boundary resume", async () => {
    mock.retrieve.mockResolvedValue({ ...providerSession(), status: "expired" });
    await recoverRetakeExtensionCheckout(5, buyer);
    setReportingTimeLeft(90);
    await expect(createRetakeExtensionCheckout(5, buyer)).resolves.toMatchObject({ licenceId: 5 });
    const expires_at = Math.floor(licence.reportingEndsAt.getTime() / 1000);
    expect(mock.create.mock.calls[1][0].expires_at).toBe(expires_at);
    mock.retrieve.mockResolvedValue({ ...providerSession(), expires_at });
    await expect(recoverRetakeExtensionCheckout(5, buyer)).resolves.toMatchObject({ state: "open", licenceId: 5 });
  });

  it("does not reserve or offer another checkout inside Stripe’s minimum window", async () => {
    mock.retrieve.mockResolvedValue({ ...providerSession(), status: "expired" });
    await recoverRetakeExtensionCheckout(5, buyer);
    setReportingTimeLeft(30);
    await expect(checkExtensionEligibility(5, buyer)).resolves.toMatchObject({ eligible: false });
    await expect(createRetakeExtensionCheckout(5, buyer)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(extension.status).toBe("checkout_expired");
    expect(mock.create).toHaveBeenCalledTimes(1);
  });

  it("does not resume a legacy open session whose payment could arrive too late for fulfilment", async () => {
    setReportingTimeLeft(60);
    const expires_at = Math.floor(licence.reportingEndsAt.getTime() / 1000) + 1;
    const session = { ...providerSession(), expires_at };
    mock.retrieve.mockResolvedValue(session);
    await expect(recoverRetakeExtensionCheckout(5, buyer)).rejects.toMatchObject({ code: "CONFLICT" });
    const payment = { id: session.id, paymentStatus: "paid", paymentIntentId: "pi_test", amountSubtotal: session.amount_subtotal, currency: "cad" };
    await expect(fulfilRetakeExtension(1, payment, new Date(expires_at * 1000))).resolves.toMatchObject({ success: false });
    expect(extension).toMatchObject({ status: "pending", stripeCheckoutSessionId: checkout.id });
    expect(licence.extensionApplied).toBe(false);
    expect(mock.create).toHaveBeenCalledTimes(1);
  });

  it.each(["unpaid", "paid"])("leaves complete %s sessions to payment fulfilment", async payment_status => {
    const session = { ...providerSession(), payment_status, status: "complete" };
    mock.retrieve.mockResolvedValue(session);
    await expect(recoverRetakeExtensionCheckout(5, buyer)).resolves.toEqual({ state: "processing" });
    expect(extension.status).toBe("pending");
    expect(licence.extensionApplied).toBe(false);
    await expect(createRetakeExtensionCheckout(5, buyer)).rejects.toMatchObject({ code: "CONFLICT" });
    expect(mock.create).toHaveBeenCalledTimes(1);
    // Only the existing fulfilment path applies the paid event.
    const event = { id: session.id, paymentStatus: "paid", paymentIntentId: "pi_test", amountSubtotal: session.amount_subtotal, currency: "cad" };
    await expect(fulfilRetakeExtension(1, event, new Date())).resolves.toEqual({ success: true });
    await expect(fulfilRetakeExtension(1, event, new Date())).resolves.toMatchObject({ alreadyApplied: true });
    expect(licence.extensionApplied).toBe(true);
    await expect(recoverRetakeExtensionCheckout(5, buyer)).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("releases only provider-confirmed unpaid expiry and waits for a new explicit purchase", async () => {
    mock.retrieve.mockResolvedValue({ ...providerSession(), status: "expired" });
    await expect(recoverRetakeExtensionCheckout(5, buyer)).resolves.toEqual({ state: "expired" });
    expect(extension).toMatchObject({ status: "checkout_expired", stripeCheckoutSessionId: null });
    expect(mock.create).toHaveBeenCalledTimes(1);
    expect(licence.extensionApplied).toBe(false);
    expect((await checkExtensionEligibility(5, buyer)).eligible).toBe(true);
    mock.create.mockResolvedValue({ ...checkout, id: "cs_test_next" });
    await createRetakeExtensionCheckout(5, buyer);
    expect(extension.stripeCheckoutSessionId).toBe("cs_test_next");
    expect(mock.create).toHaveBeenCalledTimes(2);
  });

  it.each([
    { customer_email: "different@example.test" }, { id: "cs_test_substitute" }, { mode: "subscription" },
    { currency: "usd" }, { amount_subtotal: 1 }, { metadata: { type: "team_flex_extension", licenceId: "6", teamFlexExtensionId: "1" } },
    { metadata: { type: "team_flex_extension", licenceId: "5", teamFlexExtensionId: "2" } },
    { expires_at: 1 }, { url: "https://checkout.stripe.com.invalid/path" },
  ])("blocks a mismatched or unverifiable provider response (%j)", async patch => {
    mock.retrieve.mockResolvedValue({ ...providerSession(), ...patch });
    await expect(recoverRetakeExtensionCheckout(5, buyer)).rejects.toMatchObject({ code: "CONFLICT" });
    expect(extension).toMatchObject({ status: "pending", stripeCheckoutSessionId: checkout.id });
    expect(mock.create).toHaveBeenCalledTimes(1);
    expect(licence.extensionApplied).toBe(false);
  });

  it("checks owner, original buyer, market and current access before fetching any checkout URL", async () => {
    await expect(recoverRetakeExtensionCheckout(5, { ...buyer, email: "other@example.test" })).rejects.toThrow();
    extension.purchaserUserId = 9;
    await expect(recoverRetakeExtensionCheckout(5, buyer)).rejects.toThrow();
    extension.purchaserUserId = null;
    org.province = "united-states";
    await expect(recoverRetakeExtensionCheckout(5, buyer)).rejects.toThrow();
    org.province = "ontario";
    licence.revokedAt = new Date();
    await expect(recoverRetakeExtensionCheckout(5, buyer)).rejects.toThrow();
    expect(mock.retrieve).not.toHaveBeenCalled();
  });

  it("does not release a replacement attempt if the first expires during a provider check", async () => {
    mock.retrieve.mockImplementationOnce(async () => {
      extension.stripeCheckoutSessionId = "cs_test_replacement";
      return { ...providerSession(), status: "expired" };
    });
    await expect(recoverRetakeExtensionCheckout(5, buyer)).rejects.toMatchObject({ code: "CONFLICT" });
    expect(extension).toMatchObject({ status: "pending", stripeCheckoutSessionId: "cs_test_replacement" });
  });

  it("leaves the existing attempt intact when provider verification fails or sales are suspended", async () => {
    mock.retrieve.mockRejectedValueOnce(new Error("Synthetic provider outage"));
    await expect(recoverRetakeExtensionCheckout(5, buyer)).rejects.toMatchObject({ code: "INTERNAL_SERVER_ERROR" });
    mock.available.mockResolvedValue([]);
    await expect(recoverRetakeExtensionCheckout(5, buyer)).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(extension).toMatchObject({ status: "pending", stripeCheckoutSessionId: checkout.id });
    expect(mock.create).toHaveBeenCalledTimes(1);
  });
});

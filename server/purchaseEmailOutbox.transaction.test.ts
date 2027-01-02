import { describe, expect, it, vi } from "vitest";
import { purchaseEmailOutbox, purchases } from "../drizzle/schema";
import { recordPurchaseWithConfirmation } from "./purchaseEmailOutbox";

describe("recordPurchaseWithConfirmation", () => {
  it("writes the Individual Pass and receipt-delivery intent in one transaction", async () => {
    const purchaseValues = vi.fn().mockResolvedValue(undefined);
    const outboxValues = vi.fn().mockResolvedValue(undefined);
    const transaction = vi.fn(async (callback: (tx: unknown) => Promise<void>) => {
      await callback({
        insert: vi.fn((table) => ({
          values: table === purchases ? purchaseValues : outboxValues,
        })),
      });
    });
    const db = { transaction } as never;

    await recordPurchaseWithConfirmation(db, {
      email: "learner@example.com",
      productKey: "oit",
      productName: "OIT Practice Pass",
      amountCAD: 4900,
      stripeSessionId: "cs_atomic_purchase",
      utmSource: "meta", utmMedium: "paid_social", utmCampaign: "ei.meta.v1:ottawa-class2",
      accessExpiresAt: new Date("2027-09-21T14:30:00.000Z"),
    });

    expect(transaction).toHaveBeenCalledTimes(1);
    expect(purchaseValues).toHaveBeenCalledWith(expect.objectContaining({
      stripeSessionId: "cs_atomic_purchase",
      utmSource: "meta", utmMedium: "paid_social", utmCampaign: "ei.meta.v1:ottawa-class2",
      accessExpiresAt: new Date("2027-09-21T14:30:00.000Z"),
    }));
    expect(purchaseValues).toHaveBeenCalledWith(expect.not.objectContaining({
      paymentCurrency: expect.anything(),
    }));
    expect(outboxValues).toHaveBeenCalledWith(expect.objectContaining({
      stripeSessionId: "cs_atomic_purchase",
      payload: expect.stringContaining('"paymentCurrency":"cad"'),
    }));
    expect(outboxValues.mock.calls[0][0].payload).not.toMatch(/ottawa-class2|utmCampaign|paid_social/);
    expect(purchaseEmailOutbox.stripeSessionId.name).toBe("stripeSessionId");
  });

  it("keeps historical USD only in the serialized receipt payload", async () => {
    const purchaseValues = vi.fn().mockResolvedValue(undefined);
    const outboxValues = vi.fn().mockResolvedValue(undefined);
    const db = {
      transaction: vi.fn(async (callback: (tx: unknown) => Promise<void>) => {
        await callback({
          insert: vi.fn((table) => ({
            values: table === purchases ? purchaseValues : outboxValues,
          })),
        });
      }),
    } as never;

    await recordPurchaseWithConfirmation(db, {
      email: "legacy@example.com",
      productKey: "class3-water-dist",
      productName: "Class 3 Water Distribution Practice Pass",
      amountCAD: 17_900,
      paymentCurrency: "usd",
      stripeSessionId: "cs_historical_usd",
    });

    expect(purchaseValues).toHaveBeenCalledWith(expect.not.objectContaining({
      paymentCurrency: expect.anything(),
    }));
    expect(outboxValues).toHaveBeenCalledWith(expect.objectContaining({
      payload: expect.stringContaining('"paymentCurrency":"usd"'),
    }));
  });
  it("queues native USD state receipts with their exact course links in the purchase transaction", async () => {
    const inserted: Array<{ table: unknown; value: any }> = [];
    const db = { transaction: async (work: any) => work({ insert: (table: unknown) => ({ values: async (value: any) => { inserted.push({ table, value }); } }) }) } as never;
    await recordPurchaseWithConfirmation(db, { email: "buyer@echelon.test", productKey: "tx-water-c-distribution", productName: "Texas Class C", amountCAD: 12900, paymentCurrency: "usd", stripeSessionId: "cs_us_atomic" });
    expect(inserted.map(row => row.table)).toEqual([purchases, purchaseEmailOutbox]);
    expect(inserted[0].value).not.toHaveProperty("paymentCurrency");
    expect(JSON.parse(inserted[1].value.payload)).toMatchObject({ paymentCurrency: "usd", amountCAD: 12900, quizPath: "/us/practice/tx-water-c-distribution", mockPath: "/us/mock/tx-water-c-distribution" });
  });

});

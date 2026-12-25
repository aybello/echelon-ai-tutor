import { describe, expect, it } from "vitest";
import { savePurchaseExamDate } from "./purchaseExamDate";

const NOW = new Date("2026-10-10T15:00:00Z");
const input = { sessionId: "cs_test_race", examDate: "2026-11-10", identity: { user: null, studentEmail: "learner@example.com" } };
function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>(done => { resolve = done; });
  return { promise, resolve };
}

/** Model only the DB boundary: both transactions share the purchase row lock.
 * The real writer and ownership helper execute unmocked. No external DB is used.
 */
function lockedDatabase() {
  const purchase = { id: 1, email: "learner@example.com", productKey: "oit", status: "active", refundedAt: null as Date | null, accessExpiresAt: null as Date | null };
  let tail = Promise.resolve();
  let saved = false;
  let lockReads = 0;
  let holdInsert: ReturnType<typeof deferred> | undefined;
  const inserting = deferred();
  async function lock() {
    const previous = tail;
    const released = deferred();
    tail = released.promise;
    await previous;
    return released.resolve;
  }
  const db = {
    transaction: async (work: (tx: unknown) => Promise<unknown>) => {
      let unlock: (() => void) | undefined;
      let staged = false;
      const tx = {
        select: () => ({ from: () => ({ where: () => ({ limit: () => ({
          for: async (kind: string) => {
            expect(kind).toBe("update");
            unlock = await lock();
            lockReads++;
            return [{ ...purchase }];
          },
        }) }) }) }),
        insert: () => ({ values: async () => {
          expect(unlock).toBeTypeOf("function");
          inserting.resolve();
          await holdInsert?.promise;
          staged = true;
        } }),
      };
      try {
        const result = await work(tx);
        if (staged) saved = true;
        return result;
      } finally { unlock?.(); }
    },
  };
  return { db: db as any, purchase, lock, inserting, hold: () => { holdInsert = deferred(); return holdInsert; }, saved: () => saved, lockReads: () => lockReads };
}

describe("purchase exam-date lifecycle serialization", () => {
  it.each(["refunded", "disputed"])("refuses insertion when a %s transaction wins the row lock", async status => {
    const fixture = lockedDatabase();
    const releaseReversal = await fixture.lock();
    const pending = savePurchaseExamDate(fixture.db, input, NOW);
    await Promise.resolve();
    expect(fixture.lockReads()).toBe(0);
    fixture.purchase.status = status;
    if (status === "refunded") fixture.purchase.refundedAt = NOW;
    releaseReversal();
    expect(await pending).toEqual({ status: "purchase_not_found" });
    expect(fixture.saved()).toBe(false);
    expect(fixture.lockReads()).toBe(1);
  });

  it("rechecks expiry after waiting for the purchase lock rather than using request-start time", async () => {
    const fixture = lockedDatabase();
    let clock = NOW;
    fixture.purchase.accessExpiresAt = new Date(NOW.getTime() + 1000);
    const releaseReversal = await fixture.lock();
    const pending = savePurchaseExamDate(fixture.db, input, () => clock);
    clock = new Date(NOW.getTime() + 1001);
    releaseReversal();
    expect(await pending).toEqual({ status: "purchase_not_found" });
    expect(fixture.saved()).toBe(false);
  });

  it("keeps a later reversal blocked until the first date commits", async () => {
    const fixture = lockedDatabase();
    const releaseInsert = fixture.hold();
    const pending = savePurchaseExamDate(fixture.db, input, NOW);
    await fixture.inserting.promise;
    let reversalCommitted = false;
    const reversal = (async () => {
      const release = await fixture.lock();
      expect(fixture.saved()).toBe(true);
      fixture.purchase.status = "refunded";
      fixture.purchase.refundedAt = NOW;
      reversalCommitted = true;
      release();
    })();
    await Promise.resolve();
    expect(reversalCommitted).toBe(false);
    expect(fixture.saved()).toBe(false);
    releaseInsert.resolve();
    expect(await pending).toMatchObject({ status: "saved", productKey: "oit" });
    await reversal;
    expect(reversalCommitted).toBe(true);
  });
});

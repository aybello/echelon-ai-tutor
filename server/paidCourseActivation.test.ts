import { beforeEach, describe, expect, it, vi } from "vitest";
import { ALL_PRODUCTS } from "../shared/products";
import { resolveCourseKey } from "../shared/courseRegistry";
import type { TrpcContext } from "./_core/context";
import { hashAnalyticsEmail } from "./analytics";
import { getDb } from "./db";
import { observePaidCourse, paidCourseStarts } from "./paidCourseActivation";

vi.mock("./db", () => ({ getDb: vi.fn() }));

const now = new Date("2026-12-22T13:00:00Z");
const hour = 3_600_000;
const at = (hoursAgo: number) => new Date(now.getTime() - hoursAgo * hour);
const order = (id: number, productKey = "class1-water") => ({
  id, productKey, email: "operator@example.test", amountCAD: 14900, createdAt: at(25),
  refundedAt: null, accessExpiresAt: at(-100), status: "active", stripePaymentIntentId: null, stripeSessionId: `cs_live_fixture_${id}`,
});
const event = (purchaseId: number, eventName: string, id = purchaseId) => ({
  id, productKey: "class1-water", occurredAt: at(1), eventName,
  emailHash: hashAnalyticsEmail(order(purchaseId).email), metadata: JSON.stringify({ purchaseId }),
});

describe("paid individual course evidence", () => {
  it("uses the same course identity across every individual product and its storage aliases", () => {
    for (const { key } of ALL_PRODUCTS) {
      const course = resolveCourseKey(key)!;
      expect(course?.courseKey).toBe(key);
      expect(course.productKey).toBe(key);
      // Quebec physical banks are deliberately private and have no public alias.
      if (course.examFamily === "qc-state") expect(resolveCourseKey(course.questionBankKey)).toBeUndefined();
      else expect(resolveCourseKey(course.questionBankKey)?.courseKey).toBe(key);
      for (const alias of course.aliases) expect(resolveCourseKey(alias)?.courseKey).toBe(key);
    }
  });

  it("requires the exact paid order, the verified mailbox, the purchased course and a post-payment answer", () => {
    const orders = [order(1), order(2, "class2-water"), order(3)];
    const events = [
      event(1, "paid_course_granted"), event(1, "ai_tutor_opened"), event(1, "quiz_started"),
      event(2, "paid_course_answered"), // same buyer, wrong course
      { ...event(3, "paid_course_answered"), emailHash: hashAnalyticsEmail("other@example.test") },
      { ...event(3, "paid_course_answered"), occurredAt: at(26) },
      { ...event(3, "paid_course_answered"), occurredAt: at(-1) },
      event(8, "paid_course_answered"),
    ];
    expect(paidCourseStarts(orders, events, now)).toMatchObject({
      paidOrders: 3, cohortSize: 1, converted: 0, unobserved: 2, denied: 0, overdue: 1,
    });
    const starts = paidCourseStarts(orders, [...events, event(3, "paid_course_answered"), event(3, "paid_course_answered")], now);
    expect(starts).toMatchObject({ paidOrders: 3, cohortSize: 2, converted: 1, rate: 50, unobserved: 1 });
    expect(JSON.stringify(starts)).not.toMatch(/@|cs_live|emailHash/);
  });

  it("separates current denials from unobserved, pending and 24-hour cases and handles recovery", () => {
    const orders = [order(1), order(2), { ...order(3), createdAt: at(23) }, { ...order(4), createdAt: at(24) }];
    const events = [event(1, "paid_course_denied"), event(3, "paid_course_granted"), event(4, "paid_course_granted")];
    expect(paidCourseStarts(orders, events, now)).toMatchObject({
      denied: 1, overdue: 1, unobserved: 1, waiting: 1, converted: 0,
      review: [{ purchaseId: 1, reason: "denied" }, { purchaseId: 4, reason: "overdue" }],
    });
    const recovered = event(1, "paid_course_answered", 5);
    expect(paidCourseStarts(orders, [recovered, ...events], now)).toMatchObject({ denied: 0, converted: 1 });
    expect(paidCourseStarts(orders, [recovered, event(1, "paid_course_denied", 6)], now)).toMatchObject({ denied: 1, converted: 1 });
  });

  it("does not mistake missing tracking for zero starts, or reversals and fixtures for paid orders", () => {
    const invalid = [
      { ...order(1), email: "fixture@echelon.test" }, { ...order(2), amountCAD: 0 },
      { ...order(3), refundedAt: at(1) }, { ...order(4), accessExpiresAt: now },
      { ...order(5), status: "disputed" }, { ...order(6), stripeSessionId: "cs_test_fixture" },
      order(7, "bundle-all"), { ...order(8), stripeSessionId: "manual_fixture" },
      { ...order(10), stripePaymentIntentId: "wrong" }, { ...order(11), stripeSessionId: "cs_live_" },
    ];
    expect(paidCourseStarts([...invalid, order(9)], [], now)).toMatchObject({
      paidOrders: 1, unobserved: 1, cohortSize: 0, rate: null, converted: 0, review: [],
    });
  });
});

describe("server-only order transitions", () => {
  const context = (headers: Record<string, string> = { "x-echelon-activity": "allowed" }) =>
    ({ req: { headers }, user: null, studentEmail: "verified@example.test" }) as TrpcContext;
  const values = vi.fn(), limit = vi.fn();
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getDb).mockResolvedValue({
      select: () => ({ from: () => ({ where: () => ({ orderBy: () => ({ limit }) }) }) }),
      insert: () => ({ values }),
    } as never);
  });
  it("respects refused or missing consent, excludes guests and admin previews", async () => {
    for (const ctx of [
      context({}), context({ "x-echelon-activity": "denied", cookie: "echelon_activity_preference=allowed" }),
      context({ "x-echelon-activity": "allowed", dnt: "1" }), context({ "x-echelon-activity": "allowed", "sec-gpc": "1" }),
      { ...context(), studentEmail: null }, { ...context(), user: { role: "admin" } as never },
    ]) await observePaidCourse(ctx, "class1-water", "paid_course_answered");
    expect(getDb).not.toHaveBeenCalled();
  });
  it("retries a failed background write and preserves access transitions in order", async () => {
    const paid = { ...order(23, "class1-ww"), email: "verified@example.test", createdAt: new Date(0), accessExpiresAt: null };
    limit.mockResolvedValue([paid]);
    values.mockRejectedValueOnce(new Error("synthetic observation outage"));
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      await observePaidCourse(context(), paid.productKey, "paid_course_granted");
      await Promise.all([
        observePaidCourse(context(), paid.productKey, "paid_course_granted"),
        observePaidCourse(context(), paid.productKey, "paid_course_denied"),
        observePaidCourse(context(), paid.productKey, "paid_course_answered"),
      ]);
      expect(values.mock.calls.map(([event]) => event.eventName)).toEqual([
        "paid_course_granted", "paid_course_granted", "paid_course_denied", "paid_course_answered",
      ]);
      expect(warning).toHaveBeenCalledOnce();
      expect(JSON.stringify(warning.mock.calls)).not.toMatch(/@|outage/);
    } finally { warning.mockRestore(); }
  });
  it("stores only transitions on paid orders and never emits a raw address or a score", async () => {
    const paid = { ...order(17), email: "verified@example.test", createdAt: new Date(0), accessExpiresAt: null };
    limit.mockResolvedValueOnce([]).mockResolvedValueOnce([{ ...paid, email: "wrong@example.test" }])
      .mockResolvedValueOnce([paid]);
    await observePaidCourse(context(), "class1-water", "paid_course_denied");
    await observePaidCourse(context(), "class1-water", "paid_course_granted");
    await observePaidCourse(context(), "class1-water", "paid_course_answered");
    await Promise.all(Array.from({ length: 20 }, () => observePaidCourse(context(), "class1-water", "paid_course_answered")));
    expect(limit).toHaveBeenCalledTimes(3);
    expect(values).toHaveBeenCalledOnce();
    expect(values).toHaveBeenCalledWith({
      eventName: "paid_course_answered", productKey: "class1-water", metadata: '{"purchaseId":17}',
      emailHash: hashAnalyticsEmail("verified@example.test"), occurredAt: expect.any(Date),
    });
  });
});

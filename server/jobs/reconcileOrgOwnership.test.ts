import { beforeEach, describe, expect, it, vi } from "vitest";
import { getTableName } from "drizzle-orm";

const state = vi.hoisted(() => ({ list: vi.fn(), customer: vi.fn(), insert: vi.fn(), durableOrg: false }));
vi.mock("stripe", () => ({ default: class {
  subscriptions = { list: state.list };
  customers = { retrieve: state.customer };
} }));
vi.mock("../db", () => ({ getDb: async () => ({
  select: () => ({ from: (table: any) => ({ where: () => ({ limit: async () =>
    getTableName(table) === "organizations" && state.durableOrg ? [{ id: 42 }] : [],
  }) }) }),
  insert: () => ({ values: state.insert }),
}) }));
import { runSubscriptionReconciliation } from "./reconcile";

beforeEach(() => {
  vi.clearAllMocks(); state.durableOrg = false;
  state.customer.mockResolvedValue({ email: "synthetic@example.test" });
});
describe("automatic subscription reconciliation preserves organization ownership", () => {
  it.each([
    { metadata: { type: "org" }, durable: false },
    { metadata: { term_months: "6" }, durable: false },
    { metadata: {}, durable: true },
  ])("never writes an individual row for $metadata with durable=$durable", async ({ metadata, durable }) => {
    state.durableOrg = durable;
    state.list.mockResolvedValue({ data: [{ id: "sub_team_owned", metadata, customer: "cus_synthetic", status: "active" }], has_more: false });
    expect(await runSubscriptionReconciliation()).toMatchObject({ recovered: 0, skipped: 1, errors: [] });
    expect(state.customer).not.toHaveBeenCalled();
    expect(state.insert).not.toHaveBeenCalled();
  });
});

import { beforeEach, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";
import { appRouter } from "./routers";

const fake = vi.hoisted(() => ({
  lookup: vi.fn(), insert: vi.fn(), persist: vi.fn(), notify: vi.fn(), mail: vi.fn(),
}));
vi.mock("./db", async importOriginal => ({
  ...await importOriginal<typeof import("./db")>(),
  getDb: async () => ({
    select: () => ({ from: () => ({ where: () => ({ limit: fake.lookup }) }) }),
    insert: () => ({ values: fake.insert }),
  }),
}));
vi.mock("./analytics", async importOriginal => ({
  ...await importOriginal<typeof import("./analytics")>(),
  trackEvent: vi.fn().mockResolvedValue(undefined),
  persistAnalyticsEvent: fake.persist,
}));
vi.mock("./_core/notification", () => ({ notifyOwner: fake.notify }));
vi.mock("./previewStudyPlanEmail", () => ({ sendPreviewStudyPlanEmail: fake.mail }));

const input = {
  email: "learner@example.test", productKey: "oit", stage: "in_preview" as const, metaAd: "ottawa-class2",
  score: 80, correct: 4, total: 5, weakTopics: ["Math"],
};
function api(preference = "allowed", host = "echeloninstitute.ca", admin = false) {
  return appRouter.createCaller({
    req: { headers: { host, "x-echelon-activity": preference } },
    res: {}, user: admin ? { role: "admin", id: 7 } : null, studentEmail: null,
  } as unknown as TrpcContext).trial;
}

beforeEach(() => {
  vi.clearAllMocks();
  fake.lookup.mockResolvedValue([]);
  for (const effect of [fake.insert, fake.persist, fake.notify, fake.mail]) effect.mockResolvedValue(undefined);
});

it.each([
  ["echeloninstitute.ca", "ottawa-class2", "oit"],
  ["echelonpass.com", "us-tx-operators", "tx-water-c"],
])("delivers an admin's test plan on %s without claiming a new campaign signup", async (host, metaAd, productKey) => {
  await api("allowed", host, true).studyPlan({ ...input, metaAd, productKey });
  expect(fake.mail).toHaveBeenCalledOnce();
  expect(fake.persist).not.toHaveBeenCalled();
});

it("records a new preview email only after it is saved and never counts the same lead again", async () => {
  fake.lookup.mockResolvedValueOnce([]).mockResolvedValueOnce([{ email: input.email }]);
  const client = api();
  await client.studyPlan(input);
  await client.studyPlan({ ...input, stage: "preview_complete" });
  expect(fake.insert).toHaveBeenCalledTimes(1);
  expect(fake.persist).toHaveBeenCalledTimes(1);
  expect(fake.persist.mock.invocationCallOrder[0]).toBeGreaterThan(fake.insert.mock.invocationCallOrder[0]);
  expect(fake.persist).toHaveBeenCalledWith({
    event: "meta_preview_signup", email: input.email, ts: expect.any(String),
    extra: { channel: "meta", market: "CA", metaAd: input.metaAd },
  });
  expect(fake.mail).toHaveBeenCalledTimes(2);
  expect(fake.notify).toHaveBeenCalledTimes(1);
});

it("does not count a failed submission or block a plan when measurement is declined", async () => {
  fake.insert.mockRejectedValueOnce(new Error("write failed"));
  await expect(api().studyPlan(input)).rejects.toThrow();
  await expect(api("denied").studyPlan(input)).resolves.toEqual({ success: true });
  expect(fake.persist).not.toHaveBeenCalled();
  expect(fake.mail).toHaveBeenCalledTimes(1);
});

it("separates a US preview signup from Canadian and declined activity", async () => {
  const plan = { ...input, metaAd: "us-tx-operators", productKey: "tx-water-c" };
  await api("allowed", "echelonpass.com").studyPlan(plan);
  await api("denied", "echelonpass.com").studyPlan(plan);
  await api("allowed", "echelonpass.com").studyPlan({ ...plan, metaAd: "ottawa-class2" });
  expect(fake.persist).toHaveBeenCalledTimes(1);
  expect(fake.persist).toHaveBeenCalledWith({
    event: "meta_preview_signup", email: plan.email, ts: expect.any(String),
    extra: { channel: "meta", market: "US", metaAd: plan.metaAd },
  });
  expect(fake.mail).toHaveBeenCalledTimes(3);
});

import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { learningActivitySessions, organizationMembers, purchases } from "../../drizzle/schema";
import { US_TEAM_LIBRARY } from "../../shared/usTeamLibrary";
import type { TrpcContext } from "../_core/context";
import { getDb } from "../db";
import { trainingRouter } from "../routers/trainingRouter";
import { PERSONAL_ATTRIBUTION, resolveAttemptAttribution, validateIssuedAttribution } from "./attemptAttribution";

const { inventory } = vi.hoisted(() => ({ inventory: vi.fn() }));
vi.mock("../commercialAvailability", () => ({ currentUsTeamKeys: inventory }));
vi.mock("../db", () => ({ getDb: vi.fn() }));
vi.mock("../analytics", () => ({ trackEvent: vi.fn() }));
vi.mock("../routers/orgRouter", () => ({ resolveOrgManager: vi.fn() }));
// An independent entitlement can allow study even when no organization
// should see the session. Exercise the actual training start and writer.
vi.mock("../_core/accessService", async original => ({
  ...await original<typeof import("../_core/accessService")>(), assertAccess: vi.fn(),
}));

const email = "operator@example.test";
const identity = { userId: null, studentEmail: email };
const key = "ny-water-treatment";
const now = new Date();
const issued = { orgId: 5, organizationMemberId: 12, flexLicenceId: null };
const fixture = () => ({
  member: {
    id: 12, role: "operator", status: "assigned", revokedAt: null as Date | null, email,
    courseKey: key, courseKeys: JSON.stringify([key]),
  },
  organization: {
    id: 5, province: "united-states", billingType: "stripe-us-12m", tier: "stream-water",
    termStart: new Date(now.getTime() - 86400000), termEnd: new Date(now.getTime() + 86400000),
    stripeCustomerId: "customer", stripeSubscriptionId: "plan", status: "active", seatsTotal: 2,
  },
});
let seats: ReturnType<typeof fixture>[];
let personal: boolean;
let stored: Record<string, unknown>;

beforeEach(() => {
  seats = [fixture()];
  personal = false;
  inventory.mockReset().mockImplementation(async (tier: keyof typeof US_TEAM_LIBRARY) => US_TEAM_LIBRARY[tier]);
  vi.mocked(getDb).mockResolvedValue({
    select: () => ({ from: (table: unknown) => ({
      where: () => {
        if (table === learningActivitySessions) return { limit: async () => [{ ...stored, status: "active" }] };
        if (table === purchases && personal) return [{ productKey: key, status: "active" }];
        return [];
      },
      innerJoin: () => ({ where: () => {
        expect(table).toBe(organizationMembers);
        return Object.assign([...seats], { limit: async () => seats.map(({ member, organization }) => ({
          ...member, memberId: member.id, orgId: organization.id, province: organization.province,
          billingType: organization.billingType,
        })) });
      } }),
    }) }),
    insert: (table: unknown) => ({ values: (row: Record<string, unknown>) => {
      expect(table).toBe(learningActivitySessions);
      stored = row;
      return { onDuplicateKeyUpdate: async () => [{ affectedRows: 1 }] };
    } }),
  } as unknown as NonNullable<Awaited<ReturnType<typeof getDb>>>);
});

async function checkOwnership(owner: typeof PERSONAL_ATTRIBUTION, courseKey = key) {
  expect(await resolveAttemptAttribution(identity, courseKey, now)).toEqual(owner);
  expect(await validateIssuedAttribution(identity, courseKey, issued)).toEqual(owner);
  const api = trainingRouter.createCaller({ user: null, studentEmail: email } as TrpcContext);
  await api.start({ sessionKey: randomUUID(), activityType: "quiz", courseKey });
  expect(stored).toMatchObject({
    orgId: owner.orgId, organizationMemberId: owner.organizationMemberId, teamFlexLicenceId: null,
  });
}

describe("US employer study attribution", () => {
  it("records a released, active US assignment even for a US-only course", async () => {
    await checkOwnership(issued);
  });
  it("keeps a separately owned course and overlapping employers private", async () => {
    personal = true;
    await checkOwnership(PERSONAL_ATTRIBUTION);
    personal = false;
    const second = fixture();
    second.organization.id = 7;
    second.member.id = 22;
    seats.push(second);
    await checkOwnership(PERSONAL_ATTRIBUTION);
  });
  it.each([
    ["unpaid", { status: "past_due" }],
    ["expired", { termEnd: now }],
    ["not started", { termStart: new Date(now.getTime() + 86400000) }],
    ["wrong stream", { tier: "stream-wastewater" }],
    ["missing proof", { billingType: "stripe" }],
  ] as const)("keeps %s team records private", async (_, change) => {
    Object.assign(seats[0].organization, change);
    await checkOwnership(PERSONAL_ATTRIBUTION);
  });
  it("stops sharing when access is revoked or inventory withdrawn", async () => {
    seats[0].member.revokedAt = now;
    await checkOwnership(PERSONAL_ATTRIBUTION);
    seats[0].member.revokedAt = null;
    inventory.mockResolvedValue([]);
    await checkOwnership(PERSONAL_ATTRIBUTION);
  });
  it("preserves Canadian shared WPI assignments during the existing grace period", async () => {
    const courseKey = "wpi-class2-water";
    Object.assign(seats[0].organization, { province: "western", billingType: "stripe", status: "past_due" });
    Object.assign(seats[0].member, { courseKey, courseKeys: JSON.stringify([courseKey]) });
    await checkOwnership(issued, courseKey);
    expect(inventory).not.toHaveBeenCalled();
  });
});

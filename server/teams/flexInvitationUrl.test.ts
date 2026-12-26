import { afterEach, describe, expect, it, vi } from "vitest";
import { organizations } from "../../drizzle/schema";
import { SITE_ORIGINS } from "../../shared/sitePolicy";
import { ENV } from "../_core/env";
import { bulkInviteFlexOperators } from "./flexBulkOnboardingService";
import { inviteOperatorToLicence, resendFlexInvitation } from "./flexLicenceService";

const { getDb, sendCoursePassInvitationEmail } = vi.hoisted(() => ({
  getDb: vi.fn(), sendCoursePassInvitationEmail: vi.fn(),
}));
vi.mock("../db", () => ({ getDb }));
vi.mock("../email", () => ({ sendCoursePassInvitationEmail }));
vi.mock("../analytics", () => ({ trackEvent: vi.fn() }));
afterEach(() => { vi.clearAllMocks(); });

describe("Course Pass invitation destinations", () => {
  it.each([
    ["united-states", "us-texas-class-d-water", SITE_ORIGINS.US],
    ["united-states", "wpi-class2-water", SITE_ORIGINS.US],
    ["western", "wpi-class2-water", ENV.appBaseUrl],
    ["ontario", "class1-water", ENV.appBaseUrl],
  ])("uses the paid %s organization region for %s, including bulk invitations and resends", async (province, courseKey, origin) => {
    const email = "operator@example.test";
    const licence = {
      id: 73, organizationId: 7, courseKey, status: "unused", termMonths: 6,
      activationDeadline: new Date("2099-08-16"), invitedEmail: null as string | null, invitationToken: null as string | null,
    };
    const db = {
      select: (fields?: object) => ({
        from: (table: unknown) => ({ where: () => ({
          orderBy: async () => [licence],
          limit: async () => {
            if (table !== organizations) return [licence];
            expect(fields).toMatchObject({ province: organizations.province });
            return [{ name: "Utility", province }];
          },
        }) }),
      }),
      update: () => ({ set: () => ({ where: async () => [{ affectedRows: 1 }] }) }),
      execute: vi.fn(),
      transaction: (callback: (tx: unknown) => unknown) => callback(db),
    };
    getDb.mockResolvedValue(db);
    await bulkInviteFlexOperators(7, [{ clientRowId: "1", operatorEmail: email, courseKey }]);
    await inviteOperatorToLicence(73, email, 7);
    Object.assign(licence, { status: "invited", invitedEmail: email, invitationToken: "old-hash" });
    await resendFlexInvitation(73, 7);
    expect(sendCoursePassInvitationEmail).toHaveBeenCalledTimes(3);
    const urls = sendCoursePassInvitationEmail.mock.calls.map(([mail]) => {
      expect(mail).toMatchObject({ email, orgName: "Utility", termMonths: 6 });
      const link = new URL(mail.claimUrl);
      expect(link.origin + link.pathname).toBe(origin + "/course-pass/claim");
      expect(link.search).toMatch(/^\?token=[a-f0-9]{64}$/);
      return link.href;
    });
    expect(new Set(urls).size).toBe(3);
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import { createInMemoryDb, type InMemoryDb } from "./inMemoryDb";
import type { TrpcContext } from "../_core/context";
import { certificatesRouter } from "../routers/certificatesRouter";
import { listCertificatesForOperator } from "./certificateService";
import { runCertificateExpiryAlerts } from "../jobs/certificateExpiryAlerts";
import {
  certificateTypeLabel, courseKeyForCertificateType, guessCertificateCsvMapping,
  parseUsLicense, usLicenseType, validateCertificateCsv,
} from "../../shared/certificates";
import { US_STATE_NAMES } from "../../shared/usStateNames";

let fake: InMemoryDb;
const send = vi.hoisted(() => vi.fn());
vi.mock("../db", () => ({ getDb: async () => fake.db }));
vi.mock("../email", () => ({ sendCertificateExpiryEmail: send }));
vi.mock("../teams/resolveManagerOrganization", () => ({
  resolveManagedOrganization: async (_ctx: unknown, { orgId }: { orgId?: number }) =>
    fake.rows.organizations.find(row => row.id === orgId),
}));
const day = (n: number) => new Date(Date.now() + n * 86_400_000);
const caller = certificatesRouter.createCaller({ user: null, studentEmail: "owner@example.test" } as TrpcContext);
const entry = {
  orgId: 1, operatorName: "Example Operator", certificateType: "us:TX:Water Operator Class D",
  certificateNumber: "TX-1001", expiresAt: day(30),
};
const mapping = { operatorName: 0, state: 1, certificateType: 2, certificateNumber: 3, expiresAt: 4 };
const csvText = [
  "Operator,Issuing state,License title,License number,Expiry date",
  "Example Operator,Texas,Water Operator Class D,TX-1001,2030-03-07",
  "Example Operator,ON,Class I,TX-1002,2030-03-07",
].join("\n");

beforeEach(() => {
  send.mockReset();
  fake = createInMemoryDb({
    organizations: [
      { id: 1, name: "Example Utility", managerEmail: "owner@example.test",
        province: "united-states", billingType: "stripe-us-12m", tier: "all-access", status: "active",
        seatsTotal: 2, stripeCustomerId: "test-customer", stripeSubscriptionId: "test-subscription",
        termStart: day(-30), termEnd: day(335) },
      { id: 2, name: "Canadian utility", province: "ontario", managerEmail: "owner@example.test" },
    ],
    organizationMembers: [
      { id: 4, orgId: 1, email: "operator@example.test", name: entry.operatorName, role: "operator", status: "assigned" },
      { id: 5, orgId: 2, email: "other@example.test", name: entry.operatorName, role: "operator", status: "assigned" },
      { id: 6, orgId: 1, email: "revoked@example.test", role: "delegated_manager", status: "assigned", revokedAt: day(-1) },
    ],
  });
});

describe("US team license register", () => {
  it("preserves the printed title in all 50 states without inferring an exam or Ontario renewal course", () => {
    for (const { code, name } of US_STATE_NAMES) {
      const type = usLicenseType(name, "Treatment Operator (Class III)")!;
      expect(parseUsLicense(type)).toEqual({ state: code, title: "Treatment Operator (Class III)" });
      expect(certificateTypeLabel(type)).toBe(code + " · Treatment Operator (Class III)");
      expect(courseKeyForCertificateType(type)).toBeNull();
    }
    for (const title of ["", " ", "X".repeat(59), "Level\nI", "+1", "A<script>", "A\u202eI"]) {
      expect(usLicenseType("TX", title)).toBeNull();
    }
    expect(usLicenseType("tx", "X".repeat(58))).toHaveLength(64);
    expect(parseUsLicense("us:ON:Class I")).toBeNull();
  });

  it("takes the country from the managed organization and enforces paid term and revision boundaries", async () => {
    await expect(caller.create({ ...entry, certificateType: "oit" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller.create({ ...entry, orgId: 2 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller.create({ ...entry, orgId: 99 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    const record = await caller.create(entry);
    expect(record.coursePath).toBeNull();
    fake.rows.certificates[0].version = 1;
    await expect(caller.update({ orgId: 1, id: record.id, certificateType: "oit", expectedVersion: 1 }))
      .rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller.update({ orgId: 2, id: record.id, certificateType: "oit", expectedVersion: 1 }))
      .rejects.toMatchObject({ code: "NOT_FOUND" });
    const renewed = await caller.renew({ orgId: 1, id: record.id, expectedVersion: 1, expiresAt: day(400) });
    expect(renewed).toMatchObject({ coursePath: null, certificateLabel: "TX · Water Operator Class D", version: 2 });
    await expect(caller.update({ orgId: 1, id: record.id, certificateType: "us:NY:Grade 1", expectedVersion: 1 }))
      .rejects.toMatchObject({ code: "CONFLICT" });
    fake.rows.organizations[0].termEnd = day(-1);
    await expect(caller.list({ orgId: 1 })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("uses the same CSV preview and import rules and requires explicit roster linking", async () => {
    expect(guessCertificateCsvMapping(csvText.split("\n")[0].split(","))).toMatchObject(mapping);
    expect(() => validateCertificateCsv(csvText, { ...mapping, state: undefined }, "US")).toThrow(/state/);
    expect(() => validateCertificateCsv(csvText, { ...mapping, state: 0 }, "US")).toThrow(/different column/);
    expect(validateCertificateCsv(csvText, mapping, "US").validRows[0].certificateType).toBe(entry.certificateType);
    expect(validateCertificateCsv(csvText, mapping, "CA").validRows).toEqual([]);
    const result = await caller.importCsv({ orgId: 1, csvText, mapping });
    expect(result).toMatchObject({ imported: 1, failures: [{ rowNumber: 3 }] });
    expect((await caller.importCsv({ orgId: 1, csvText, mapping })).imported).toBe(0);
    expect(await listCertificatesForOperator(0, "operator@example.test")).toEqual([]);
    const record = fake.rows.certificates[0];
    record.version = 1;
    const update = { orgId: 1, id: record.id!, expectedVersion: 1 };
    await expect(caller.update({ ...update, operatorEmail: "other@example.test" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await caller.update({ ...update, operatorEmail: "operator@example.test" });
    expect(await listCertificatesForOperator(0, "operator@example.test")).toHaveLength(1);
    expect(await listCertificatesForOperator(0, "other@example.test")).toEqual([]);
    fake.rows.organizationMembers[0].status = "revoked";
    expect(await listCertificatesForOperator(0, "operator@example.test")).toEqual([]);
  });

  it("requires a manager to reconfirm linked holder corrections and preserves the original account", async () => {
    const record = await caller.create({ ...entry, operatorEmail: "operator@example.test" });
    fake.rows.certificates[0].version = 1;
    const update = { orgId: 1, id: record.id, expectedVersion: 1, operatorName: "Corrected spelling" };
    await expect(caller.update(update)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller.update({ ...update, operatorName: entry.operatorName, certificateNumber: "TX-999" }))
      .rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller.update({ ...update, confirmSameHolder: true, operatorEmail: "other@example.test" }))
      .rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(await caller.update({ ...update, confirmSameHolder: true }))
      .toMatchObject({ operatorName: update.operatorName, operatorMemberId: record.operatorMemberId });
  });

  it("recovers a failed US reminder on the next daily run with the correct countdown and original recipient", async () => {
    const record = await caller.create({ ...entry, operatorEmail: "operator@example.test", expiresAt: day(29) });
    fake.rows.certificateAlerts.push({ id: 8, status: "failed", certificateId: record.id,
      thresholdDays: 30, expiresAt: record.expiresAt, recipientEmail: "owner@example.test" });
    expect((await runCertificateExpiryAlerts()).sent).toBe(1);
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ email: "owner@example.test", thresholdDays: 29 }));
    expect(fake.rows.certificateAlerts).toHaveLength(1);
    expect(fake.rows.certificateAlerts[0]).toMatchObject({ thresholdDays: 30, status: "sent" });
    expect((await runCertificateExpiryAlerts()).sent).toBe(0);
  });

  it("keeps reminder routes in the US and excludes expired terms, revoked operators and stale countdowns", async () => {
    const record = await caller.create({ ...entry, operatorEmail: "operator@example.test" });
    fake.rows.certificateAlerts.push({ id: 8, status: "failed", certificateId: record.id,
      thresholdDays: 60, expiresAt: record.expiresAt, recipientEmail: "owner@example.test" });
    expect((await runCertificateExpiryAlerts()).sent).toBe(2);
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ email: "owner@example.test", courseUrl: undefined,
      dashboardUrl: "https://echelonpass.com/team#certificates", thresholdDays: 30 }));
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ email: "operator@example.test", courseUrl: undefined,
      dashboardUrl: "https://echelonpass.com/account", thresholdDays: 30 }));
    expect((await runCertificateExpiryAlerts()).sent).toBe(0);
    fake.rows.organizationMembers[0].revokedAt = day(-1);
    fake.rows.certificates[0].expiresAt = day(7);
    expect((await runCertificateExpiryAlerts()).sent).toBe(1);
    fake.rows.organizations[0].termEnd = day(-1);
    fake.rows.certificates[0].expiresAt = day(0);
    expect((await runCertificateExpiryAlerts()).sent).toBe(0);
  });
});

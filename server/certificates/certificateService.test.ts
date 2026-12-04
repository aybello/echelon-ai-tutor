import { describe, expect, it, vi } from "vitest";
import { and, eq } from "drizzle-orm";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { createInMemoryDb, type InMemoryDb } from "./inMemoryDb";
import { certificateAlerts, certificates } from "../../drizzle/schema";

const NOW = new Date(Date.UTC(2026, 10, 24));
const daysFromNow = (days: number): Date =>
  new Date(NOW.getTime() + days * 24 * 60 * 60 * 1000);

let currentDb: InMemoryDb;

describe("in-memory predicate semantics", () => {
  it("rejects contradictory same-column equality filters joined by AND", async () => {
    const db = createInMemoryDb({
      certificateAlerts: [{ id: 1, certificateId: 10, status: "failed" }],
    });

    const rows = await (db.db as any)
      .select()
      .from(certificateAlerts)
      .where(and(eq(certificateAlerts.id, 1), eq(certificateAlerts.id, 2)));

    expect(rows).toEqual([]);
  });
});

vi.mock("../db", () => ({
  getDb: async () => currentDb.db,
}));

// Imported after the mock so the service picks up the mocked getDb.
import {
  createCertificate,
  claimAlertSend,
  deleteCertificate,
  getCertificateSummaryForOrg,
  importCertificates,
  listCertificatesForOperator,
  listCertificatesForOrg,
  markAlertUncertain,
  renewCertificate,
  resolveOperatorEmail,
  updateCertificate,
} from "./certificateService";

function seedDb(overrides: Partial<InMemoryDb["rows"]> = {}): InMemoryDb {
  currentDb = createInMemoryDb({
    users: [
      { id: 1, email: "ava@example.com", name: "Ava Chen" },
      { id: 2, email: "ben@example.com", name: "Ben Ortiz" },
    ],
    organizations: [
      { id: 1, name: "City of Quinte West", managerEmail: "amy@example.com" },
      { id: 2, name: "City of Kingston", managerEmail: "phil@example.com" },
    ],
    organizationMembers: [
      {
        id: 1,
        orgId: 1,
        email: "ava@example.com",
        name: "Ava Chen",
        role: "operator",
        status: "assigned",
      },
      {
        id: 2,
        orgId: 1,
        email: "ben@example.com",
        name: "Ben Ortiz",
        role: "operator",
        status: "assigned",
      },
      {
        id: 3,
        orgId: 1,
        email: "amy@example.com",
        name: "Amy Russell",
        role: "manager",
        status: "assigned",
      },
      {
        id: 4,
        orgId: 2,
        email: "ava@example.com",
        name: "Ava Chen",
        role: "operator",
        status: "assigned",
      },
    ],
    certificates: [],
    certificateAlerts: [],
    ...overrides,
  });
  return currentDb;
}

describe("createCertificate + listCertificatesForOrg", () => {
  it("links the operator account and sorts by soonest expiry with the 90-day band", async () => {
    seedDb();
    await createCertificate(1, 10, {
      operatorName: "Ava Chen",
      operatorEmail: "ava@example.com",
      certificateType: "class-1-water-treatment",
      certificateNumber: "ON-1001",
      expiresAt: daysFromNow(45),
    });
    await createCertificate(1, 10, {
      operatorName: "Ben Ortiz",
      certificateType: "class-2-water-distribution",
      certificateNumber: "ON-1002",
      expiresAt: daysFromNow(10),
    });

    const rows = await listCertificatesForOrg(1, NOW);
    expect(rows).toHaveLength(2);
    // Soonest expiry first.
    expect(rows[0].operatorName).toBe("Ben Ortiz");
    expect(rows[0].statusBand).toBe("within30");
    // The 45-day certificate sits in the 90-day band.
    expect(rows[1].operatorName).toBe("Ava Chen");
    expect(rows[1].statusBand).toBe("within90");
    expect(rows[1].operatorUserId).toBe(1);
    expect(rows[1].certificateLabel).toBe("Class 1 Water Treatment");
    expect(rows[1].courseKey).toBe("class1-water");
  });

  it("does not return another organization's certificates", async () => {
    seedDb({
      certificates: [
        {
          id: 1,
          organizationId: 2,
          operatorName: "Ava Chen",
          certificateType: "oit",
          certificateNumber: "ON-9",
          expiresAt: daysFromNow(20),
          createdAt: NOW,
          updatedAt: NOW,
        },
      ],
    });
    expect(await listCertificatesForOrg(1, NOW)).toHaveLength(0);
    expect(await listCertificatesForOrg(2, NOW)).toHaveLength(1);
  });
});

describe("update / renew / delete scoping", () => {
  const certRow = {
    id: 1,
    organizationId: 1,
    operatorUserId: 1,
    operatorName: "Ava Chen",
    certificateType: "class-1-water-treatment",
    certificateNumber: "ON-1001",
    issuedAt: null,
    expiresAt: daysFromNow(45),
    createdByUserId: 10,
    createdAt: NOW,
    updatedAt: NOW,
    version: 1,
  };

  it("refuses to update or delete a certificate from another organization", async () => {
    seedDb({ certificates: [{ ...certRow }] });
    expect(
      await updateCertificate(2, 1, {
        expectedVersion: 1,
        certificateNumber: "CHANGED",
      })
    ).toBeNull();
    expect(await deleteCertificate(2, 1, 1)).toBe(false);
    expect(await listCertificatesForOrg(1, NOW)).toHaveLength(1);
  });

  it("updates within the org and renews with the matching course link", async () => {
    seedDb({ certificates: [{ ...certRow }] });
    const updated = await updateCertificate(1, 1, {
      expectedVersion: 1,
      certificateNumber: "ON-1001-R",
    });
    expect(updated?.certificateNumber).toBe("ON-1001-R");

    const renewed = await renewCertificate(1, 1, {
      expectedVersion: 2,
      expiresAt: daysFromNow(1000),
    });
    expect(renewed?.statusBand).toBe("current");
    expect(renewed?.courseKey).toBe("class1-water");
    expect(renewed?.coursePath).toBe("/class1-water");

    expect(await deleteCertificate(1, 1, 3)).toBe(true);
    expect(await listCertificatesForOrg(1, NOW)).toHaveLength(0);
  });
});

describe("getCertificateSummaryForOrg", () => {
  const identityRow = (
    id: number,
    operatorMemberId: number | null,
    operatorUserId: number | null,
    days = 10,
    organizationId = 1,
    operatorName = "Casey Lee"
  ) => ({
    id, organizationId, operatorMemberId, operatorUserId, operatorName,
    certificateType: "oit", certificateNumber: `ON-${id}`,
    expiresAt: daysFromNow(days), createdAt: NOW, updatedAt: NOW,
  });

  it("counts the reported pre-account, post-account and distinct same-name member as two", async () => {
    seedDb({ certificates: [
      identityRow(1, 11, null, -2),
      identityRow(2, 11, 7, 45),
      identityRow(3, 12, null, 10),
    ] });
    expect(await getCertificateSummaryForOrg(1, NOW)).toEqual({
      operatorsTracked: 2, expiringWithin90: 2, expiringWithin30: 1, expired: 1,
    });
  });

  it("reconciles real synthetic issuance before and after account signup without changing certificate or alert rows", async () => {
    const db = seedDb({
      users: [],
      organizationMembers: [
        { id: 11, orgId: 1, email: "casey-one@example.com", name: "Casey Lee", role: "operator", status: "assigned" },
        { id: 12, orgId: 1, email: "casey-two@example.com", name: "Casey Lee", role: "operator", status: "assigned" },
      ],
    });
    const issue = (operatorEmail: string, certificateNumber: string, days: number) =>
      createCertificate(1, 10, {
        operatorName: "Casey Lee", operatorEmail, certificateNumber,
        certificateType: "oit", expiresAt: daysFromNow(days),
      });
    const old = await issue("casey-one@example.com", "ON-OLD", -2);
    db.rows.users.push({ id: 7, email: "casey-one@example.com", name: "Casey Lee" });
    const linked = await issue("casey-one@example.com", "ON-NEW", 45);
    const distinct = await issue("casey-two@example.com", "ON-DISTINCT", 10);
    expect([old, linked, distinct].map(row => [row.operatorMemberId, row.operatorUserId]))
      .toEqual([[11, null], [11, 7], [12, null]]);
    db.rows.certificateAlerts.push({
      id: 1, certificateId: old.id, thresholdDays: 0, expiresAt: old.expiresAt,
      recipientEmail: "casey-one@example.com", status: "sent",
    });
    const before = structuredClone(db.rows);
    expect(await getCertificateSummaryForOrg(1, NOW)).toEqual({
      operatorsTracked: 2, expiringWithin90: 2, expiringWithin30: 1, expired: 1,
    });
    expect(db.rows).toEqual(before);
    expect((await listCertificatesForOrg(1, NOW)).map(row => [row.id, row.statusBand]))
      .toEqual([[old.id, "expired"], [distinct.id, "within30"], [linked.id, "within90"]]);
  });

  it.each([false, true])("uses explicit user identity across linked members and changed names (reverse=%s)", async reverse => {
    const rows = [
      identityRow(1, 11, null), identityRow(2, 11, 7),
      identityRow(3, 12, 7, 10, 1, "Different Name"),
      identityRow(4, 12, null, 10, 1, "Different Name"),
      identityRow(5, null, 7, 10, 1, "Another Name"),
      identityRow(6, 11, 7), // repeated link is not a conflict
      identityRow(7, null, 11), // user and member numeric IDs have separate namespaces
    ];
    seedDb({ certificates: reverse ? rows.reverse() : rows });
    expect(await getCertificateSummaryForOrg(1, NOW)).toEqual({
      operatorsTracked: 2, expiringWithin90: 7, expiringWithin30: 7, expired: 0,
    });
  });

  it.each([false, true])("does not resolve a conflicting member link to either user or merge the users (reverse=%s)", async reverse => {
    const rows = [
      identityRow(1, 11, null), identityRow(2, 11, 7), identityRow(3, 11, 8),
      identityRow(4, null, 7), identityRow(5, null, 8),
      identityRow(6, 12, 7), identityRow(7, 12, null),
      identityRow(8, 11, null),
      identityRow(9, 11, 7), identityRow(10, 11, 8),
    ];
    seedDb({ certificates: reverse ? rows.reverse() : rows });
    expect(await getCertificateSummaryForOrg(1, NOW)).toEqual({
      operatorsTracked: 3, expiringWithin90: 10, expiringWithin30: 10, expired: 0,
    });
  });

  it("never attaches an unlinked same-name legacy record to an identified operator", async () => {
    seedDb({ certificates: [
      identityRow(1, 11, null), identityRow(2, 11, 7), identityRow(3, 12, null),
      identityRow(4, null, null), identityRow(5, null, null, 10, 1, " CASEY LEE "),
    ] });
    expect((await getCertificateSummaryForOrg(1, NOW)).operatorsTracked).toBe(3);
  });

  it("cannot supply a missing local link from another organization or an earlier summary call", async () => {
    seedDb({ certificates: [
      identityRow(1, 11, null), identityRow(2, null, 7),
      identityRow(3, 11, 7, 10, 2),
    ] });
    expect((await getCertificateSummaryForOrg(2, NOW)).operatorsTracked).toBe(1);
    expect(await getCertificateSummaryForOrg(1, NOW)).toEqual({
      operatorsTracked: 2, expiringWithin90: 2, expiringWithin30: 2, expired: 0,
    });
  });

  it("infers links only after one org-filtered read and performs no write or account/roster lookup", async () => {
    const db = seedDb({ certificates: [
      identityRow(1, 11, null, -2), identityRow(2, 11, 7, 45),
      identityRow(3, 12, null, 10),
      identityRow(4, 11, 8, 10, 2), // must not make member 11 ambiguous in org 1
      identityRow(5, 12, 7, 10, 2), // must not attach member 12 to user 7 in org 1
    ] });
    const handle = db.db as any;
    const originalSelect = handle.select.bind(handle);
    const readTables: unknown[] = [];
    const predicates: unknown[] = [];
    const select = vi.spyOn(handle, "select").mockImplementation(() => ({
      from(table: unknown) {
        readTables.push(table);
        const query = originalSelect().from(table);
        const originalWhere = query.where.bind(query);
        query.where = (predicate: unknown) => {
          predicates.push(predicate);
          return originalWhere(predicate);
        };
        return query;
      },
    }));
    const writes = ["insert", "update", "delete", "transaction"].map(method =>
      vi.spyOn(handle, method).mockImplementation(() => {
        throw new Error(`Summary attempted forbidden ${method}`);
      })
    );
    const before = structuredClone(db.rows);
    expect(await getCertificateSummaryForOrg(1, NOW)).toEqual({
      operatorsTracked: 2, expiringWithin90: 2, expiringWithin30: 1, expired: 1,
    });
    expect(select).toHaveBeenCalledTimes(1);
    expect(readTables).toEqual([certificates]);
    expect(predicates).toHaveLength(1);
    const predicate = new MySqlDialect().sqlToQuery(predicates[0] as ReturnType<typeof eq>);
    expect(predicate.sql).toBe("`certificates`.`organizationId` = ?");
    expect(predicate.params).toEqual([1]);
    for (const write of writes) expect(write).not.toHaveBeenCalled();
    expect(db.rows).toEqual(before);
    console.info("[certificate-summary-read-only-trace]", JSON.stringify({
      source: "synthetic in-memory DB", selectCalls: select.mock.calls.length,
      tables: ["certificates"], where: predicate.sql, params: predicate.params,
      writeCalls: writes.map(write => write.mock.calls.length),
      rowsUnchanged: true, excludedOrganizationId: 2,
    }));
  });

  it("counts known roster members separately without treating each certificate as a person", async () => {
    const base = { organizationId: 1, operatorName: "Casey Lee", operatorUserId: null, expiresAt: daysFromNow(10) };
    seedDb({ certificates: [
      { ...base, operatorMemberId: 11 }, { ...base, operatorMemberId: 11 },
      { ...base, operatorMemberId: 12 },
      { ...base, operatorMemberId: null }, { ...base, operatorMemberId: null, operatorName: " CASEY LEE " },
      { ...base, operatorUserId: 11, operatorMemberId: 13 }, { ...base, operatorUserId: 11, operatorMemberId: null },
      { ...base, organizationId: 2, operatorMemberId: 50 },
    ] });
    expect(await getCertificateSummaryForOrg(1, NOW)).toEqual({
      operatorsTracked: 4, expiringWithin90: 7, expiringWithin30: 7, expired: 0,
    });
  });

  it("summarizes the register", async () => {
    seedDb({
      certificates: [
        {
          id: 1,
          organizationId: 1,
          operatorUserId: 1,
          operatorName: "Ava Chen",
          certificateType: "oit",
          certificateNumber: "ON-1",
          expiresAt: daysFromNow(10),
          createdAt: NOW,
          updatedAt: NOW,
        },
        {
          id: 2,
          organizationId: 1,
          operatorUserId: 1,
          operatorName: "Ava Chen",
          certificateType: "class-1-water-treatment",
          certificateNumber: "ON-2",
          expiresAt: daysFromNow(45),
          createdAt: NOW,
          updatedAt: NOW,
        },
        {
          id: 3,
          organizationId: 1,
          operatorUserId: 2,
          operatorName: "Ben Ortiz",
          certificateType: "class-2-water-distribution",
          certificateNumber: "ON-3",
          expiresAt: daysFromNow(-2),
          createdAt: NOW,
          updatedAt: NOW,
        },
      ],
    });
    expect(await getCertificateSummaryForOrg(1, NOW)).toEqual({
      operatorsTracked: 2,
      expiringWithin90: 2,
      expiringWithin30: 1,
      expired: 1,
    });
  });
});

describe("importCertificates", () => {
  it("imports 8 of 10 rows and reports the 2 failures", async () => {
    seedDb();
    const mapping = {
      operatorName: 0,
      certificateType: 1,
      certificateNumber: 2,
      expiresAt: 3,
    };
    const lines = [
      "Operator,Certificate Type,Number,Expiry",
      "Ava Chen,Class 1 Water Treatment,ON-1001,2027-03-31",
      "Ben Ortiz,Class 2 Water Distribution and Supply,ON-1002,2027-04-15",
      "Cara Singh,OIT,ON-1003,2027-01-10",
      "Dan Roy,Class 3 Wastewater Treatment,ON-1004,04/22/2027",
      "Eli Ford,Water Quality Analyst,ON-1005,2027-05-01",
      "Fay Lin,Class 4 Wastewater Collection,ON-1006,2027-06-30",
      "Gus Hart,Class 1 Wastewater Treatment,ON-1007,2027-02-28",
      "Hal Ives,Class 2 Water Treatment,ON-1008,2027-08-15",
      "Ivy May,Underwater Basket Weaving,ON-1009,2027-03-31",
      "Jay Fox,Class 1 Water Treatment,ON-1010,not-a-date",
    ];
    const result = await importCertificates(1, 10, lines.join("\n"), mapping);
    expect(result.imported).toBe(8);
    expect(result.failures).toHaveLength(2);
    expect(result.failures[0].rowNumber).toBe(10);
    expect(result.failures[1].rowNumber).toBe(11);

    const rows = await listCertificatesForOrg(1, NOW);
    expect(rows).toHaveLength(8);
    const ava = rows.find(r => r.operatorName === "Ava Chen");
    expect(ava?.operatorUserId).toBe(1); // linked to the roster account
  });
});

describe("listCertificatesForOperator", () => {
  it("returns explicitly linked or same-user certificates, never roster-name matches or another org's", async () => {
    seedDb({
      certificates: [
        {
          id: 1,
          organizationId: 1,
          operatorUserId: 1,
          operatorName: "Ava Chen",
          certificateType: "oit",
          certificateNumber: "ON-1",
          expiresAt: daysFromNow(20),
          createdAt: NOW,
          updatedAt: NOW,
        },
        {
          id: 2,
          organizationId: 1,
          operatorUserId: null,
          operatorName: "Ava Chen",
          certificateType: "class-1-water-treatment",
          certificateNumber: "ON-2",
          expiresAt: daysFromNow(40),
          createdAt: NOW,
          updatedAt: NOW,
        },
        // Same name, an organization Ava is not a member of — never hers.
        {
          id: 3,
          organizationId: 3,
          operatorUserId: null,
          operatorName: "Ava Chen",
          certificateType: "oit",
          certificateNumber: "ON-3",
          expiresAt: daysFromNow(15),
          createdAt: NOW,
          updatedAt: NOW,
        },
        {
          id: 4,
          organizationId: 1,
          operatorUserId: 2,
          operatorName: "Ben Ortiz",
          certificateType: "oit",
          certificateNumber: "ON-4",
          expiresAt: daysFromNow(15),
          createdAt: NOW,
          updatedAt: NOW,
        },
      ],
    });
    const rows = await listCertificatesForOperator(1, "ava@example.com", NOW);
    expect(rows.map(r => r.id)).toEqual([1]);
  });
  it("does not rebind a linked user id to a different same-name roster account", async () => {
    const db = seedDb();
    const certificate = {
      id: 99,
      organizationId: 1,
      operatorUserId: 1,
      operatorMemberId: null,
      operatorName: "Ben Ortiz",
      certificateType: "oit",
      certificateNumber: "ON-99",
      expiresAt: daysFromNow(30),
      createdAt: NOW,
      updatedAt: NOW,
    } as any;
    await expect(resolveOperatorEmail(db.db as any, certificate)).resolves.toBeNull();
  });

  it("fences uncertain SMTP delivery from automatic retry", async () => {
    const db = seedDb();
    const expiresAt = daysFromNow(30);
    const claim = await claimAlertSend(db.db as any, {
      certificateId: 1,
      thresholdDays: 30,
      expiresAt,
      recipientEmail: "amy@example.com",
      recipientUserId: null,
    });
    expect(claim).not.toBeNull();
    expect(
      await markAlertUncertain(
        db.db as any,
        claim!.id,
        claim!.token,
        "SMTP accepted but ledger finalization was not confirmed"
      )
    ).toBe(true);
    expect(db.rows.certificateAlerts.at(-1)?.status).toBe("uncertain");
    expect(
      await claimAlertSend(db.db as any, {
        certificateId: 1,
        thresholdDays: 30,
        expiresAt,
        recipientEmail: "amy@example.com",
        recipientUserId: null,
      })
    ).toBeNull();
  });
});

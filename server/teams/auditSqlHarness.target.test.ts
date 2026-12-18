import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { isAssignedAuditHarnessTarget } from "./auditSqlHarness";
import { assertAuditIntegrationDatabaseTarget } from "../auditIntegrationGuard";
const nonce = "0123456789abcdef0123456789abcdef";
const raw = `mysql://echelon_test_${nonce.slice(0, 12)}:fixture@127.0.0.1:3306/exam_dates_test_${nonce}`;
beforeEach(() => {
  vi.stubEnv("CI", "1");
  vi.stubEnv("AUDIT_INTEGRATION_TEST_DB", "1");
  vi.stubEnv("ECHELON_TEST_DATABASE", "I_UNDERSTAND_THIS_IS_A_DISPOSABLE_LOCAL_DATABASE");
});
afterEach(() => vi.unstubAllEnvs());
it("allows only an explicitly selected unique schema with its matching narrow fixture account", () => {
  expect(assertAuditIntegrationDatabaseTarget(raw, isAssignedAuditHarnessTarget).pathname).toBe(`/exam_dates_test_${nonce}`);
});
it.each([
  raw.replace("127.0.0.1", "localhost"), raw.replace("127.0.0.1", "db.example.test"),
  raw.replace(":3306/", ":3307/"), raw.replace(`echelon_test_${nonce.slice(0, 12)}`, "root"),
  raw.replace(`exam_dates_test_${nonce}`, "echelon_production"), raw.replace(`exam_dates_test_${nonce}`, "exam_dates_test_short"),
  raw.replace(`exam_dates_test_${nonce}`, `exam_dates_test_${"a".repeat(32)}`),
  `${raw}?socketPath=/tmp/mysql.sock`, `${raw}#other`,
])("rejects an unassigned target %#", value => {
  expect(() => assertAuditIntegrationDatabaseTarget(value, isAssignedAuditHarnessTarget)).toThrow();
});
it.each(["CI", "AUDIT_INTEGRATION_TEST_DB", "ECHELON_TEST_DATABASE"])("requires the explicit %s opt-in", key => {
  vi.stubEnv(key, "");
  expect(() => assertAuditIntegrationDatabaseTarget(raw, isAssignedAuditHarnessTarget)).toThrow();
});
it("still rejects inherited external cutover selectors", () => {
  vi.stubEnv("DATABASE_CUTOVER_USE_EXTERNAL_TARGET", "true");
  expect(() => assertAuditIntegrationDatabaseTarget(raw, isAssignedAuditHarnessTarget)).toThrow();
});

import { beforeEach, describe, expect, it, vi } from "vitest";
const fixture = vi.hoisted(() => ({
  env: { smtpHost: "fixture.invalid", smtpUser: "fixture@example.test", smtpPass: "fixture", isProduction: true },
  sendMail: vi.fn(), createTestAccount: vi.fn(),
}));
vi.mock("./_core/env", () => ({ ENV: fixture.env }));
vi.mock("nodemailer", () => ({ default: {
  createTransport: vi.fn(() => ({ sendMail: fixture.sendMail })),
  createTestAccount: fixture.createTestAccount,
  getTestMessageUrl: vi.fn(() => false),
} }));
import { sendOperatorStudyReminderEmail } from "./email";
const payload = { email: "operator@example.test", orgName: "Fixture Utility", managerEmail: "manager@example.test", loginUrl: "https://echeloninstitute.ca/login", unsubscribeUrl: "https://echeloninstitute.ca/api/unsubscribe-reminder?token=fixture" };
beforeEach(() => {
  vi.clearAllMocks(); fixture.env.smtpHost = "fixture.invalid";
  fixture.env.isProduction = true;
  fixture.sendMail.mockResolvedValue({ accepted: [payload.email], rejected: [] });
});
describe("study reminder delivery reports transport acceptance, not a skipped success", () => {
  it("rejects with no SMTP in production before any transport or test account use", async () => {
    fixture.env.smtpHost = "";
    await expect(sendOperatorStudyReminderEmail(payload)).rejects.toThrow("SMTP is not configured");
    expect(fixture.sendMail).not.toHaveBeenCalled();
    expect(fixture.createTestAccount).not.toHaveBeenCalled();
  });
  it("propagates delivery failure so callers cannot stamp success", async () => {
    fixture.sendMail.mockRejectedValue(new Error("fixture transport failed"));
    await expect(sendOperatorStudyReminderEmail(payload)).rejects.toThrow("fixture transport failed");
  });
  it.each([{ accepted: [], rejected: [payload.email] }, {}, { accepted: ["someone-else@example.test"] }])("rejects when recipient acceptance is missing: %j", async result => {
    fixture.sendMail.mockResolvedValue(result);
    await expect(sendOperatorStudyReminderEmail(payload)).rejects.toThrow("not accepted");
  });
  it.each([["OPERATOR@example.test"], [{ address: payload.email }]])("resolves only when the target is accepted: %j", async (...args) => {
    fixture.sendMail.mockResolvedValue({ accepted: args, rejected: [] });
    await expect(sendOperatorStudyReminderEmail(payload)).resolves.toBeUndefined();
    expect(fixture.sendMail).toHaveBeenCalledWith(expect.objectContaining({
      to: payload.email, headers: expect.objectContaining({ "List-Unsubscribe": `<${payload.unsubscribeUrl}>` }),
    }));
  });
});

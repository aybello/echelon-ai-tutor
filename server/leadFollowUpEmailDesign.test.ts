import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

const mocks = vi.hoisted(() => ({
  sendMail: vi.fn(async (_message: Record<string, unknown>) => ({})),
  env: { smtpHost: "smtp.fixture.invalid", smtpUser: "sender@example.test", smtpPass: "test-only-placeholder", smtpPort: "587" },
}));
vi.mock("nodemailer", () => ({ default: { createTransport: vi.fn(() => ({ sendMail: mocks.sendMail })) } }));
vi.mock("./_core/env", () => ({ ENV: mocks.env }));

import { sendPreviewStudyPlanEmail } from "./previewStudyPlanEmail";
import { MAILING_ADDRESS } from "./emailDesign";
import { buildLeadFollowUpCopy, buildLeadFollowUpHtml, sendLeadFollowUpEmail, type LeadFollowUpEmailPayload } from "./leadFollowUpEmail";

const payload: LeadFollowUpEmailPayload = {
  email: "learner@example.test", stage: 2,
  courseLabel: "Class 3 Wastewater Collection",
  courseUrl: "https://echeloninstitute.ca/quiz/class3-wastewater-coll",
  offerUrl: "https://echeloninstitute.ca/pricing?course=class3-wastewater-coll",
  priceLabel: "CA$249",
  unsubscribeUrl: "https://echeloninstitute.ca/api/unsubscribe-lead?token=PREVIEW_ONLY_NOT_A_REAL_TOKEN",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.env.smtpHost = "smtp.fixture.invalid";
  mocks.sendMail.mockResolvedValue({});
});

describe("approved lead email presentation", () => {
  it("keeps the US storefront in study-plan and follow-up footers", async () => {
    const us = { ...payload, offerUrl: "https://echelonpass.com/us/courses?state=PA",
      courseUrl: "https://echelonpass.com/us/practice/pa-wastewater-treatment-part1-general",
      courseLabel: "Pennsylvania Part I General", priceLabel: "US$79" };
    await sendPreviewStudyPlanEmail({ ...us, stage: "in_preview", correct: 4, score: 80, total: 5, weakTopics: [] });
    for (const stage of [1, 2] as const) await sendLeadFollowUpEmail({ ...us, stage });
    expect(mocks.sendMail).toHaveBeenCalledTimes(3);
    for (const [message] of mocks.sendMail.mock.calls) {
      expect(message.html).toContain('<html lang="en-US">');
      expect(message.html).toContain('href="https://echelonpass.com"');
      expect(message.html).toContain('>echelonpass.com</a>');
      expect(message.text).toContain("\nhttps://echelonpass.com\n");
      expect(message.text).not.toContain("\nhttps://echeloninstitute.ca\n");
    }
  });

  it("matches the approved Astra HTML exactly apart from the published unchanged logo URL", () => {
    const approved = readFileSync(new URL("./fixtures/leadFollowUpApproved.html", import.meta.url), "utf8");
    expect(buildLeadFollowUpHtml(payload).trim()).toBe(approved.trim());
    expect(mocks.sendMail).not.toHaveBeenCalled();
  });

  it.each([1, 2] as const)("keeps stage %s's subject, paragraphs and CTA in their original order", stage => {
    const input = { ...payload, stage, courseLabel: "Class 1 Water Treatment", priceLabel: "CA$149" };
    const html = buildLeadFollowUpHtml(input);
    const copy = buildLeadFollowUpCopy(input);
    expect(html).toContain(`<title>${copy.subject}</title>`);
    let previous = -1;
    for (const paragraph of copy.paragraphs) {
      const position = html.indexOf(paragraph);
      expect(position).toBeGreaterThan(previous);
      previous = position;
    }
    const destination = stage === 1 ? input.courseUrl : input.offerUrl;
    expect(html).toMatch(new RegExp(`<a href="${destination!.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"[^>]*>${copy.cta}</a>`));
    expect(html).not.toContain("Class 3 Wastewater Collection");
    if (stage === 1) expect(html).not.toContain("CA$149");
  });

  it.each([1, 2] as const)("keeps unresolved stage %s's fallback access link without inventing practice or pricing", stage => {
    const html = buildLeadFollowUpHtml({ ...payload, stage, courseLabel: "your operator exam", courseUrl: undefined, priceLabel: undefined, offerUrl: "https://echeloninstitute.ca/pricing" });
    expect(html).toMatch(/<a href="https:\/\/echeloninstitute.ca\/pricing"[^>]*>View course access<\/a>/);
    expect(html).not.toMatch(/CA\$|Keep practising|free preview|undefined/);
  });

  it("escapes dynamic text and attribute delimiters without changing URL query meaning", () => {
    const html = buildLeadFollowUpHtml({ ...payload, courseLabel: '<img src=x onerror="bad()"> & \'course\'', priceLabel: 'CA$1 <test>', offerUrl: 'https://echeloninstitute.ca/pricing?course=x&note="quoted"', unsubscribeUrl: 'https://echeloninstitute.ca/api/unsubscribe-lead?token=x&note="quoted"' });
    expect(html).toContain('&lt;img src=x onerror=&quot;bad()&quot;&gt; &amp; &#39;course&#39;');
    expect(html).toContain('href="https://echeloninstitute.ca/pricing?course=x&amp;note=&quot;quoted&quot;"');
    expect(html).toContain('href="https://echeloninstitute.ca/api/unsubscribe-lead?token=x&amp;note=&quot;quoted&quot;"');
    expect(html).not.toContain('<img src=x');
  });

  it("uses readable inline styling, a public PNG logo and a real anchor without gradients or scripts", () => {
    const html = buildLeadFollowUpHtml(payload);
    expect(html).toContain('name="color-scheme" content="light only"');
    expect(html).toContain('font-size:27px;line-height:35px');
    expect(html).toContain('font-size:17px;line-height:1.65');
    expect(html).toContain('font-size:14px;line-height:26px');
    expect(html).toContain('background-color:#0F172A;color:#FFFFFF');
    expect(html).toContain('src="https://echeloninstitute.ca/manus-storage/public/echelon-logo_fc908199.png"');
    expect(html).not.toMatch(/linear-gradient|<script|data:image|src="assets\//);
  });

  it("preserves SMTP recipient, subject, plain text and one-click unsubscribe headers", async () => {
    await sendLeadFollowUpEmail(payload);
    expect(mocks.sendMail).toHaveBeenCalledTimes(1);
    const message = mocks.sendMail.mock.calls[0][0];
    expect(message.to).toBe(payload.email);
    expect(message.from).toBe('"Echelon Institute" <sender@example.test>');
    expect(message.subject).toBe(buildLeadFollowUpCopy(payload).subject);
    expect(message.html).toBe(buildLeadFollowUpHtml(payload));
    expect(message.text).toBe([...buildLeadFollowUpCopy(payload).paragraphs, "", `See the full Exam Pass: ${payload.offerUrl}`, "", "Echelon Institute", "https://echeloninstitute.ca", MAILING_ADDRESS, "", `No longer want these emails? Unsubscribe: ${payload.unsubscribeUrl}`].join("\n"));
    expect(message.headers).toEqual({ "List-Unsubscribe": `<${payload.unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" });
  });

  it("still rejects missing SMTP configuration before a send", async () => {
    mocks.env.smtpHost = "";
    await expect(sendLeadFollowUpEmail(payload)).rejects.toThrow("SMTP not configured");
    expect(mocks.sendMail).not.toHaveBeenCalled();
  });

  it("still propagates send failures for the unchanged job's retry handling", async () => {
    mocks.sendMail.mockRejectedValueOnce(new Error("fixture SMTP failure"));
    await expect(sendLeadFollowUpEmail(payload)).rejects.toThrow("fixture SMTP failure");
  });
});

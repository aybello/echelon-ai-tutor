import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Capture what would be sent instead of contacting any mail server.
const sent = vi.hoisted(() => [] as Array<{ to: string; replyTo?: string; subject: string; text?: string; html: string }>);
vi.mock("nodemailer", () => {
  const transport = { sendMail: async (mail: (typeof sent)[number]) => { sent.push(mail); return { messageId: "synthetic" }; } };
  const api = { createTransport: () => transport, createTestAccount: async () => ({ user: "u", pass: "p" }), getTestMessageUrl: () => "" };
  return { default: api, ...api };
});

beforeEach(() => {
  sent.length = 0;
  vi.resetModules();
  vi.stubEnv("SMTP_HOST", "127.0.0.1");
  vi.stubEnv("SMTP_PORT", "1025");
  vi.stubEnv("SMTP_USER", "smtp-synthetic@example.test");
  vi.stubEnv("SMTP_PASS", "synthetic-placeholder");
});
afterEach(() => vi.unstubAllEnvs());

describe("contact email escaping", () => {
  it("renders a hostile submission as text, never as markup, in both emails", async () => {
    const { sendContactEmail } = await import("./email");
    await sendContactEmail({
      name: 'Eve "<script>alert(1)</script>',
      email: "eve@example.test",
      subject: "<img src=x onerror=alert(2)> & refunds",
      message: 'Line one <b>bold</b>\n<a href="https://bad.example.test">click</a>',
      locale: "en",
    });
    expect(sent).toHaveLength(2);
    for (const mail of sent) {
      // No visitor-supplied tag may survive as markup in the HTML body.
      expect(mail.html).not.toContain("<script>");
      expect(mail.html).not.toContain("<img src=x");
      expect(mail.html).not.toContain("<b>bold</b>");
      expect(mail.html).not.toContain('<a href="https://bad.example.test"');
      // The text is still shown to the reader, escaped.
      expect(mail.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
      expect(mail.html).toContain("&lt;img src=x onerror=alert(2)&gt; &amp; refunds");
      // Plain-text bodies keep the raw characters.
      expect(mail.text).toContain("<img src=x onerror=alert(2)> & refunds");
    }
    // Address headers carry a cleaned display name, with quotes and breaks removed.
    expect(sent[0].replyTo).toMatch(/^"[^"\r\n]*" <eve@example\.test>$/);
    expect(sent[1].to).toMatch(/^"[^"\r\n]*" <eve@example\.test>$/);
  });

  it("keeps the notification subject on one header line", async () => {
    const { sendContactEmail } = await import("./email");
    await sendContactEmail({ name: "A", email: "a@example.test", subject: "Hello\r\nBcc: victim@example.test", message: "m", locale: "en" });
    expect(sent[0].subject).toBe("[Contact Form] Hello Bcc: victim@example.test");
  });
});

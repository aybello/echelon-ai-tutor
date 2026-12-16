import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Capture what would be sent instead of contacting any mail server.
const sent = vi.hoisted(() => [] as Array<{ to: string; subject: string; text?: string; html: string }>);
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

const receipt = {
  email: "learner@example.test", productName: "Class 1 Water Treatment Practice Pass", productKey: "class1-water",
  amountCAD: 9900, paymentCurrency: "cad" as const, quizPath: "/class1-water", mockPath: "/class1-water-mock",
  accessExpiresAt: "2027-12-15T12:00:00.000Z",
};

describe("receipt language", () => {
  it("is French when the buyer checked out in French, English otherwise", async () => {
    const { sendPurchaseConfirmationEmail } = await import("./email");
    await sendPurchaseConfirmationEmail({ ...receipt, locale: "fr" });
    await sendPurchaseConfirmationEmail(receipt);
    const [fr, en] = sent;
    expect(fr.subject).toContain("est prêt");
    expect(fr.html).toContain('<html lang="fr-CA">');
    expect(fr.html).toContain("Achat confirmé");
    expect(fr.html).toContain("99,00 $ CA");
    expect(fr.text).toContain("Accès valide jusqu'au");
    expect(fr.html).not.toMatch(/Purchase confirmed|Amount paid|Open your account/);
    expect(en.subject).toBe("Your Class 1 Water Treatment Practice Pass is ready | Echelon Institute");
    expect(en.html).toContain('<html lang="en-CA">');
    expect(en.html).toContain("CA$99.00");
  });

  it("is always French for a Quebec course, even from an older English queue entry", async () => {
    const { purchaseEmailLocale } = await import("./email");
    expect(purchaseEmailLocale({ productKey: "qc-opa" })).toBe("fr");
    expect(purchaseEmailLocale({ productKey: "qc-ord", locale: "en" })).toBe("fr");
    expect(purchaseEmailLocale({ productKey: "class1-water" })).toBe("en");
  });
});

describe("sign-in code and contact reply language", () => {
  it("sends the sign-in code in the visitor's language", async () => {
    const { sendOtpEmail } = await import("./email");
    await sendOtpEmail({ email: "learner@example.test", code: "123456", expiresInMinutes: 10, locale: "fr" });
    await sendOtpEmail({ email: "learner@example.test", code: "123456", expiresInMinutes: 10 });
    expect(sent[0].subject).toBe("Votre code de connexion Echelon Institute : 123 456");
    expect(sent[0].html).toContain("Ce code expire dans");
    expect(sent[1].subject).toBe("Your Echelon Institute login code: 123 456");
  });

  it("answers a French visitor in French and keeps the owner's copy unchanged", async () => {
    const { sendContactEmail } = await import("./email");
    await sendContactEmail({ name: "Visiteur", email: "visitor@example.test", subject: "Course Question", message: "Question synthétique sur un cours.", locale: "fr" });
    const reply = sent.find(mail => mail.to.includes("visitor@example.test"))!;
    const owner = sent.find(mail => mail !== reply)!;
    expect(reply.subject).toBe("Nous avons bien reçu votre message — Echelon Institute");
    expect(reply.html).toContain("Bonjour");
    expect(owner.subject).toBe("[Contact Form] Course Question");
  });
});

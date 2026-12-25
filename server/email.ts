import type { USStateCode } from "../shared/usStateNames";
import { courseEmailOrigin, SITE_ORIGINS } from "../shared/sitePolicy";
import { resolveCourseKey } from "../shared/courseRegistry";
import { renderEchelonEmail } from "./emailDesign";
import nodemailer, { type Transporter, type SendMailOptions } from "nodemailer";
import { ENV } from "./_core/env";
import { renderPurchaseConfirmationEmail } from "./purchaseConfirmationTemplate";

export interface ContactEmailPayload {
  name: string;
  email: string;
  subject: string;
  message: string;
  /** The visitor's site language, for the automatic reply only. */
  locale?: "en" | "fr";
}

export interface PurchaseConfirmationPayload {
  email: string;
  productName: string;
  productKey: string;
  // The historic amountCAD field holds the paid cents in paymentCurrency.
  amountCAD: number; // in cents
  paymentCurrency?: "cad" | "usd";
  /** Shared WPI passes use the validated checkout site for return links. */
  checkoutSite?: "US";
  checkoutState?: USStateCode;
  quizPath: string;  // e.g. "/class1-ww"
  mockPath: string;  // e.g. "/class1-ww-mock"
  accessExpiresAt: Date | string | null;
  /** Receipt language: the checkout's site language. Older queued receipts have none (English). */
  locale?: "en" | "fr";
}

/** A Quebec course's receipt is always French; otherwise the buyer's checkout language. */
export function purchaseEmailLocale(payload: Pick<PurchaseConfirmationPayload, "locale" | "productKey">): "en" | "fr" {
  return payload.locale === "fr" || resolveCourseKey(payload.productKey)?.examFamily === "qc-state" ? "fr" : "en";
}

export function purchaseAccessLabel(accessExpiresAt: PurchaseConfirmationPayload["accessExpiresAt"], locale: "en" | "fr" = "en"): string {
  const unknown = locale === "fr" ? "La durée de votre accès est indiquée dans votre compte" : "Your recorded access term is available in your account";
  if (!accessExpiresAt) return unknown;
  const expiry = accessExpiresAt instanceof Date ? accessExpiresAt : new Date(accessExpiresAt);
  if (Number.isNaN(expiry.getTime())) return unknown;
  return `${locale === "fr" ? "Accès valide jusqu'au" : "Access expires"} ${new Intl.DateTimeFormat(locale === "fr" ? "fr-CA" : "en-CA", {
    timeZone: "UTC",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(expiry)} UTC`;
}

export function purchaseAccessSummary(accessExpiresAt: PurchaseConfirmationPayload["accessExpiresAt"]): string {
  return `${purchaseAccessLabel(accessExpiresAt)}.`;
}

export function formatPurchasePaymentAmount(
  amountCents: number,
  currency: PurchaseConfirmationPayload["paymentCurrency"] = "cad",
  locale: "en" | "fr" = "en",
): string {
  if (locale === "fr") return `${(amountCents / 100).toFixed(2).replace(".", ",")} ${currency === "usd" ? "$ US" : "$ CA"}`;
  const prefix = currency === "usd" ? "US$" : "CA$";
  return `${prefix}${(amountCents / 100).toFixed(2)}`;
}

function createTransporter(): Transporter {
  if (ENV.smtpHost && ENV.smtpUser && ENV.smtpPass) {
    return nodemailer.createTransport({
      host: ENV.smtpHost,
      port: Number(ENV.smtpPort ?? 587),
      secure: Number(ENV.smtpPort ?? 587) === 465,
      auth: {
        user: ENV.smtpUser,
        pass: ENV.smtpPass,
      },
      disableFileAccess: true,
      disableUrlAccess: true,
    });
  }
  // Fallback — should not reach here in production
  throw new Error("SMTP not configured");
}

async function getTransporter(): Promise<Transporter> {
  if (ENV.smtpHost && ENV.smtpUser && ENV.smtpPass) {
    return createTransporter();
  }
  if (!ENV.isProduction) {
    const testAccount = await nodemailer.createTestAccount();
    return nodemailer.createTransport({
      host: "smtp.ethereal.email",
      port: 587,
      secure: false,
      auth: { user: testAccount.user, pass: testAccount.pass },
    });
  }
  throw new Error("SMTP not configured in production");
}

/**
 * Sends a purchase confirmation email to the buyer after a successful Stripe checkout.
 * Includes their access link, the email they used, and a restore-access reminder.
 */
export async function sendPurchaseConfirmationEmail(
  payload: PurchaseConfirmationPayload
): Promise<void> {
  const { email, productKey, amountCAD, paymentCurrency, accessExpiresAt } = payload;

  let transporter: Transporter;

  if (ENV.smtpHost && ENV.smtpUser && ENV.smtpPass) {
    transporter = createTransporter();
  } else if (!ENV.isProduction) {
    const testAccount = await nodemailer.createTestAccount();
    transporter = nodemailer.createTransport({
      host: "smtp.ethereal.email",
      port: 587,
      secure: false,
      auth: { user: testAccount.user, pass: testAccount.pass },
    });
  } else {
    console.error("[email] SMTP not configured in production — cannot send purchase confirmation.");
    throw new Error("Email service not configured");
  }

  const locale = purchaseEmailLocale(payload);
  const confirmation = renderPurchaseConfirmationEmail({ ...payload, locale }, {
    amountFormatted: formatPurchasePaymentAmount(amountCAD, paymentCurrency, locale),
    accessLabel: purchaseAccessLabel(accessExpiresAt, locale),
  });
  const confirmationMail = {
    from: `"Echelon Institute" <${ENV.smtpUser || "no-reply@echeloninstitute.ca"}>`,
    to: email,
    ...confirmation,
  };

  const info = await transporter.sendMail(confirmationMail);

  // Log preview URL for test accounts
  if (!ENV.smtpHost) {
    console.log("[Purchase Email] Preview URL:", nodemailer.getTestMessageUrl(info));
  } else {
    console.log(`[Purchase Email] Sent to ${email.replace(/(^.{3}).+@/, '$1***@')} for ${productKey}`);
  }
}

export interface SubscriptionConfirmationPayload {
  email: string;
  tierLabel: string;   // e.g. "Class 2 All-Access"
  provinceLabel: string; // e.g. "Ontario (EOCP)"
  currentPeriodEnd: Date;
  quizPath: string;    // first quiz to land on
}

/**
 * Sends a subscription activation confirmation email to the subscriber.
 * Called from the webhook on customer.subscription.created.
 */
export async function sendSubscriptionConfirmationEmail(
  payload: SubscriptionConfirmationPayload
): Promise<void> {
  const { email, tierLabel, provinceLabel, currentPeriodEnd, quizPath } = payload;

  let transporter: Transporter;
  if (ENV.smtpHost && ENV.smtpUser && ENV.smtpPass) {
    transporter = createTransporter();
  } else if (!ENV.isProduction) {
    const testAccount = await nodemailer.createTestAccount();
    transporter = nodemailer.createTransport({
      host: "smtp.ethereal.email",
      port: 587,
      secure: false,
      auth: { user: testAccount.user, pass: testAccount.pass },
    });
  } else {
    console.error("[email] SMTP not configured in production — cannot send subscription confirmation.");
    throw new Error("Email service not configured");
  }

  const siteUrl = "https://echeloninstitute.ca";
  const renewalDate = currentPeriodEnd.toLocaleDateString("en-CA", { year: "numeric", month: "long", day: "numeric" });
  const quizUrl = `${siteUrl}${quizPath}`;
  const accountUrl = `${siteUrl}/account`;

  const mail = {
    from: `"Echelon Institute" <${ENV.smtpUser || "no-reply@echeloninstitute.ca"}>`,
    to: email,
    subject: `Your ${tierLabel} subscription is active — Echelon Institute`,
    text: [
      `Your subscription is now active!`,
      ``,
      `Plan: ${tierLabel}`,
      `Province: ${provinceLabel}`,
      `Renews: ${renewalDate}`,
      ``,
      `Start studying: ${quizUrl}`,
      `Manage your subscription: ${accountUrl}`,
      ``,
      `Questions? Reply to this email or contact abello@echeloninstitute.ca`,
    ].join("\n"),
    html: renderEchelonEmail({
      headingHtml: `Subscription Activated!`,
      beforeHeadingHtml: `
<div style="margin-bottom:12px;background-color:#0F172A;color:#FFFFFF;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">🎓</div>
`,
      bodyHtml: `
<p style="margin:0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Your annual plan is now active and ready to use.</p>

<div style="padding:18px 22px;margin-bottom:28px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;border:1px solid #E2E8F0;border-radius:6px;">
<p style="margin:0 0 4px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">Subscription Details</p>
<p style="margin:0 0 4px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${tierLabel}</p>
<p style="margin:0 0 4px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${provinceLabel}</p>
<p style="margin:0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Renews automatically on ${renewalDate}</p>
</div>
<table bgcolor="#FFFFFF" border="0" cellpadding="0" cellspacing="0" role="presentation" style="margin-bottom:28px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;border-collapse:collapse;width:100%;max-width:100%;table-layout:fixed;" width="100%">
<tr bgcolor="#FFFFFF" style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
<td bgcolor="#FFFFFF" style="padding-right:8px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;display:block;width:100%;box-sizing:border-box;">
<a href="${quizUrl}" style="display:inline-block;vertical-align:middle;box-sizing:border-box;max-width:100%;min-height:50px;padding:13px 24px;background-color:#0F172A;color:#FFFFFF;border-radius:6px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;font-weight:700;text-align:center;text-decoration:none;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
                    Start Studying Now
                  </a>
</td>
<td bgcolor="#FFFFFF" style="padding-left:8px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;display:block;width:100%;box-sizing:border-box;">
<a href="${accountUrl}" style="display:inline-block;vertical-align:middle;box-sizing:border-box;max-width:100%;min-height:50px;padding:13px 24px;background-color:#0F172A;color:#FFFFFF;border-radius:6px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;font-weight:700;text-align:center;text-decoration:none;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
                    Manage Subscription
                  </a>
</td>
</tr>
</table>
<ul style="margin:0 0 28px;padding-left:20px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
<li style="margin-bottom:6px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Unlimited practice questions for all included exam types</li>
<li style="margin-bottom:6px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">AI Tutor with step-by-step explanations</li>
<li style="margin-bottom:6px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Timed mock exams and score history</li>
<li style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Flashcards and module study notes</li>
</ul>
`,
      footerHtml: `
<p style="margin:0 0 6px;background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Questions? Reply to this email or reach us at</p>
<p style="margin:0;background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;"><a href="mailto:abello@echeloninstitute.ca" style="background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;text-decoration:underline;">abello@echeloninstitute.ca</a></p>

`,
      titleHtml: `Echelon Institute`
    }),
  };

  const info = await transporter.sendMail(mail);
  if (!ENV.smtpHost) {
    console.log("[Subscription Email] Preview URL:", nodemailer.getTestMessageUrl(info));
  } else {
    console.log(`[Subscription Email] Activation sent to ${email.replace(/(^.{3}).+@/, '$1***@')}`);
  }
}

/**
 * Sends a renewal confirmation email when an annual subscription renews.
 * Called from the webhook on invoice.payment_succeeded.
 */
export async function sendSubscriptionRenewalEmail(
  payload: SubscriptionConfirmationPayload
): Promise<void> {
  const { email, tierLabel, provinceLabel, currentPeriodEnd, quizPath } = payload;

  let transporter: Transporter;
  if (ENV.smtpHost && ENV.smtpUser && ENV.smtpPass) {
    transporter = createTransporter();
  } else if (!ENV.isProduction) {
    const testAccount = await nodemailer.createTestAccount();
    transporter = nodemailer.createTransport({
      host: "smtp.ethereal.email",
      port: 587,
      secure: false,
      auth: { user: testAccount.user, pass: testAccount.pass },
    });
  } else {
    console.error("[email] SMTP not configured in production — cannot send renewal email.");
    throw new Error("Email service not configured");
  }

  const siteUrl = "https://echeloninstitute.ca";
  const renewalDate = currentPeriodEnd.toLocaleDateString("en-CA", { year: "numeric", month: "long", day: "numeric" });
  const quizUrl = `${siteUrl}${quizPath}`;
  const accountUrl = `${siteUrl}/account`;

  const mail = {
    from: `"Echelon Institute" <${ENV.smtpUser || "no-reply@echeloninstitute.ca"}>`,
    to: email,
    subject: `Your ${tierLabel} subscription has renewed — Echelon Institute`,
    text: [
      `Your subscription has been renewed for another year.`,
      ``,
      `Plan: ${tierLabel}`,
      `Province: ${provinceLabel}`,
      `Next renewal: ${renewalDate}`,
      ``,
      `Continue studying: ${quizUrl}`,
      `Manage your subscription: ${accountUrl}`,
      ``,
      `To cancel before the next renewal, visit your account page.`,
      `Questions? Reply to this email or contact abello@echeloninstitute.ca`,
    ].join("\n"),
    html: renderEchelonEmail({
      headingHtml: `Subscription Renewed`,
      beforeHeadingHtml: `
<div style="margin-bottom:12px;background-color:#0F172A;color:#FFFFFF;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">🔄</div>
`,
      bodyHtml: `
<p style="margin:0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Another year of full access is now active.</p>

<div style="padding:18px 22px;margin-bottom:28px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;border:1px solid #E2E8F0;border-radius:6px;">
<p style="margin:0 0 4px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">Renewal Confirmed</p>
<p style="margin:0 0 4px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${tierLabel}</p>
<p style="margin:0 0 4px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${provinceLabel}</p>
<p style="margin:0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Next renewal: ${renewalDate}</p>
</div>
<table bgcolor="#FFFFFF" border="0" cellpadding="0" cellspacing="0" role="presentation" style="margin-bottom:28px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;border-collapse:collapse;width:100%;max-width:100%;table-layout:fixed;" width="100%">
<tr bgcolor="#FFFFFF" style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
<td bgcolor="#FFFFFF" style="padding-right:8px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;display:block;width:100%;box-sizing:border-box;">
<a href="${quizUrl}" style="display:inline-block;vertical-align:middle;box-sizing:border-box;max-width:100%;min-height:50px;padding:13px 24px;background-color:#0F172A;color:#FFFFFF;border-radius:6px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;font-weight:700;text-align:center;text-decoration:none;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
                    Continue Studying
                  </a>
</td>
<td bgcolor="#FFFFFF" style="padding-left:8px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;display:block;width:100%;box-sizing:border-box;">
<a href="${accountUrl}" style="display:inline-block;vertical-align:middle;box-sizing:border-box;max-width:100%;min-height:50px;padding:13px 24px;background-color:#0F172A;color:#FFFFFF;border-radius:6px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;font-weight:700;text-align:center;text-decoration:none;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
                    Manage Subscription
                  </a>
</td>
</tr>
</table>
<p style="margin:0 0 12px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
              To cancel before the next renewal date, visit your account page and click "Manage Subscription".
            </p>
`,
      footerHtml: `
<p style="margin:0 0 6px;background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Questions? Reply to this email or reach us at</p>
<p style="margin:0;background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;"><a href="mailto:abello@echeloninstitute.ca" style="background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;text-decoration:underline;">abello@echeloninstitute.ca</a></p>

`,
      titleHtml: `Echelon Institute`
    }),
  };

  const info = await transporter.sendMail(mail);
  if (!ENV.smtpHost) {
    console.log("[Subscription Email] Preview URL:", nodemailer.getTestMessageUrl(info));
  } else {
    console.log(`[Subscription Email] Renewal sent to ${email.replace(/(^.{3}).+@/, '$1***@')}`);
  }
}

/**
 * Sends a contact form submission to the Echelon Institute inbox
 * AND sends an auto-reply confirmation to the submitter.
 */
/** Visitor-supplied text goes into HTML emails; escape it so a crafted message cannot inject markup. */
function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

export async function sendContactEmail(payload: ContactEmailPayload): Promise<void> {
  const { name, email, subject, message } = payload;
  // Escaped copies for every HTML body; the plain-text bodies keep the raw values.
  const safeName = escapeHtml(name);
  const safeEmail = escapeHtml(email);
  const safeSubject = escapeHtml(subject);
  const safeMessage = escapeHtml(message);
  // Address headers: quotes or line breaks in a display name would corrupt the header.
  const headerName = name.replace(/["\r\n\\]+/g, " ").replace(/\s+/g, " ").trim() || "Website visitor";
  const headerSubject = subject.replace(/[\r\n]+/g, " ");

  let transporter: Transporter;

  if (ENV.smtpHost && ENV.smtpUser && ENV.smtpPass) {
    transporter = createTransporter();
  } else if (!ENV.isProduction) {
    const testAccount = await nodemailer.createTestAccount();
    transporter = nodemailer.createTransport({
      host: "smtp.ethereal.email",
      port: 587,
      secure: false,
      auth: { user: testAccount.user, pass: testAccount.pass },
    });
  } else {
    console.error("[email] SMTP not configured in production — cannot send contact email.");
    throw new Error("Email service not configured");
  }

  // ── 1. Notification email to Echelon inbox ──────────────────────────────
  const notificationMail = {
    from: `"Echelon Institute" <${ENV.smtpUser || "no-reply@echeloninstitute.ca"}>`,
    to: "abello@echeloninstitute.ca",
    replyTo: `"${headerName}" <${email}>`,
    subject: `[Contact Form] ${headerSubject}`,
    text: `Name: ${name}\nEmail: ${email}\nSubject: ${subject}\n\nMessage:\n${message}`,
    html: renderEchelonEmail({
      headingHtml: `New Contact Form Submission`,
      beforeHeadingHtml: `

`,
      bodyHtml: `
<p style="margin:4px 0 0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Echelon Institute</p>


<table bgcolor="#FFFFFF" border="0" cellpadding="0" cellspacing="0" role="presentation" style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;border-collapse:collapse;width:100%;max-width:100%;table-layout:fixed;" width="100%">
<tr bgcolor="#FFFFFF" style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
<td bgcolor="#FFFFFF" style="padding:8px 0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;"><strong style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">Name</strong></td>
<td bgcolor="#FFFFFF" style="padding:8px 0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${safeName}</td>
</tr>
<tr bgcolor="#FFFFFF" style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
<td bgcolor="#FFFFFF" style="padding:8px 0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;"><strong style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">Email</strong></td>
<td bgcolor="#FFFFFF" style="padding:8px 0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;"><a href="mailto:${safeEmail}" style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;text-decoration:underline;">${safeEmail}</a></td>
</tr>
<tr bgcolor="#FFFFFF" style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
<td bgcolor="#FFFFFF" style="padding:8px 0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;"><strong style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">Subject</strong></td>
<td bgcolor="#FFFFFF" style="padding:8px 0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${safeSubject}</td>
</tr>
</table>
<div style="margin-top:16px;padding:16px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;border:1px solid #E2E8F0;border-radius:6px;">
<p style="margin:0 0 8px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">MESSAGE</p>
<p style="margin:0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;white-space:pre-wrap;">${safeMessage}</p>
</div>
`,
      footerHtml: `<p style="margin:16px 0 0;background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Reply directly to this email to respond to ${safeName}.</p>

`,
      titleHtml: `Echelon Institute`
    }),
  };

  // ── 2. Auto-reply confirmation to the submitter ─────────────────────────
  const fr = payload.locale === "fr";
  const L = (english: string, french: string) => fr ? french : english;
  const autoReplyMail = {
    from: `"Echelon Institute" <${ENV.smtpUser || "no-reply@echeloninstitute.ca"}>`,
    to: `"${headerName}" <${email}>`,
    subject: L(`We received your message — Echelon Institute`, `Nous avons bien reçu votre message — Echelon Institute`),
    text: fr
      ? `Bonjour ${name},\n\nMerci d'avoir écrit à Echelon Institute! Nous avons bien reçu votre message et vous répondrons en un jour ouvrable.\n\nVoici une copie de votre message :\n\nSujet : ${subject}\n\n${message}\n\n---\nEchelon Institute\nTéléphone : 289-788-1885\nCourriel : abello@echeloninstitute.ca\nhttps://echeloninstitute.ca`
      : `Hi ${name},\n\nThank you for reaching out to Echelon Institute! We've received your message and will get back to you within 1 business day.\n\nHere's a copy of what you sent:\n\nSubject: ${subject}\n\n${message}\n\n---\nEchelon Institute\nPhone: 289-788-1885\nEmail: abello@echeloninstitute.ca\nhttps://echeloninstitute.ca`,
    html: renderEchelonEmail({
      headingHtml: L(`Thanks for reaching out!`, `Merci de nous avoir écrit!`),
      beforeHeadingHtml: `

`,
      bodyHtml: `
<p style="margin:8px 0 0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${L("We've received your message and will reply within 1 business day.", "Nous avons bien reçu votre message et vous répondrons en un jour ouvrable.")}</p>


<p style="margin:0 0 16px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${L("Hi", "Bonjour")} <strong style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${safeName}</strong>,</p>
<p style="margin:0 0 20px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
            ${L("Thank you for contacting", "Merci d'avoir communiqué avec")} <strong style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">Echelon Institute</strong>. ${L("We've received your message and our team will get back to you as soon as possible — typically within 1 business day.", "Nous avons bien reçu votre message et notre équipe vous répondra dès que possible, habituellement en un jour ouvrable.")}
          </p>
<div style="padding:16px 20px;margin-bottom:20px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;border:1px solid #E2E8F0;border-radius:6px;">
<p style="margin:0 0 8px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${L("YOUR MESSAGE", "VOTRE MESSAGE")}</p>
<p style="margin:0 0 6px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;"><strong style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${L("Subject:", "Sujet :")}</strong> ${safeSubject}</p>
<p style="margin:0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;white-space:pre-wrap;">${safeMessage}</p>
</div>
`,
      footerHtml: `
<p style="margin:0 0 4px;background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">📞 <a href="tel:+12897881885" style="background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;text-decoration:underline;">289-788-1885</a></p>
<p style="margin:0 0 4px;background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">✉️ <a href="mailto:abello@echeloninstitute.ca" style="background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;text-decoration:underline;">abello@echeloninstitute.ca</a></p>
<p style="margin:8px 0 0;background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${L("Canada's AI-powered exam prep platform for water and wastewater operators.", "La plateforme canadienne de préparation aux examens propulsée par l'IA pour les opérateurs en eau potable et en eaux usées.")}</p>


`,
      titleHtml: `Echelon Institute`,
      lang: fr ? "fr-CA" : "en-CA",
    }),
  };

  // Send both emails in parallel
  const [info] = await Promise.all([
    transporter.sendMail(notificationMail),
    transporter.sendMail(autoReplyMail),
  ]);

  // Log preview URL for test accounts
  if (!ENV.smtpHost) {
    console.log("[Contact Email] Preview URL:", nodemailer.getTestMessageUrl(info));
  }
}


export interface MagicLinkEmailPayload {
  email: string;
  magicLinkUrl: string;
  expiresInMinutes: number;
}

/**
 * Sends a magic link email for passwordless authentication.
 * The link contains a one-time token that grants access to the user's purchased courses.
 */
export async function sendMagicLinkEmail(
  payload: MagicLinkEmailPayload
): Promise<void> {
  const { email, magicLinkUrl, expiresInMinutes } = payload;

  let transporter: Transporter;
  if (ENV.smtpHost && ENV.smtpUser && ENV.smtpPass) {
    transporter = createTransporter();
  } else if (!ENV.isProduction) {
    const testAccount = await nodemailer.createTestAccount();
    transporter = nodemailer.createTransport({
      host: "smtp.ethereal.email",
      port: 587,
      secure: false,
      auth: { user: testAccount.user, pass: testAccount.pass },
    });
  } else {
    console.error("[email] SMTP not configured in production.");
    throw new Error("Email service not configured");
  }

  const mail = {
    from: `"Echelon Institute" <${ENV.smtpUser || "no-reply@echeloninstitute.ca"}>`,
    to: email,
    subject: `Your login link - Echelon Institute`,
    text: [
      `Hi there,`,
      ``,
      `Click the link below to access your Echelon Institute courses:`,
      ``,
      magicLinkUrl,
      ``,
      `This link expires in ${expiresInMinutes} minutes and can only be used once.`,
      ``,
      `If you didn't request this, you can safely ignore this email.`,
      ``,
      `- The Echelon Institute Team`,
    ].join("\n"),
    html: renderEchelonEmail({
      headingHtml: `Your Login Link`,
      beforeHeadingHtml: `
<div style="margin-bottom:12px;background-color:#0F172A;color:#FFFFFF;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">🔐</div>
`,
      bodyHtml: `
<p style="margin:0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Click below to access your courses instantly.</p>

<p style="margin:0 0 24px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
              Click the button below to sign in and access all your purchased courses. No password needed.
            </p>
<a href="${magicLinkUrl}" style="display:inline-block;vertical-align:middle;box-sizing:border-box;max-width:100%;min-height:50px;padding:13px 24px;background-color:#0F172A;color:#FFFFFF;border-radius:6px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;font-weight:700;text-align:center;text-decoration:none;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
              Sign In to Echelon Institute
            </a>
<p style="margin:24px 0 0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
              This link expires in ${expiresInMinutes} minutes and can only be used once.
            </p>
`,
      footerHtml: `
<p style="margin:0;background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
                If you didn't request this link, you can safely ignore this email.
              </p>

`,
      titleHtml: `Echelon Institute`
    }),
  };

  const info = await transporter.sendMail(mail);
  if (!ENV.smtpHost) {
    console.log("[Magic Link Email] Preview URL:", nodemailer.getTestMessageUrl(info));
  } else {
    console.log(`[Magic Link Email] Sent to ${email.replace(/(^.{3}).+@/, '$1***@')}`);
  }
}

// ─── Re-engagement email ────────────────────────────────────────────────────

export interface ReEngagementEmailPayload {
  email: string;
  customerName?: string | null;
  products: string; // e.g. "OIT Water, Class 1 Water"
  loginUrl: string; // https://echeloninstitute.ca/login
}

/**
 * One-time re-engagement email sent to existing purchasers who haven't logged in.
 * Informs them the login system is fixed and gives them a direct link.
 */
export async function sendReEngagementEmail(payload: ReEngagementEmailPayload): Promise<void> {
  const { email, customerName, products, loginUrl } = payload;
  const firstName = customerName?.split(" ")[0] ?? "there";
  const siteUrl = "https://echeloninstitute.ca";

  const transporter = createTransporter();

  const mail = {
    from: `"Echelon Institute" <${ENV.smtpUser || "no-reply@echeloninstitute.ca"}>`,
    to: email,
    subject: `Your Echelon Institute access is ready to use`,
    text: [
      `Hi ${firstName},`,
      ``,
      `We noticed you haven't had a chance to log in and use your ${products} yet.`,
      ``,
      `We recently fixed a login issue that was preventing some students from accessing their dashboard. Everything is working now.`,
      ``,
      `Log in here: ${loginUrl}`,
      ``,
      `Just enter the email address you used to purchase (${email}) and you'll get a 6-digit code to sign in instantly. No password needed.`,
      ``,
      `Once you're in, you'll find:`,
      `  - Your full course-specific practice question bank`,
      `  - Timed mock exams`,
      `  - AI Tutor for step-by-step explanations`,
      `  - Your progress dashboard`,
      ``,
      `If you run into any issues, just reply to this email.`,
      ``,
      `Good luck on your exam!`,
      `Ayoola`,
      `Echelon Institute`,
    ].join("\n"),
    html: renderEchelonEmail({
      headingHtml: `Your access is ready`,
      beforeHeadingHtml: `
<div style="margin-bottom:12px;background-color:#0F172A;color:#FFFFFF;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">👋</div>
`,
      bodyHtml: `
<p style="margin:0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">We fixed a login issue. Here's how to get in.</p>

<p style="margin:0 0 20px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Hi ${firstName},</p>
<p style="margin:0 0 20px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
              We noticed you haven't had a chance to log in and use your <strong style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${products}</strong> yet.
            </p>
<p style="margin:0 0 20px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
              We recently fixed a login issue that was preventing some students from accessing their dashboard. Everything is working now.
            </p>
<div style="padding:20px 24px;margin-bottom:28px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;border:1px solid #E2E8F0;border-radius:6px;">
<p style="margin:0 0 6px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">How to sign in</p>
<p style="margin:0 0 12px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
                Go to the login page and enter <strong style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${email}</strong>. You'll receive a 6-digit code by email. Enter the code and you're in. No password needed.
              </p>
<a href="${loginUrl}" style="display:inline-block;vertical-align:middle;box-sizing:border-box;max-width:100%;min-height:50px;padding:13px 24px;background-color:#0F172A;color:#FFFFFF;border-radius:6px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;font-weight:700;text-align:center;text-decoration:none;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
                Sign In to Echelon Institute
              </a>
</div>
<p style="margin:0 0 12px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">Once you're in, you'll find:</p>
<ul style="margin:0 0 28px;padding-left:20px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
<li style="margin-bottom:6px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Your full course-specific practice question bank, unlimited attempts</li>
<li style="margin-bottom:6px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Timed mock exams (100 questions, 2 hours)</li>
<li style="margin-bottom:6px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">AI Tutor for step-by-step explanations on every question</li>
<li style="margin-bottom:6px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Progress dashboard showing your accuracy by module</li>
<li style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Interactive process guides, formula sheets, and flashcards</li>
</ul>
`,
      footerHtml: `
<p style="margin:0 0 6px;background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Questions? Just reply to this email.</p>
<p style="margin:0 0 6px;background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;"><a href="mailto:abello@echeloninstitute.ca" style="background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;text-decoration:underline;">abello@echeloninstitute.ca</a></p>
<p style="margin:12px 0 0;background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Echelon Institute · Canada's AI-powered exam prep for water &amp; wastewater operators</p>

`,
      titleHtml: `Echelon Institute`
    }),
  };

  const info = await transporter.sendMail(mail);
  console.log(`[Re-engagement Email] Sent to ${email.replace(/(^.{3}).+@/, '$1***@')} — ${nodemailer.getTestMessageUrl(info) || "production"}`);
}

// ─── Welcome / onboarding email (Day 1 after purchase) ──────────────────────

export interface WelcomeOnboardingEmailPayload {
  email: string;
  customerName?: string | null;
  productName: string;
  productKey: string;
  quizPath: string;
  mockPath: string;
  /** Stable transport identity used when a scheduled delivery is retried. */
  messageId?: string;
}

/**
 * Sent 1 day after purchase as a "getting started" guide.
 * Walks the student through the 3 most important features.
 */
export async function sendWelcomeOnboardingEmail(payload: WelcomeOnboardingEmailPayload): Promise<void> {
  const { email, customerName, productName, quizPath, mockPath, messageId } = payload;
  const firstName = customerName?.split(" ")[0] ?? "there";
  const siteUrl = courseEmailOrigin(resolveCourseKey(payload.productKey)?.examFamily);
  const quizUrl = `${siteUrl}${quizPath}`;
  const mockUrl = `${siteUrl}${mockPath}`;
  const loginUrl = `${siteUrl}/login`;
  const dashboardUrl = `${siteUrl}/dashboard`;

  const transporter = createTransporter();

  const mail = {
    from: `"Ayoola at Echelon Institute" <${ENV.smtpUser || "no-reply@echeloninstitute.ca"}>`,
    to: email,
    subject: `3 things to do first with your ${productName}`,
    ...(messageId ? { messageId } : {}),
    text: [
      `Hi ${firstName},`,
      ``,
      `You purchased your ${productName} yesterday. Here are the 3 most effective things to do first:`,
      ``,
      `1. Sign in and check your dashboard`,
      `   ${loginUrl}`,
      `   Enter your email (${email}) to get a sign-in code. Your dashboard tracks your accuracy by module so you know exactly where to focus.`,
      ``,
      `2. Do a 15-question practice session`,
      `   ${quizUrl}`,
      `   Don't try to study everything at once. Start with one module, answer 15 questions, and read every explanation — even the ones you got right.`,
      ``,
      `3. Take a baseline mock exam`,
      `   ${mockUrl}`,
      `   100 questions, 2 hours. Do it now before you've studied much. Your baseline score tells you which modules need the most work.`,
      ``,
      `That's it for now. Reply to this email if you have any questions.`,
      ``,
      `Ayoola`,
      `Echelon Institute`,
    ].join("\n"),
    html: renderEchelonEmail({
      headingHtml: `3 things to do first`,
      beforeHeadingHtml: `
<div style="margin-bottom:12px;background-color:#0F172A;color:#FFFFFF;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">🚀</div>
`,
      bodyHtml: `
<p style="margin:0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Get the most out of your ${productName}</p>

<p style="margin:0 0 24px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Hi ${firstName}, you purchased your ${productName} yesterday. Here are the 3 most effective things to do first:</p>
<!-- Step 1 -->
<div style="margin-bottom:24px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;display:block;">
<div style="margin-right:16px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;display:block;">1</div>
<div style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
<p style="margin:0 0 6px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">Sign in and check your dashboard</p>
<p style="margin:0 0 10px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Enter your email (<strong style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${email}</strong>) at the login page to get a sign-in code. Your dashboard tracks your accuracy by module so you know exactly where to focus.</p>
<a href="${loginUrl}" style="display:inline-block;vertical-align:middle;box-sizing:border-box;max-width:100%;min-height:50px;padding:13px 24px;background-color:#0F172A;color:#FFFFFF;border-radius:6px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;font-weight:700;text-align:center;text-decoration:none;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Sign In</a>
</div>
</div>
<!-- Step 2 -->
<div style="margin-bottom:24px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;display:block;">
<div style="margin-right:16px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;display:block;">2</div>
<div style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
<p style="margin:0 0 6px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">Do a 15-question practice session</p>
<p style="margin:0 0 10px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Start with one module, answer 15 questions, and read every explanation even the ones you got right. That's how the adaptive engine learns your weak spots.</p>
<a href="${quizUrl}" style="display:inline-block;vertical-align:middle;box-sizing:border-box;max-width:100%;min-height:50px;padding:13px 24px;background-color:#0F172A;color:#FFFFFF;border-radius:6px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;font-weight:700;text-align:center;text-decoration:none;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Start Practice</a>
</div>
</div>
<!-- Step 3 -->
<div style="margin-bottom:28px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;display:block;">
<div style="margin-right:16px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;display:block;">3</div>
<div style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
<p style="margin:0 0 6px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">Take a baseline mock exam</p>
<p style="margin:0 0 10px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">100 questions, 2 hours. Do it before you've studied much. Your baseline score shows exactly which modules need the most work before exam day.</p>
<a href="${mockUrl}" style="display:inline-block;vertical-align:middle;box-sizing:border-box;max-width:100%;min-height:50px;padding:13px 24px;background-color:#0F172A;color:#FFFFFF;border-radius:6px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;font-weight:700;text-align:center;text-decoration:none;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Take Mock Exam</a>
</div>
</div>
`,
      footerHtml: `
<p style="margin:0 0 6px;background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Questions? Just reply to this email.</p>
<p style="margin:0;background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Echelon Institute · Canada's AI-powered exam prep for water &amp; wastewater operators</p>

`,
      titleHtml: `Echelon Institute`
    }),
  };

  const info = await transporter.sendMail(mail);
  console.log(`[Welcome Onboarding Email] Sent to ${email.replace(/(^.{3}).+@/, '$1***@')} — ${nodemailer.getTestMessageUrl(info) || "production"}`);
}

export interface TeamEnrollmentEmailPayload {
  email: string;
  orgName: string;
  managerEmail: string;
  loginUrl: string; // e.g. https://echeloninstitute.ca/login
  courseName?: string; // e.g. 'Class 4 — Water Treatment'
  /** FIX 4: One-click unsubscribe URL for reminder emails. */
  unsubscribeUrl?: string;
}

/**
 * Sends a team enrollment email to an operator who has been assigned a seat
 * by their organization manager. Generic — works for any utility or company.
 * Called from grantSeat() in orgRouter.ts.
 */
export async function sendTeamEnrollmentEmail(
  payload: TeamEnrollmentEmailPayload
): Promise<void> {
  const { email, orgName, managerEmail, loginUrl, courseName, unsubscribeUrl } = payload;
  const us = loginUrl === SITE_ORIGINS.US + "/login";
  const courseLabel = courseName ?? (us ? "Your assigned courses" : "All-Access (all certification levels)");
  const privacyNote = `Authorized managers at ${orgName} can review your assigned-course activity, platform-recorded study time, and session dates, activities, topics, and durations. Managers do not receive the text of private AI Tutor conversations or individual answer content.`;

  let transporter: Transporter;
  if (ENV.smtpHost && ENV.smtpUser && ENV.smtpPass) {
    transporter = createTransporter();
  } else if (!ENV.isProduction) {
    const testAccount = await nodemailer.createTestAccount();
    transporter = nodemailer.createTransport({
      host: "smtp.ethereal.email",
      port: 587,
      secure: false,
      auth: { user: testAccount.user, pass: testAccount.pass },
    });
  } else {
    console.error("[email] SMTP not configured in production — cannot send team enrollment email.");
    throw new Error("Email service not configured");
  }

  const mail = {
    from: `"Echelon Institute" <${ENV.smtpUser || "no-reply@echeloninstitute.ca"}>`,
    to: email,
    subject: `You've been enrolled in Echelon Institute — ${orgName}`,
    text: [
      `Hi there,`,
      ``,
      us ? `${orgName} has enrolled you in Echelon Institute for US operator exam preparation.`
        : `${orgName} has enrolled you in Echelon Institute — Canada's AI-powered exam prep platform for water and wastewater operators.`,
      ``,
      us ? `Your team plan gives you access to ${courseLabel}.`
        : `Your subscription is active and ready to use. You have been enrolled in: ${courseLabel}.`,
      ``,
      us ? `Open your dashboard to see the study tools available for your assigned courses.`
        : `You have full access to practice questions, mock exams, flashcards, study guides, and the AI Tutor for your assigned course.`,
      ``,
      `To get started, sign in here:`,
      `  ${loginUrl}`,
      ``,
      `Use this email address (${email}) to sign in. You'll receive a one-time code — no password needed.`,
      ``,
      `Your progress, scores, and exam readiness are tracked on your personal dashboard. ${privacyNote}`,
      ``,
      `Questions? Reply to this email or reach us at abello@echeloninstitute.ca`,
      ``,
      `Good luck on your exam!`,
      `— The Echelon Institute Team`,
    ].join("\n"),
    html: renderEchelonEmail({
      lang: us ? "en-US" : "en-CA",
      headingHtml: `You've been enrolled!`,
      beforeHeadingHtml: `
<div style="margin-bottom:12px;background-color:#0F172A;color:#FFFFFF;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">🎓</div>
`,
      bodyHtml: `
<p style="margin:0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${escapeHtml(orgName)} ${us ? "has enrolled you in Echelon Institute for US operator exam preparation." : "has given you full access to Echelon Institute."}</p>

<!-- Enrollment summary -->
<div style="padding:18px 22px;margin-bottom:28px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;border:1px solid #E2E8F0;border-radius:6px;">
<p style="margin:0 0 4px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">Enrollment Confirmed</p>
<p style="margin:0 0 4px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${escapeHtml(courseLabel)}</p>
<p style="margin:0 0 4px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Enrolled by: ${escapeHtml(orgName)}</p>
<p style="margin:0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Your access covers the course(s) listed above for the duration of your team plan.</p>
</div>
<!-- CTA -->
<div style="margin-bottom:28px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
<a href="${loginUrl}" style="display:inline-block;vertical-align:middle;box-sizing:border-box;max-width:100%;min-height:50px;padding:13px 24px;background-color:#0F172A;color:#FFFFFF;border-radius:6px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;font-weight:700;text-align:center;text-decoration:none;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
                Sign In &amp; Start Studying →
              </a>
<p style="margin:12px 0 0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Use <strong style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${email}</strong> to sign in — no password needed, just a one-time code.</p>
</div>
${us ? "" : `<!-- What's included -->
<p style="margin:0 0 12px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">What's included in your subscription:</p>
<table bgcolor="#FFFFFF" border="0" cellpadding="0" cellspacing="0" role="presentation" style="margin-bottom:28px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;border-collapse:collapse;width:100%;max-width:100%;table-layout:fixed;" width="100%">
<tr bgcolor="#FFFFFF" style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
<td bgcolor="#FFFFFF" style="padding-right:12px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;display:block;width:100%;box-sizing:border-box;">
<ul style="margin:0;padding-left:18px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
<li style="margin-bottom:8px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Full practice question bank for your assigned course</li>
<li style="margin-bottom:8px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Timed mock exams with course-specific formats and timers</li>
<li style="margin-bottom:8px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">AI Tutor — step-by-step explanations</li>
<li style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Flashcard spaced-repetition system</li>
</ul>
</td>
<td bgcolor="#FFFFFF" style="padding-left:12px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;display:block;width:100%;box-sizing:border-box;">
<ul style="margin:0;padding-left:18px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
<li style="margin-bottom:8px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Module-by-module performance tracking</li>
<li style="margin-bottom:8px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Formula sheets with worked examples</li>
<li style="margin-bottom:8px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Process guides and study notes</li>
<li style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Exam date reminders and readiness score</li>
</ul>
</td>
</tr>
</table>
`}
<!-- Privacy note -->
<div style="padding:14px 18px;margin-bottom:28px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;border:1px solid #E2E8F0;border-radius:6px;">
<p style="margin:0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
<strong style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">Your privacy:</strong> ${escapeHtml(privacyNote)}
              </p>
</div>
<!-- Footer -->
`,
      footerHtml: `
<p style="margin:0 0 6px;background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Questions? Reply to this email or reach us at</p>
<p style="margin:0 0 6px;background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;"><a href="mailto:abello@echeloninstitute.ca" style="background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;text-decoration:underline;">abello@echeloninstitute.ca</a></p>
<p style="margin:12px 0 0;background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Echelon Institute · ${us ? "US water and wastewater operator exam preparation" : "Canada's AI-powered exam prep for water &amp; wastewater operators"}</p>
              ${unsubscribeUrl ? `<p style="margin:10px 0 0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;"><a href="${unsubscribeUrl}" style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;text-decoration:underline;">Unsubscribe from reminder emails</a></p>` : ""}

`,
      titleHtml: `Echelon Institute`
    }),
  };

  // FIX 4: Add List-Unsubscribe header for email clients that show a native unsubscribe button
  if (unsubscribeUrl) {
    (mail as any).headers = { "List-Unsubscribe": `<${unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" };
  }

  const info = await transporter.sendMail(mail);
  if (!ENV.smtpHost) {
    console.log("[Team Enrollment Email] Preview URL:", nodemailer.getTestMessageUrl(info));
  } else {
    console.log(`[Team Enrollment Email] Sent to ${email.replace(/(^.{3}).+@/, '$1***@')} from org ${orgName}`);
  }
}

export interface CoursePassInvitationEmailPayload {
  email: string;
  orgName: string;
  courseName: string;
  termMonths: number;
  claimUrl: string;
  activationDeadline: Date;
}

export async function sendCoursePassInvitationEmail(
  payload: CoursePassInvitationEmailPayload,
): Promise<void> {
  const { email, orgName, courseName, termMonths, claimUrl, activationDeadline } = payload;
  const transporter = await getTransporter();
  const deadline = activationDeadline.toLocaleDateString("en-CA", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });

  const info = await transporter.sendMail({
    from: `"Echelon Institute" <${ENV.smtpUser || "no-reply@echeloninstitute.ca"}>`,
    to: email,
    subject: `${orgName} invited you to ${courseName} on Echelon`,
    text: [
      `${orgName} has assigned you a ${termMonths}-month Echelon Course Pass for ${courseName}.`,
      "",
      "Claim the pass using your work email, then choose Activate Course when you are ready to begin studying.",
      `Claim your Course Pass: ${claimUrl}`,
      "",
      `Activate by ${deadline}. Your ${termMonths}-month access period begins only when you activate.`,
      "",
      "Questions? Reply to this email or contact abello@echeloninstitute.ca.",
    ].join("\n"),
    html: renderEchelonEmail({
      headingHtml: `Your Course Pass is ready`,
      beforeHeadingHtml: `
<p style="margin:0 0 8px;background-color:#0F172A;color:#FFFFFF;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">ECHELON INSTITUTE</p>
`,
      bodyHtml: `
<p style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;"><strong style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${orgName}</strong> assigned you a <strong style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${termMonths}-month</strong> Course Pass for <strong style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${courseName}</strong>.</p>
<p style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Claim it with this work email, then activate only when you are ready to start. Your access period begins at activation.</p>
<p style="margin:28px 0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;"><a href="${claimUrl}" style="display:inline-block;vertical-align:middle;box-sizing:border-box;max-width:100%;min-height:50px;padding:13px 24px;background-color:#0F172A;color:#FFFFFF;border-radius:6px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;font-weight:700;text-align:center;text-decoration:none;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Claim Course Pass</a></p>
`,
      footerHtml: `<p style="background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Activate by ${deadline}. If the button does not work, paste this URL into your browser:<br style="background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;"/><a href="${claimUrl}" style="background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;text-decoration:underline;">${claimUrl}</a></p>
`,
      titleHtml: `Echelon Institute`
    }),
  });

  if (!ENV.smtpHost) {
    console.log("[Course Pass Invitation] Preview URL:", nodemailer.getTestMessageUrl(info));
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// FIX 13: Dedicated study reminder email — separate from enrollment email
// ─────────────────────────────────────────────────────────────────────────────

export interface OperatorStudyReminderPayload {
  email: string;
  orgName: string;
  managerEmail: string;
  loginUrl: string;
  courseName?: string;
  daysUntilExam?: number | null;
  unsubscribeUrl?: string;
}

/**
 * Sends a study reminder email to an operator. Distinct from the enrollment
 * email — uses motivational copy focused on exam prep, not onboarding.
 * Called from sendOperatorReminder() and sendBulkReminders() in orgRouter.ts.
 */
export async function sendOperatorStudyReminderEmail(
  payload: OperatorStudyReminderPayload
): Promise<void> {
  const { email, orgName, managerEmail, loginUrl, courseName, daysUntilExam, unsubscribeUrl } = payload;
  const courseLabel = courseName ?? "your certification exam prep";
  const urgencyLine = daysUntilExam !== null && daysUntilExam !== undefined
    ? daysUntilExam <= 7
      ? `⚠️ Your exam is in ${daysUntilExam} day${daysUntilExam === 1 ? "" : "s"}. Every practice session counts.`
      : daysUntilExam <= 14
        ? `Your exam is coming up in ${daysUntilExam} days — now is the time to push hard.`
        : `You have ${daysUntilExam} days until your exam. Keep your momentum going.`
    : "Your manager wants to make sure you're on track for your upcoming exam.";

  let transporter: Transporter;
  if (ENV.smtpHost && ENV.smtpUser && ENV.smtpPass) {
    transporter = createTransporter();
  } else if (!ENV.isProduction) {
    const testAccount = await nodemailer.createTestAccount();
    transporter = nodemailer.createTransport({
      host: "smtp.ethereal.email",
      port: 587,
      secure: false,
      auth: { user: testAccount.user, pass: testAccount.pass },
    });
  } else {
    // Callers stamp a reminder as sent only after this promise resolves.
    throw new Error("Study reminder email unavailable: SMTP is not configured");
  }

  const mail: SendMailOptions = {
    from: `"Echelon Institute" <${ENV.smtpUser ?? "noreply@echeloninstitute.ca"}>`,
    to: email,
    subject: `📚 Study reminder from ${safeEmailHeader(orgName)} — keep up the great work`,
    text: `Hi,\n\n${urgencyLine}\n\nYour organization (${orgName}) has enrolled you in ${courseLabel} through Echelon Institute. Log in to continue your practice:\n\n${loginUrl}\n\nIf you have questions, contact your manager at ${managerEmail}.\n\n${unsubscribeUrl ? `To stop receiving these reminders: ${unsubscribeUrl}` : ""}`,
    html: renderEchelonEmail({
      lang: loginUrl === SITE_ORIGINS.US + "/login" ? "en-US" : "en-CA",
      headingHtml: `📚 Time to study`,
      beforeHeadingHtml: `
`,
      bodyHtml: `
<div style="margin-top:6px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Echelon Institute — Exam Prep Reminder</div>

<p style="margin:0 0 16px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${escapeEmailHtml(urgencyLine)}</p>
<p style="margin:0 0 16px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
<strong style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${escapeEmailHtml(orgName)}</strong> has enrolled you in <strong style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${escapeEmailHtml(courseLabel)}</strong> through Echelon Institute.
            Log in to pick up where you left off — your progress is saved.
          </p>
<div style="margin:28px 0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
<a href="${safeEmailUrl(loginUrl)}" style="display:inline-block;vertical-align:middle;box-sizing:border-box;max-width:100%;min-height:50px;padding:13px 24px;background-color:#0F172A;color:#FFFFFF;border-radius:6px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;font-weight:700;text-align:center;text-decoration:none;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
              Continue Studying →
            </a>
</div>
<p style="margin:0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
            Questions? Contact your manager at <a href="mailto:${escapeEmailHtml(managerEmail)}" style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;text-decoration:underline;">${escapeEmailHtml(managerEmail)}</a>.
          </p>

`,
      footerHtml: `<p style="margin:0;background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
            Echelon Institute · Water &amp; Wastewater Operator Exam Prep
            ${unsubscribeUrl ? `<br style="background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;"/><a href="${safeEmailUrl(unsubscribeUrl)}" style="background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;text-decoration:underline;">Unsubscribe from reminders</a>` : ""}
          </p>
`,
      titleHtml: `Study Reminder`
    }),
  };

  if (unsubscribeUrl) {
    (mail as any).headers = {
      "List-Unsubscribe": `<${unsubscribeUrl}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    };
  }

  const info = await transporter.sendMail(mail);
  const accepted = Array.isArray(info.accepted) ? info.accepted : [];
  if (!accepted.some((recipient: string | { address?: string }) =>
    (typeof recipient === "string" ? recipient : recipient.address ?? "").toLowerCase() === email.toLowerCase()
  )) {
    throw new Error("Study reminder email was not accepted by the mail server");
  }
  if (!ENV.smtpHost) {
    console.log("[Study Reminder Email] Preview URL:", nodemailer.getTestMessageUrl(info));
  } else {
    console.log(`[Study Reminder Email] Sent to ${email.replace(/(^.{3}).+@/, '$1***@')} from org ${orgName}`);
  }
}


// ─── Email OTP ──────────────────────────────────────────────────────────────

export interface OtpEmailPayload {
  purpose?: "individual-offer" | "us-team-checkout";
  email: string;
  code: string;
  expiresInMinutes: number;
  /** The visitor's site language when they asked for the code. */
  locale?: "en" | "fr";
}

/**
 * Send the six-digit code with instructions for the flow that issued it.
 */
export async function sendOtpEmail(payload: OtpEmailPayload): Promise<void> {
  const { email, code, expiresInMinutes } = payload;
  const fr = payload.locale === "fr";
  const team = payload.purpose === "us-team-checkout";
  const teamPrompt = "Enter this code on the US Teams checkout page.";
  const teamScope = "This confirms your manager email only. It does not sign you in or make a payment.";
  const offer = payload.purpose === "individual-offer";
  const L = (english: string, french: string) => fr ? french : english;

  let transporter: Transporter;
  if (ENV.smtpHost && ENV.smtpUser && ENV.smtpPass) {
    transporter = createTransporter();
  } else if (!ENV.isProduction) {
    const testAccount = await nodemailer.createTestAccount();
    transporter = nodemailer.createTransport({
      host: "smtp.ethereal.email",
      port: 587,
      secure: false,
      auth: { user: testAccount.user, pass: testAccount.pass },
    });
  } else {
    console.error("[email] SMTP not configured in production — cannot send OTP.");
    throw new Error("Email service not configured");
  }

  // Format code with a space in the middle for readability: 123 456
  const displayCode = team ? code : `${code.slice(0, 3)} ${code.slice(3)}`;

  const mail = {
    from: `"Echelon Institute" <${ENV.smtpUser || "no-reply@echeloninstitute.ca"}>`,
    to: email,
    subject: team ? "Confirm your manager email for Echelon Teams" : offer ? L("Confirm your email for the Echelon discount", "Confirmez votre courriel pour le rabais Echelon") : fr ? `Votre code de connexion Echelon Institute : ${displayCode}` : `Your Echelon Institute login code: ${displayCode}`,
    text: [
      L(`Hi there,`, `Bonjour,`),
      ``,
      team ? teamPrompt : offer ? L("Your one-time Echelon discount code", "Votre code de vérification du rabais Echelon") : L(`Your one-time login code for Echelon Institute is:`, `Votre code de connexion à usage unique pour Echelon Institute est :`),
      ``,
      `  ${displayCode}`,
      ``,
      team ? `${teamScope} The code expires in ${expiresInMinutes} minutes.` : offer ? L(`Enter this code on the offer page within ${expiresInMinutes} minutes.`, `Saisissez ce code sur la page de l’offre dans les ${expiresInMinutes} minutes.`) : L(`Enter this code on the login page. It expires in ${expiresInMinutes} minutes.`, `Entrez ce code sur la page de connexion. Il expire dans ${expiresInMinutes} minutes.`),
      ``,
      L(`If you didn't request this, you can safely ignore this email.`, `Si vous n'avez pas fait cette demande, vous pouvez ignorer ce courriel.`),
      ``,
      L(`- The Echelon Institute Team`, `- L'équipe d'Echelon Institute`),
    ].join("\n"),
    html: renderEchelonEmail({
      headingHtml: team ? "Confirm your manager email" : offer ? L("Verify your email", "Confirmez votre courriel") : L(`Your Login Code`, `Votre code de connexion`),
      beforeHeadingHtml: `
<div style="margin-bottom:12px;background-color:#0F172A;color:#FFFFFF;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">🔑</div>
`,
      bodyHtml: `
<p style="margin:0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${team ? teamPrompt : offer ? L("Enter this code on the Echelon offer page.", "Saisissez ce code sur la page de l’offre Echelon.") : L("Enter this code to access your courses.", "Entrez ce code pour accéder à vos cours.")}</p>

<p style="margin:0 0 24px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
              ${team ? teamScope : offer ? L("This code only verifies your email for an individual exam pass discount.", "Ce code sert uniquement à confirmer votre courriel pour un rabais sur un accès individuel.") : L("Use the code below to sign in to Echelon Institute. No password needed.", "Utilisez le code ci-dessous pour vous connecter à Echelon Institute. Aucun mot de passe requis.")}
            </p>
<div style="padding:24px;margin:0 auto 24px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;border:1px solid #E2E8F0;border-radius:6px;">
<span style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-family:'Courier New',Courier,monospace;font-size:32px;line-height:40px;letter-spacing:1px;font-weight:700;white-space:nowrap;">${displayCode}</span>
</div>
<p style="margin:0 0 8px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
              ${L("This code expires in", "Ce code expire dans")} <strong style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${expiresInMinutes} minutes</strong> ${L("and can only be used once.", "et ne peut être utilisé qu'une seule fois.")}
            </p>
`,
      footerHtml: `
<p style="margin:0;background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
                ${L("If you didn't request this code, you can safely ignore this email.", "Si vous n'avez pas demandé ce code, vous pouvez ignorer ce courriel.")}
              </p>

`,
      titleHtml: `Echelon Institute`,
      lang: team ? "en-US" : fr ? "fr-CA" : "en-CA",
    }),
  };

  const info = await transporter.sendMail(mail);
  if (!ENV.smtpHost) {
    console.log("[OTP Email] Preview URL:", nodemailer.getTestMessageUrl(info));
  } else {
    console.log(`[OTP Email] Sent to ${email.replace(/(^.{3}).+@/, "$1***@")}`);
  }
}

// ─── Manager onboarding email (sent immediately after org provisioning) ────────

export interface ManagerOnboardingEmailPayload {
  managerEmail: string;
  orgName: string;
  seats: number;
  tierLabel: string;
  dashboardUrl: string;
}

export async function sendManagerOnboardingEmail(payload: ManagerOnboardingEmailPayload): Promise<void> {
  const { managerEmail, orgName, seats, tierLabel, dashboardUrl } = payload;
  const transporter = await getTransporter();
  const info2 = await transporter.sendMail({
    from: `"Echelon Institute" <${ENV.smtpUser ?? "noreply@echeloninstitute.ca"}>`,
    to: managerEmail,
    subject: `Your ${orgName} team plan is ready - Echelon Institute`,
    text: [
      `Hi,`,
      ``,
      `Your ${orgName} team plan on Echelon Institute is ready.`,
      ``,
      `Plan: ${tierLabel} | ${seats} operator licence${seats === 1 ? "" : "s"}`,
      ``,
      `How to sign in:`,
      `  1. Use this email address (${managerEmail}) - the one you used at checkout.`,
      `  2. Echelon will send you a six-digit verification code. No password needed.`,
      `  3. From the Team Dashboard, invite operators and assign courses.`,
      ``,
      `Your manager account does not consume an operator licence.`,
      ``,
      `Open Team Dashboard: ${dashboardUrl}`,
      ``,
      `Questions? Reply to this email or reach us at abello@echeloninstitute.ca`,
      ``,
      `-- The Echelon Institute Team`,
    ].join("\n"),
    html: renderEchelonEmail({
      lang: dashboardUrl.startsWith("https://echelonpass.com/") ? "en-US" : "en-CA",
      headingHtml: `Your team plan is ready`,
      beforeHeadingHtml: ``,
      bodyHtml: `<p style="margin:0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${orgName}</p><div style="padding:18px 22px;margin-bottom:24px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;border:1px solid #E2E8F0;border-radius:6px;"><p style="margin:0 0 4px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">Plan Summary</p><p style="margin:0 0 4px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${orgName}</p><p style="margin:0 0 4px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${tierLabel} · ${seats} operator licence${seats === 1 ? "" : "s"}</p><p style="margin:0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Your manager account does not consume an operator licence.</p></div><ol style="margin:0 0 24px;padding-left:20px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;"><li style="margin-bottom:8px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Use <strong style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${managerEmail}</strong> to sign in.</li><li style="margin-bottom:8px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Echelon will send you a six-digit verification code. No password needed.</li><li style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">From the Team Dashboard, invite operators and assign courses.</li></ol><div style="margin-bottom:24px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;"><a href="${dashboardUrl}" style="display:inline-block;vertical-align:middle;box-sizing:border-box;max-width:100%;min-height:50px;padding:13px 24px;background-color:#0F172A;color:#FFFFFF;border-radius:6px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;font-weight:700;text-align:center;text-decoration:none;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Open Team Dashboard</a></div>`,
      footerHtml: `<p style="margin:0;background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Questions? <a href="mailto:abello@echeloninstitute.ca" style="background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;text-decoration:underline;">abello@echeloninstitute.ca</a></p>`,
      titleHtml: `Echelon Institute`
    }),
  });
  if (!ENV.smtpHost) {
    console.log("[Manager Onboarding Email] Preview URL:", nodemailer.getTestMessageUrl(info2));
  } else {
    console.log(`[Manager Onboarding Email] Sent to ${managerEmail.replace(/(^.{3}).+@/, "$1***@")}`);
  }
}

// ─── Org payment confirmation email (invoice.payment_succeeded) ────────────────

export interface OrgPaymentEmailCopy {
  subject: string;
  headline: string;
  body: string;
  summaryLabel: string;
  periodLabel: string;
}

export function buildOrgPaymentEmailCopy(
  billingReason: string | null | undefined,
  orgName: string,
): OrgPaymentEmailCopy {
  if (billingReason === "subscription_create") {
    return {
      subject: `Payment confirmed - ${orgName} team plan is active`,
      headline: "Your team plan is active",
      body: `Your ${orgName} team plan is now active.`,
      summaryLabel: "Activation Summary",
      periodLabel: "Next renewal",
    };
  }

  if (billingReason === "subscription_cycle") {
    return {
      subject: `Payment confirmed - ${orgName} team plan renewed`,
      headline: "Team plan renewed",
      body: `Your ${orgName} team plan has been renewed.`,
      summaryLabel: "Renewal Summary",
      periodLabel: "Next renewal",
    };
  }

  return {
    subject: `Payment confirmed - ${orgName} team plan`,
    headline: "Payment received",
    body: `We received a payment for your ${orgName} team plan.`,
    summaryLabel: "Payment Summary",
    periodLabel: "Current term ends",
  };
}

export interface OrgPaymentConfirmationEmailPayload {
  managerEmail: string;
  orgName: string;
  seats: number;
  tierLabel: string;
  amountFormatted: string;
  periodEnd: Date;
  hostedInvoiceUrl?: string | null;
  invoicePdfUrl?: string | null;
  /** Stripe billing_reason: 'subscription_create' | 'subscription_cycle' | other */
  billingReason?: string | null;
}

  export async function sendOrgPaymentConfirmationEmail(payload: OrgPaymentConfirmationEmailPayload): Promise<void> {
  const { managerEmail, orgName, seats, tierLabel, amountFormatted, periodEnd, hostedInvoiceUrl, invoicePdfUrl, billingReason } = payload;
  const transporter = await getTransporter();
  const locale = amountFormatted.startsWith("US$") ? "en-US" : "en-CA";
  const periodEndStr = periodEnd.toLocaleDateString(locale, { year: "numeric", month: "long", day: "numeric" });
  const copy = buildOrgPaymentEmailCopy(billingReason, orgName);
  await transporter.sendMail({
    from: `"Echelon Institute" <${ENV.smtpUser ?? "noreply@echeloninstitute.ca"}>`,
    to: managerEmail,
    subject: copy.subject,
    text: [
      `Hi,`,
      ``,
      copy.body,
      ``,
      `Plan: ${tierLabel} | ${seats} operator licence${seats === 1 ? "" : "s"}`,
      `Amount charged: ${amountFormatted}`,
      `${copy.periodLabel}: ${periodEndStr}`,
      ``,
      `Stripe has sent the payment receipt to ${managerEmail}.`,
      hostedInvoiceUrl ? `View your paid invoice: ${hostedInvoiceUrl}` : null,
      invoicePdfUrl ? `Download the invoice PDF: ${invoicePdfUrl}` : null,
      ``,
      `Questions? Reply to this email or reach us at abello@echeloninstitute.ca`,
      ``,
      `-- The Echelon Institute Team`,
    ].filter((line): line is string => line !== null).join("\n"),
    html: renderEchelonEmail({
      lang: locale,
      headingHtml: `Payment confirmed`,
      beforeHeadingHtml: ``,
      bodyHtml: `<p style="margin:0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${copy.headline} — ${orgName}</p><div style="padding:18px 22px;margin-bottom:24px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;border:1px solid #E2E8F0;border-radius:6px;"><p style="margin:0 0 4px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${copy.summaryLabel}</p><p style="margin:0 0 4px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${orgName}</p><p style="margin:0 0 4px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${tierLabel} · ${seats} operator licence${seats === 1 ? "" : "s"}</p><p style="margin:0 0 4px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Amount: <strong style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${amountFormatted}</strong></p><p style="margin:0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${copy.periodLabel}: ${periodEndStr}</p></div><p style="margin:0 0 18px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Stripe is sending the payment receipt to <strong style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${managerEmail}</strong>. Your paid invoice is available below.</p>${hostedInvoiceUrl || invoicePdfUrl ? `<div style="margin-bottom:24px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${hostedInvoiceUrl ? `<a href="${hostedInvoiceUrl}" style="display:inline-block;vertical-align:middle;box-sizing:border-box;max-width:100%;min-height:50px;padding:13px 24px;background-color:#0F172A;color:#FFFFFF;border-radius:6px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;font-weight:700;text-align:center;text-decoration:none;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">View Paid Invoice</a>` : ""}${invoicePdfUrl ? `<a href="${invoicePdfUrl}" style="display:inline-block;vertical-align:middle;box-sizing:border-box;max-width:100%;min-height:50px;padding:13px 24px;background-color:#0F172A;color:#FFFFFF;border-radius:6px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;font-weight:700;text-align:center;text-decoration:none;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Download Invoice PDF</a>` : ""}</div>` : `<p style="margin-bottom:24px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">The invoice link will also be available in your Stripe billing email.</p>`}`,
      footerHtml: `<p style="margin:0;background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Questions? <a href="mailto:abello@echeloninstitute.ca" style="background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;text-decoration:underline;">abello@echeloninstitute.ca</a></p>`,
      titleHtml: `Echelon Institute`
    }),
  });
  console.log(`[Org Payment Confirmation Email] Sent to ${managerEmail.replace(/(^.{3}).+@/, "$1***@")}`);
}

export interface CertificateExpiryEmailPayload {
  /** Recipient: an organization manager or the operator themself. */
  email: string;
  orgName: string;
  operatorName: string;
  certificateLabel: string; // e.g. 'Class 2 Water Treatment'
  certificateNumber: string;
  expiresAt: Date;
  /** 90 | 60 | 30 | 7 | 0 — days remaining at send time; 0 means it expires today. */
  thresholdDays: number;
  /** True when the recipient is the operator (vs a manager of the org). */
  isOperator: boolean;
  /** Link to the Echelon course that prepares for renewal of this certificate. */
  courseUrl?: string;
  /** Link to the manager dashboard / account page where the record lives. */
  dashboardUrl: string;
}

/**
 * Sends one licence-expiry threshold alert. Called only by the certificate
 * expiry alert job (server/jobs/certificateExpiryAlerts.ts), which logs each
 * successful send in certificate_alerts so a threshold never emails twice.
 */
function escapeEmailHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch] ?? ch));
}
function safeEmailHeader(value: string): string { return value.replace(/[\r\n]/g, " ").trim(); }
function safeEmailUrl(value: string): string {
  const url = new URL(value);
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Unsafe certificate email URL");
  return escapeEmailHtml(url.toString());
}

export async function sendCertificateExpiryEmail(payload: CertificateExpiryEmailPayload): Promise<void> {
  const { email, orgName, operatorName, certificateLabel, certificateNumber, expiresAt, thresholdDays, isOperator, courseUrl, dashboardUrl } = payload;
  const transporter = await getTransporter();
  const safeOrgName = escapeEmailHtml(orgName);
  const safeOperatorName = escapeEmailHtml(operatorName);
  const safeCertificateLabel = escapeEmailHtml(certificateLabel);
  const safeCertificateNumber = escapeEmailHtml(certificateNumber);
  const safeCourseUrl = courseUrl ? safeEmailUrl(courseUrl) : undefined;
  const safeDashboardUrl = safeEmailUrl(dashboardUrl);
  const expiryStr = expiresAt.toLocaleDateString("en-CA", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
  const when = thresholdDays === 0
    ? "expires today"
    : `expires in ${thresholdDays} day${thresholdDays === 1 ? "" : "s"}`;
  const subject = thresholdDays === 0
    ? `Certificate expires today: ${safeEmailHeader(operatorName)} — ${safeEmailHeader(certificateLabel)}`
    : `Certificate ${when}: ${safeEmailHeader(operatorName)} — ${safeEmailHeader(certificateLabel)}`;
  const lead = isOperator
    ? `Your ${safeCertificateLabel} certificate (No. ${safeCertificateNumber}) ${when} — ${expiryStr}.`
    : `${safeOperatorName}'s ${safeCertificateLabel} certificate (No. ${safeCertificateNumber}) ${when} — ${expiryStr}.`;
  await transporter.sendMail({
    from: `"Echelon Institute" <${ENV.smtpUser ?? "noreply@echeloninstitute.ca"}>`,
    to: email,
    subject,
    text: [
      `Hi,`,
      ``,
      lead,
      ``,
      `An operator working on an expired certificate is a compliance risk for ${safeOrgName}. Renewal applications take time, so ${isOperator ? "now is the time to start yours" : "now is the time to start the renewal"}.`,
      ``,
      courseUrl ? `Prepare for renewal with the matching Echelon course: ${safeCourseUrl}` : null,
      `View the certificate register: ${safeDashboardUrl}`,
      ``,
      `Questions? Reply to this email or reach us at abello@echeloninstitute.ca`,
      ``,
      `-- The Echelon Institute Team`,
    ].filter((line): line is string => line !== null).join("\n"),
    html: renderEchelonEmail({
      headingHtml: `Certificate ${thresholdDays === 0 ? "expires today" : `expiring in ${thresholdDays} days`}`,
      beforeHeadingHtml: ``,
      bodyHtml: `<p style="margin:0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${safeOrgName}</p><div style="padding:18px 22px;margin-bottom:24px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;border:1px solid #E2E8F0;border-radius:6px;"><p style="margin:0 0 4px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${safeOperatorName}</p><p style="margin:0 0 4px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${safeCertificateLabel} · No. ${safeCertificateNumber}</p><p style="margin:0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Expiry date: <strong style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${expiryStr}</strong></p></div><p style="margin:0 0 18px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">An operator working on an expired certificate is a compliance risk. Renewal applications take time, so now is the time to start.</p><div style="margin-bottom:24px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;"><a href="${safeDashboardUrl}" style="display:inline-block;vertical-align:middle;box-sizing:border-box;max-width:100%;min-height:50px;padding:13px 24px;background-color:#0F172A;color:#FFFFFF;border-radius:6px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;font-weight:700;text-align:center;text-decoration:none;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">View Certificate Register</a>${courseUrl ? `<a href="${safeCourseUrl}" style="display:inline-block;vertical-align:middle;box-sizing:border-box;max-width:100%;min-height:50px;padding:13px 24px;background-color:#0F172A;color:#FFFFFF;border-radius:6px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;font-weight:700;text-align:center;text-decoration:none;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Prepare for Renewal</a>` : ""}</div>`,
      footerHtml: `<p style="margin:0;background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Questions? <a href="mailto:abello@echeloninstitute.ca" style="background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;text-decoration:underline;">abello@echeloninstitute.ca</a></p>`,
      titleHtml: `Echelon Institute`
    }),
  });
  console.log(`[Certificate Expiry Email] Sent to ${email.replace(/(^.{3}).+@/, "$1***@")} (threshold ${thresholdDays}d, cert ${safeCertificateNumber})`);
}

/** Transactional only. No question text, answer key, capability or marketing. */
export async function sendRecruitmentInvitationEmail(payload: {
  email: string; assignmentId: string; organization: string; deadline: number;
}): Promise<void> {
  const link = SITE_ORIGINS.CA + "/recruitment/" + encodeURIComponent(payload.assignmentId);
  const deadline = new Date(payload.deadline).toUTCString();
  const organization = payload.organization.replace(/[\r\n]+/g, " ").trim();
  const notice = "Sign in with the email address that received this invitation. You can review the instructions and privacy notice before starting. If you already started, the original timer continues.";
  const footer = "If you were not expecting this assessment, you can ignore this message.";
  const message = organization + " has invited you to an operator assessment on Echelon Institute.";
  const info = await createTransporter().sendMail({
    from: `"Echelon Institute" <${ENV.smtpUser}>`,
    to: { name: "", address: payload.email },
    subject: "Your operator assessment invitation",
    text: [message, "Complete by " + deadline, notice, link, footer].join("\n\n"),
    html: renderEchelonEmail({
      headingHtml: "Your operator assessment",
      bodyHtml: `<p>${escapeHtml(message)}</p><p><strong>Complete by ${deadline}</strong></p>
        <p>${notice}</p><p><a href="${link}">Open assessment instructions</a></p>`,
      footerHtml: footer,
    }),
  });
  if (!Array.isArray(info.accepted) || info.accepted.length !== 1) {
    throw new Error("Assessment email acceptance unconfirmed.");
  }
}

import { MAILING_ADDRESS, renderEchelonEmail } from "./emailDesign";
import nodemailer, { type Transporter } from "nodemailer";
import { ENV } from "./_core/env";

/**
 * Email sent to a manager who configured a team order and never completed
 * payment.
 *
 * The tone matters here. This person works at a municipal water utility and is
 * almost certainly blocked by procurement mechanics rather than by doubt: a
 * purchase order is required, a corporate card was declined, or a supervisor
 * must approve. A discount would be the wrong answer and would cheapen the
 * product. A short, direct offer to solve the blocker is the right one.
 *
 * There is no second email. One honest follow-up from a real person respects
 * a working manager's inbox. A drip sequence would not.
 */
export interface AbandonedTeamOrderEmailPayload {
  managerEmail: string;
  organizationName: string;
  totalLicences: number;
  subtotalCents: number;
  courseNames: string[];
}

function createTransporter(): Transporter {
  return nodemailer.createTransport({
    host: ENV.smtpHost,
    port: Number(ENV.smtpPort ?? 587),
    secure: Number(ENV.smtpPort ?? 587) === 465,
    auth: { user: ENV.smtpUser, pass: ENV.smtpPass },
    disableFileAccess: true,
    disableUrlAccess: true,
  });
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Builds the single sentence naming what the manager was buying. Kept pure so
 * the wording is testable without sending mail.
 */
export function buildOrderSummary(input: {
  totalLicences: number;
  courseNames: string[];
}): string {
  const seats = input.totalLicences === 1 ? "1 licence" : `${input.totalLicences} licences`;
  if (input.courseNames.length === 0) return seats;
  if (input.courseNames.length === 1) return `${seats} for ${input.courseNames[0]}`;
  const last = input.courseNames[input.courseNames.length - 1];
  const rest = input.courseNames.slice(0, -1).join(", ");
  return `${seats} across ${rest} and ${last}`;
}

export async function sendAbandonedTeamOrderEmail(
  payload: AbandonedTeamOrderEmailPayload,
): Promise<void> {
  const { managerEmail, organizationName, totalLicences, subtotalCents, courseNames } = payload;

  if (!ENV.smtpHost || !ENV.smtpUser || !ENV.smtpPass) {
    throw new Error("SMTP not configured; recovery email was not sent.");
  }

  const summary = buildOrderSummary({ totalLicences, courseNames });
  const amount = `CA$${(subtotalCents / 100).toFixed(2)}`;
  const safeOrg = escapeHtml(organizationName);
  const safeSummary = escapeHtml(summary);

  const textBody = [
    `Hi,`,
    ``,
    `You set up ${summary} for ${organizationName} on Echelon Institute (${amount}) but the order did not go through.`,
    ``,
    `If a purchase order, invoice or quote would make this easier, reply to this email and we will issue one. We work with municipal and utility procurement regularly and can match whatever your finance team needs.`,
    ``,
    `If you would rather just finish the order, start it again here:`,
    `https://echeloninstitute.ca/teams`,
    ``,
    `Happy to answer any questions about course coverage or how licence assignment works for your operators.`,
    ``,
    `Ayoola Bello`,
    `Echelon Institute`,
    `https://echeloninstitute.ca`,
    MAILING_ADDRESS,
  ].join("\n");

  const transporter = createTransporter();
  await transporter.sendMail({
    from: `"Echelon Institute" <${ENV.smtpUser || "no-reply@echeloninstitute.ca"}>`,
    to: managerEmail,
    replyTo: "abello@echeloninstitute.ca",
    subject: `Your ${organizationName} licence order`,
    text: textBody,
    html: renderEchelonEmail({
      headingHtml: `Your ${safeOrg} licence order`,
      beforeHeadingHtml: ``,
      bodyHtml: `
<p style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Hi,</p>
<p style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
          You set up <strong style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${safeSummary}</strong> for ${safeOrg} on Echelon Institute
          (${escapeHtml(amount)}) but the order did not go through.
        </p>
<p style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
          If a purchase order, invoice or quote would make this easier, reply to this email and
          we will issue one. We work with municipal and utility procurement regularly and can
          match whatever your finance team needs.
        </p>
<p style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
          If you would rather just finish the order,
          <a href="https://echeloninstitute.ca/teams" style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;text-decoration:underline;">start it again here</a>.
        </p>
<p style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
          Happy to answer any questions about course coverage or how licence assignment works
          for your operators.
        </p>
<p style="margin-bottom:4px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Ayoola Bello</p>
`,
      footerHtml: `<p style="margin-top:0;background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
          Echelon Institute ·
          <a href="https://echeloninstitute.ca" style="background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;text-decoration:underline;">echeloninstitute.ca</a>
</p>
`,
      titleHtml: `Echelon Institute`
    }),
  });

  console.log(
    `[team-recovery] Sent to ${managerEmail.replace(/(^.{3}).+@/, "$1***@")} for ${organizationName}`,
  );
}

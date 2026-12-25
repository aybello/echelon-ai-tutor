import { leadEmailSite } from "./leadCourse";
import { MAILING_ADDRESS } from "./emailDesign";
import nodemailer, { type Transporter } from "nodemailer";
import { ENV } from "./_core/env";

/**
 * Bounded follow-up emails for captured quiz-gate leads.
 *
 * Why this exists: leads captured at the quiz gate received exactly one study
 * plan email at the moment of capture and were never contacted again. A single
 * email at a single moment converts only the people who were already about to
 * buy. These two follow-ups give the lead a reason to come back while the exam
 * still matters to them, then stop.
 *
 * Deliberate limits:
 * - Exactly two follow-ups, then permanent silence. No open-ended drip.
 * - Every email carries a one-click unsubscribe honoured before any send.
 * - Buyers are suppressed before sending, so nobody is marketed a course they
 *   already own.
 */
export interface LeadFollowUpEmailPayload {
  email: string;
  /** 1 = first follow-up (day 3), 2 = final follow-up (day 10). */
  stage: 1 | 2;
  courseLabel: string;
  /** Absolute quiz URL when the course resolves; otherwise use the offer fallback. */
  courseUrl?: string;
  /** Absolute URL to the pricing page for the matching Exam Pass. */
  offerUrl: string;
  priceLabel?: string;
  /** Absolute one-click unsubscribe URL. Always present on follow-ups. */
  unsubscribeUrl: string;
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
 * Subject and body copy per stage. Pure and exported so the wording is
 * testable without sending mail.
 */
export function buildLeadFollowUpCopy(payload: {
  stage: 1 | 2;
  courseLabel: string;
  courseUrl?: string;
  priceLabel?: string;
}): { subject: string; paragraphs: string[]; cta: string } {
  const { stage, courseLabel, courseUrl, priceLabel } = payload;

  if (stage === 1) {
    return {
      subject: `How is your ${courseLabel} studying going?`,
      paragraphs: [
        `A few days ago you practised ${courseLabel} questions on Echelon Institute. Checking in: how is the studying going?`,
        `Most people who pass certification exams do it with short, regular practice rather than long cram sessions. Even ten questions today keeps the material fresh.`,
        courseUrl
          ? `Your free preview questions are still there whenever you want them.`
          : `You can view the available course access options whenever you are ready.`,
      ],
      cta: courseUrl ? "Keep practising" : "View course access",
    };
  }

  return {
    subject: `Your ${courseLabel} practice is still here`,
    paragraphs: [
      `This is the last note from us about your ${courseLabel} practice, so we wanted to make it count.`,
      `If your exam is coming up, the full Exam Pass gives you the complete question bank, a timed mock exam built to the real blueprint, and the AI Tutor on every question${priceLabel ? ` for ${priceLabel}` : ""} with 12 months of access.`,
      courseUrl
        ? `If the timing is not right, no problem. We will not email you about this again, and your free preview stays available whenever you need it.`
        : `If the timing is not right, no problem. We will not email you about this again.`,
    ],
    cta: courseUrl ? "See the full Exam Pass" : "View course access",
  };
}

/** The approved email layout, rendered without SMTP or database effects. */
export function buildLeadFollowUpHtml(payload: Omit<LeadFollowUpEmailPayload, "email">): string {
  const site = leadEmailSite(payload.offerUrl);
  const copy = buildLeadFollowUpCopy(payload);
  const ctaUrl = payload.stage === 1 ? payload.courseUrl ?? payload.offerUrl : payload.offerUrl;
  return `<!DOCTYPE html>
<html lang="${site.lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light only">
  <title>${escapeHtml(copy.subject)}</title>
  <style>
    table { border-collapse:collapse; border-spacing:0; mso-table-lspace:0pt; mso-table-rspace:0pt; }
    @media only screen and (max-width:600px) {
      .frame { padding-top:0 !important; padding-bottom:0 !important; }
      .inset { padding-left:22px !important; padding-right:22px !important; }
    }
  </style>
</head>
<body bgcolor="#F1F5F9" style="margin:0;padding:0;background-color:#F1F5F9;color:#1E293B;font-family:Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
  <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" bgcolor="#F1F5F9" style="width:100%;background-color:#F1F5F9;color:#1E293B;">
    <tr>
      <td class="frame" align="center" valign="top" bgcolor="#F1F5F9" style="padding:32px 0;background-color:#F1F5F9;color:#1E293B;">
        <!--[if mso]>
        <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="600" align="center" bgcolor="#FFFFFF" style="width:600px;background-color:#FFFFFF;color:#1E293B;"><tr><td>
        <![endif]-->
        <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" align="center" bgcolor="#FFFFFF" style="width:100%;max-width:600px;margin:0 auto;background-color:#FFFFFF;color:#1E293B;text-align:left;">
          <tr>
            <td class="inset" align="left" bgcolor="#FFFFFF" style="padding:12px 6.25%;background-color:#FFFFFF;color:#0F172A;">
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" bgcolor="#FFFFFF" style="background-color:#FFFFFF;color:#0F172A;">
                <tr>
                  <td valign="middle" bgcolor="#FFFFFF" style="padding:0;background-color:#FFFFFF;color:#0F172A;"><img src="https://echeloninstitute.ca/manus-storage/public/echelon-logo_fc908199.png" alt="" width="40" height="38" style="display:block;width:40px;height:38px;border:0;background-color:#FFFFFF;"></td>
                  <td valign="middle" bgcolor="#FFFFFF" style="padding:0 0 0 12px;background-color:#FFFFFF;color:#0F172A;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:24px;font-weight:600;letter-spacing:-0.2px;">Echelon Institute</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td class="inset" align="left" bgcolor="#0F172A" style="padding:25px 6.25% 27px;background-color:#0F172A;color:#FFFFFF;">
              <h1 style="margin:0;max-width:475px;background-color:#0F172A;color:#FFFFFF;font-family:Arial,Helvetica,sans-serif;font-size:27px;line-height:35px;font-weight:700;letter-spacing:-0.4px;">${escapeHtml(copy.subject)}</h1>
            </td>
          </tr>
          <tr>
            <td class="inset" align="left" bgcolor="#FFFFFF" style="padding:28px 6.25% 0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;font-weight:400;">
              ${copy.paragraphs.map((paragraph, index) =>
                `<p style="margin:${index === copy.paragraphs.length - 1 ? '0' : '0 0 18px'};color:#1E293B;font-size:17px;line-height:1.65;">${escapeHtml(paragraph)}</p>`
              ).join("\n              ")}
            </td>
          </tr>
          <tr>
            <td class="inset" align="left" bgcolor="#FFFFFF" style="padding:24px 6.25% 32px;background-color:#FFFFFF;color:#1E293B;">
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" bgcolor="#FFFFFF" style="border-collapse:separate;border-spacing:0;background-color:#FFFFFF;color:#0F172A;">
                <tr>
                  <td align="center" bgcolor="#0F172A" style="padding:0;background-color:#0F172A;color:#FFFFFF;border-radius:6px;">
                    <a href="${escapeHtml(ctaUrl)}" style="display:block;padding:13px 24px;background-color:#0F172A;color:#FFFFFF;border-radius:6px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;font-weight:700;text-align:center;text-decoration:none;">${escapeHtml(copy.cta)}</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td class="inset" align="left" bgcolor="#F8FAFC" style="padding:20px 6.25% 22px;border-top:1px solid #E2E8F0;background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;">
              <div style="margin:0 0 4px;color:#475569;font-size:14px;line-height:24px;">${escapeHtml(payload.courseLabel)} practice at Echelon Institute</div>
              <a href="${site.origin}" style="display:inline-block;margin-right:18px;background-color:#F8FAFC;color:#475569;font-size:14px;line-height:26px;text-decoration:underline;text-underline-offset:2px;">${site.hostname}</a>
              <a href="${escapeHtml(payload.unsubscribeUrl)}" style="display:inline-block;background-color:#F8FAFC;color:#475569;font-size:14px;line-height:26px;text-decoration:underline;text-underline-offset:2px;">Unsubscribe from these emails</a>
              <div style="margin:10px 0 0;color:#475569;font-size:14px;line-height:24px;">${MAILING_ADDRESS}</div>
            </td>
          </tr>
        </table>
        <!--[if mso]>
        </td></tr></table>
        <![endif]-->
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendLeadFollowUpEmail(
  payload: LeadFollowUpEmailPayload
): Promise<void> {
  const { email, stage, courseLabel, courseUrl, offerUrl, priceLabel, unsubscribeUrl } = payload;

  if (!ENV.smtpHost || !ENV.smtpUser || !ENV.smtpPass) {
    // The job treats a send failure as retryable; missing SMTP config must
    // surface as an error, not silently mark the lead as contacted.
    throw new Error("SMTP not configured for lead follow-ups");
  }

  const copy = buildLeadFollowUpCopy({ stage, courseLabel, courseUrl, priceLabel });
  const ctaUrl = stage === 1 ? courseUrl ?? offerUrl : offerUrl;

  const textBody = [
    ...copy.paragraphs,
    ``,
    `${copy.cta}: ${ctaUrl}`,
    ``,
    `Echelon Institute`,
    leadEmailSite(offerUrl).origin,
    MAILING_ADDRESS,
    ``,
    `No longer want these emails? Unsubscribe: ${unsubscribeUrl}`,
  ].join("\n");

  const transporter = createTransporter();
  await transporter.sendMail({
    from: `"Echelon Institute" <${ENV.smtpUser || "no-reply@echeloninstitute.ca"}>`,
    to: email,
    subject: copy.subject,
    text: textBody,
    headers: {
      "List-Unsubscribe": `<${unsubscribeUrl}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
    html: buildLeadFollowUpHtml(payload),
  });

  console.log(
    `[lead-follow-up] Sent stage ${stage} to ${email.replace(/(^.{3}).+@/, "$1***@")}`
  );
}

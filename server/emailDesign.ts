/** Sender details every reminder and follow-up must carry (CASL, CAN-SPAM). */
export const MAILING_ADDRESS = "Echelon Institute Inc., Suite 218, 1291 Gordon Street, Guelph, ON N1L 0M5, Canada";

const face = 'font-family:Arial,Helvetica,sans-serif;';
const wrap = 'word-wrap:break-word;overflow-wrap:anywhere;word-break:break-word;';
const body = `background-color:#FFFFFF;color:#1E293B;${face}font-size:17px;line-height:1.65;${wrap}`;
const footer = `background-color:#F8FAFC;color:#475569;${face}font-size:14px;line-height:24px;${wrap}`;

interface EmailParts {
  /** Inner markup of the original heading. All slots are trusted caller-generated HTML. */
  headingHtml: string;
  bodyHtml: string;
  footerHtml: string;
  /** Preserve existing material preceding the heading, in reading order. */
  beforeHeadingHtml?: string;
  /** Only for an existing HTML document title, not the mail Subject field. */
  titleHtml?: string;
  /** Language of the email, for screen readers and mail clients. */
  lang?: "en-CA" | "fr-CA" | "en-US";
}

export function renderEchelonEmail({ headingHtml, bodyHtml, footerHtml, beforeHeadingHtml = '', titleHtml = 'Echelon Institute', lang = 'en-CA' }: EmailParts): string {
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light only">
  <title>${titleHtml}</title>
  <style>
    table { border-collapse:collapse; border-spacing:0; mso-table-lspace:0pt; mso-table-rspace:0pt; }
    @media only screen and (max-width:600px) {
      .frame { padding-top:0 !important; padding-bottom:0 !important; }
      .inset { padding-left:22px !important; padding-right:22px !important; }
    }
  </style>
</head>
<body bgcolor="#F1F5F9" style="margin:0;padding:0;background-color:#F1F5F9;color:#1E293B;font-family:Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
  <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" bgcolor="#F1F5F9" style="width:100%;table-layout:fixed;background-color:#F1F5F9;color:#1E293B;">
    <tr>
      <td class="frame" align="center" valign="top" bgcolor="#F1F5F9" style="padding:32px 0;background-color:#F1F5F9;color:#1E293B;">
        <!--[if mso]>
        <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="600" align="center" bgcolor="#FFFFFF" style="width:600px;background-color:#FFFFFF;color:#1E293B;"><tr><td>
        <![endif]-->
        <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" align="center" bgcolor="#FFFFFF" style="width:100%;max-width:600px;table-layout:fixed;margin:0 auto;background-color:#FFFFFF;color:#1E293B;text-align:left;">
          <tr>
            <td class="inset" align="left" bgcolor="#FFFFFF" style="padding:12px 6.25%;background-color:#FFFFFF;color:#0F172A;">
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" bgcolor="#FFFFFF" style="background-color:#FFFFFF;color:#0F172A;">
                <tr>
                  <td valign="middle" bgcolor="#FFFFFF" style="padding:0;background-color:#FFFFFF;color:#0F172A;"><img src="https://${lang === "en-US" ? "echelonpass.com" : "echeloninstitute.ca"}/manus-storage/public/echelon-logo_fc908199.png" alt="" width="40" height="38" style="display:block;width:40px;height:38px;border:0;background-color:#FFFFFF;"></td>
                  <td valign="middle" bgcolor="#FFFFFF" style="padding:0 0 0 12px;background-color:#FFFFFF;color:#0F172A;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:24px;font-weight:600;letter-spacing:-0.2px;">Echelon Institute</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td class="inset" align="left" bgcolor="#0F172A" style="padding:25px 6.25% 27px;background-color:#0F172A;color:#FFFFFF;${wrap}">
              ${beforeHeadingHtml}<h1 style="margin:0;max-width:475px;background-color:#0F172A;color:#FFFFFF;font-family:Arial,Helvetica,sans-serif;font-size:27px;line-height:35px;font-weight:700;letter-spacing:-0.4px;${wrap}">${headingHtml}</h1>
            </td>
          </tr>
          <tr>
            <td class="inset" align="left" bgcolor="#FFFFFF" style="padding:28px 6.25% 32px;${body}font-weight:400;">
              ${bodyHtml}
            </td>
          </tr>${footerHtml ? `
          <tr>
            <td class="inset" align="left" bgcolor="#F8FAFC" style="padding:20px 6.25% 22px;border-top:1px solid #E2E8F0;${footer}">
              ${footerHtml}
              <div style="margin:10px 0 0;${footer}">${MAILING_ADDRESS}</div>
            </td>
          </tr>` : ''}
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

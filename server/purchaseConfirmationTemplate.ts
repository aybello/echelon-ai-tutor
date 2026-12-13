import { courseEmailOrigin } from "../shared/sitePolicy";
import { renderEchelonEmail } from "./emailDesign";
import { getAllCourses, resolveCourseKey } from "../shared/courseRegistry";
import { isInteractiveCourseEligible } from "../shared/interactiveEligibility";
import { PRODUCT_STUDY_PATHS } from "./stripe/products";
import type { PurchaseConfirmationPayload } from "./email";

export interface PurchaseConfirmationFormatting {
  /** Pass through the existing payment and exact recorded-expiry helpers. */
  amountFormatted: string;
  accessLabel: string;
}

export interface RenderedPurchaseConfirmation {
  subject: string;
  text: string;
  html: string;
}

const SITE_URL = "https://echeloninstitute.ca";
const LOGO_URL = "https://d2xsxph8kpxj0f.cloudfront.net/310519663446228701/9KAR7mkGo7x7xavTEeEpiA/echelon-icon-v2_5c9ed3a7.webp";
const headingFont = "Manrope,Arial,sans-serif";
const bodyFont = "'Source Sans 3',Arial,sans-serif";
const paragraphStyle = "margin:0 0 16px;font-size:16px;line-height:1.6;color:#000000;";
const linkStyle = "color:#1757B8;text-decoration:underline;";

type StudyLink = { label: string; url: string };

function escapeHtml(value: string): string {
  const entities: Record<string, string> = {
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  };
  return value.replace(/[&<>"']/g, character => entities[character]);
}

/** Deliberately reject queries, fragments, escapes, traversal and URL authorities. */
function internalUrl(path: string, origin = SITE_URL): string | undefined {
  if (!/^\/[a-z0-9]+(?:[/-][a-z0-9]+)*$/.test(path)) return undefined;
  return `${origin}${path}`;
}

/** Rendering has no transport, environment, database, clock or network dependency. */
export function renderPurchaseConfirmationEmail(
  payload: PurchaseConfirmationPayload,
  formatting: PurchaseConfirmationFormatting,
): RenderedPurchaseConfirmation {
  const resolved = resolveCourseKey(payload.productKey)
    ?? getAllCourses().find(course => course.productKey === payload.productKey);
  const course = resolved?.isActive ? resolved : undefined;
  const origin = courseEmailOrigin(resolved?.examFamily);
  const ACCOUNT_URL = `${origin}/account`;
  const links: StudyLink[] = [];
  const features: string[] = [];
  let games: StudyLink | undefined;
  const addLink = (label: string, path: string | null) => {
    const url = path ? internalUrl(path, origin) : undefined;
    if (url) links.push({ label, url });
  };

  if (course) {
    // Known products always use canonical paths, never stale queued routes.
    addLink("Question practice", course.quizPath);
    addLink("Timed mock exam", course.mockExamPath);
    addLink("Course flashcards", course.flashcardPath);
    // Same notes deep link as client/src/lib/courseNavigation.ts course tools.
    const quizUrl = internalUrl(course.quizPath, origin);
    if (quizUrl) links.push({ label: "Course study notes", url: `${quizUrl}?panel=notes` });
    addLink("Formula sheet", course.formulaPath);
    features.push(
      "Question practice with AI Tutor explanations.",
      "Timed mock exams with course-specific settings.",
      "Study notes and progress tracking for your course.",
    );
    if (course.flashcardPath) features.push("Course flashcards for review.");
    if (course.formulaPath) features.push("A course formula sheet.");
    if (isInteractiveCourseEligible(course.courseKey)) {
      const url = internalUrl(`/courses/${course.courseKey}/interactive`, origin);
      if (url) games = { label: "Also available: free interactive practice games", url };
    }
  } else {
    // Historic products get no inferred course or optional tools. Retain supplied
    // study links only when BOTH routes form one verified, currently known pair.
    const pairs = [
      ...getAllCourses().filter(entry => entry.isActive).map(entry => ({
        quizPath: entry.quizPath, mockPath: entry.mockExamPath,
      })),
      ...Object.values(PRODUCT_STUDY_PATHS),
    ];
    if (pairs.some(pair => pair.quizPath === payload.quizPath && pair.mockPath === payload.mockPath)) {
      addLink("Question practice", payload.quizPath);
      addLink("Timed mock exam", payload.mockPath);
    }
  }

  const productName = escapeHtml(payload.productName);
  const email = escapeHtml(payload.email);
  const amount = escapeHtml(formatting.amountFormatted);
  const access = escapeHtml(formatting.accessLabel);
  const signIn = "Sign in with the email you used at checkout, then enter the 6-digit code sent to your inbox.";
  const payment = "One-time payment. No automatic renewal.";
  const support = "Questions? Reply to this email or contact abello@echeloninstitute.ca.";
  const footer = "Echelon Institute | Independent exam preparation";
  const fallback = "Open your account to view your purchased access and available study tools.";
  const linkRows = links.map(link => `<tr bgcolor="#FFFFFF" style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;"><td bgcolor="#FFFFFF" style="padding:0 0 12px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;"><a href="${escapeHtml(link.url)}" style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;text-decoration:underline;">${escapeHtml(link.label)}</a></td></tr>`).join("\n");
  const featureHtml = features.length
    ? `<h2 style="margin:24px 0 12px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-size:20px;line-height:28px;font-weight:700;">Your study tools</h2>
<ul style="margin:0 0 20px;padding-left:22px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${features.map(feature => `<li style="margin:0 0 6px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${escapeHtml(feature)}</li>`).join("")}</ul>`
    : `<p style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${fallback}</p>`;

  return {
    // Header value is plain text, with controls removed to prevent line injection.
    subject: `Your ${payload.productName.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, " ")} is ready | Echelon Institute`,
    text: [
      "Purchase confirmed", "", `Your ${payload.productName} is ready.`,
      `Amount paid: ${formatting.amountFormatted}`, payment, `${formatting.accessLabel}.`, "",
      "Open your account: " + ACCOUNT_URL, signIn, `Checkout email: ${payload.email}`, "",
      ...(features.length ? ["Your study tools", ...features.map(feature => `- ${feature}`), ""] : [fallback, ""]),
      ...links.map(link => `${link.label}: ${link.url}`),
      ...(games ? ["", `${games.label}: ${games.url}`] : []),
      "", support, footer,
    ].join("\n"),
    html: renderEchelonEmail({
      headingHtml: `Your study pass is ready.`,
      beforeHeadingHtml: `
<p style="margin:0 0 12px;background-color:#0F172A;color:#FFFFFF;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">Purchase confirmed</p>
`,
      bodyHtml: `
<p style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Thank you for choosing Echelon Institute.</p>
<table bgcolor="#FFFFFF" border="0" cellpadding="0" cellspacing="0" role="presentation" style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;border-collapse:collapse;width:100%;max-width:100%;table-layout:fixed;" width="100%">
<tr bgcolor="#FFFFFF" style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;"><td bgcolor="#FFFFFF" style="padding:20px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
<p style="margin:0 0 12px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${productName}</p>
<p style="margin:0 0 8px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Amount paid: <strong style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${amount}</strong></p>
<p style="margin:0 0 8px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${payment}</p>
<p style="margin:0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${access}.</p>
</td></tr>
</table>
<h2 style="margin:28px 0 12px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-size:20px;line-height:28px;font-weight:700;">Start in your account</h2>
<p style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${signIn}</p>
<p style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Checkout email: <strong style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${email}</strong></p>
<table bgcolor="#FFFFFF" border="0" cellpadding="0" cellspacing="0" role="presentation" style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;border-collapse:collapse;"><tr bgcolor="#FFFFFF" style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;"><td bgcolor="#0F172A" style="background-color:#0F172A;color:#FFFFFF;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;border-radius:6px;mso-padding-alt:14px 24px;">
<a href="${ACCOUNT_URL}" style="display:inline-block;vertical-align:middle;box-sizing:border-box;max-width:100%;min-height:50px;padding:13px 24px;background-color:#0F172A;color:#FFFFFF;border-radius:6px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;font-weight:700;text-align:center;text-decoration:none;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Open your account</a>
</td></tr></table>
          ${featureHtml}
          ${links.length ? `<table bgcolor="#FFFFFF" border="0" cellpadding="0" cellspacing="0" role="presentation" style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;border-collapse:collapse;width:100%;max-width:100%;table-layout:fixed;" width="100%">${linkRows}</table>` : ""}
          ${games ? `<p style="margin:16px 0 24px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;"><a href="${escapeHtml(games.url)}" style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;text-decoration:underline;">${games.label}</a></p>` : ""}

`,
      footerHtml: `<p style="margin:0 0 12px;background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${support}</p>
<p style="margin:0;background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${footer}</p>
`,
      titleHtml: `Purchase confirmed`
    }),
  };
}

import { waterPracticeForCourse, waterPracticeHref } from "../shared/usWaterPractice";
import { wastewaterStreamForProduct } from "../shared/wastewaterPaths";
import { courseEmailOrigin, SITE_ORIGINS } from "../shared/sitePolicy";
import { renderEchelonEmail } from "./emailDesign";
import { getAllCourses, resolveCourseKey } from "../shared/courseRegistry";
import { isInteractiveCourseEligible } from "../shared/interactiveEligibility";
import { PRODUCT_STUDY_PATHS } from "./stripe/products";
import { billingStudySuffix, individualCheckoutState } from "../shared/funnelNavigation";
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
  // Receipt language (see purchaseEmailLocale): English unless the buyer checked out in French.
  const fr = payload.locale === "fr";
  const L = (english: string, french: string) => fr ? french : english;
  const resolved = resolveCourseKey(payload.productKey)
    ?? getAllCourses().find(course => course.productKey === payload.productKey);
  const course = resolved?.isActive ? resolved : undefined;
  const sharedUS = resolved?.examFamily === "western" && payload.checkoutSite === "US";
  const origin = sharedUS ? SITE_ORIGINS.US : courseEmailOrigin(resolved?.examFamily);
  const usStudy = origin === SITE_ORIGINS.US && payload.checkoutSite === "US";
  const state = usStudy && individualCheckoutState(payload.productKey, payload.checkoutState);
  const wastewater = wastewaterStreamForProduct(course?.courseKey);
  const studyUrl = (path: string, notes = false) => {
    // Keep rejecting arbitrary query strings. Only registry-backed workspace
    // tools can add a tab to the validated study URL.
    const tab = wastewater && course && (notes ? "notes" : path === course.mockExamPath ? "mock"
      : path === course.flashcardPath ? "flashcards" : "practice");
    const base = internalUrl(tab && course ? course.quizPath : path, origin);
    if (!base) return undefined;
    const url = new URL(base);
    if (usStudy) {
      url.searchParams.set("country", "US");
      if (state) url.searchParams.set("state", state);
      // A shared sheet needs the canonical pass to route back to the right
      // practice and mock, especially Collection vs. Treatment.
      if (course?.formulaPath === path) url.searchParams.set("course", course.courseKey);
    }
    if (tab) url.searchParams.set("tab", tab);
    else if (notes) url.searchParams.set("panel", "notes");
    return url.href;
  };
  // Use the same validated study context as the on-screen receipt. Sign-in
  // and ownership checks still determine which passes the buyer can open.
  const account = new URL("/account", origin);
  const suffix = state ? billingStudySuffix(course?.courseKey, state, account.host) : "";
  // Dedicated state passes have a unique course and need no edition hint.
  if (suffix || (usStudy && course?.examFamily === "us-state" && !wastewater)) {
    account.search = "?billing=personal" + suffix;
  }
  const links: StudyLink[] = [];
  const features: string[] = [];
  let games: StudyLink | undefined;
  const addLink = (label: string, path: string | null) => {
    const url = path ? studyUrl(path) : undefined;
    if (url) links.push({ label, url });
  };

  if (course) {
    // Known products always use canonical paths, never stale queued routes.
    const water = state && waterPracticeForCourse(state, course.courseKey);
    if (water) {
      const lesson = new URL(waterPracticeHref(water), origin);
      lesson.searchParams.set("country", "US");
      links.push({ label: L(water.title, `Leçon de préparation (${water.state})`), url: lesson.href });
    }
    addLink(L("Question practice", "Questions de pratique"), course.quizPath);
    addLink(L("Timed mock exam", "Examen blanc chronométré"), course.mockExamPath);
    addLink(L("Course flashcards", "Cartes mémoire du cours"), course.flashcardPath);
    // Same notes deep link as client/src/lib/courseNavigation.ts course tools.
    const notesUrl = studyUrl(course.quizPath, true);
    if (notesUrl) links.push({ label: L("Course study notes", "Notes d'étude du cours"), url: notesUrl });
    addLink(L("Formula sheet", "Aide-mémoire de formules"), course.formulaPath);
    features.push(
      L("Question practice with AI Tutor explanations.", "Questions de pratique avec explications du Tuteur IA."),
      L("Timed mock exams with course-specific settings.", "Examens blancs chronométrés adaptés à votre cours."),
      wastewater ? L("Choose any included state in your stream. Progress stays in this browser.", "Choisissez un État inclus dans votre filière. La progression reste dans ce navigateur.") :
      L("Study notes and progress tracking for your course.", "Notes d'étude et suivi de votre progression."),
    );
    if (course.flashcardPath) features.push(L("Course flashcards for review.", "Cartes mémoire pour réviser."));
    if (course.formulaPath) features.push(L("A course formula sheet.", "Un aide-mémoire de formules pour votre cours."));
    if (isInteractiveCourseEligible(course.courseKey)) {
      const url = studyUrl(`/courses/${course.courseKey}/interactive`);
      if (url) games = { label: L("Also available: free interactive practice games", "Aussi offert : jeux de pratique interactifs gratuits"), url };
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
      addLink(L("Question practice", "Questions de pratique"), payload.quizPath);
      addLink(L("Timed mock exam", "Examen blanc chronométré"), payload.mockPath);
    }
  }

  const productName = escapeHtml(payload.productName);
  const email = escapeHtml(payload.email);
  const amount = escapeHtml(formatting.amountFormatted);
  const access = escapeHtml(formatting.accessLabel);
  const signIn = L("Sign in with the email you used at checkout, then enter the 6-digit code sent to your inbox.", "Connectez-vous avec le courriel utilisé lors du paiement, puis entrez le code à 6 chiffres envoyé dans votre boîte de réception.");
  const payment = L("One-time payment. No automatic renewal.", "Paiement unique. Aucun renouvellement automatique.");
  const support = L("Questions? Reply to this email or contact abello@echeloninstitute.ca.", "Des questions? Répondez à ce courriel ou écrivez à abello@echeloninstitute.ca.");
  const footer = L("Echelon Institute | Independent exam preparation", "Echelon Institute | Préparation indépendante aux examens");
  const fallback = L("Open your account to view your purchased access and available study tools.", "Ouvrez votre compte pour voir votre accès et les outils d'étude offerts.");
  const linkRows = links.map(link => `<tr bgcolor="#FFFFFF" style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;"><td bgcolor="#FFFFFF" style="padding:0 0 12px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;"><a href="${escapeHtml(link.url)}" style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;text-decoration:underline;">${escapeHtml(link.label)}</a></td></tr>`).join("\n");
  const featureHtml = features.length
    ? `<h2 style="margin:24px 0 12px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-size:20px;line-height:28px;font-weight:700;">${L("Your study tools", "Vos outils d'étude")}</h2>
<ul style="margin:0 0 20px;padding-left:22px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${features.map(feature => `<li style="margin:0 0 6px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${escapeHtml(feature)}</li>`).join("")}</ul>`
    : `<p style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${fallback}</p>`;

  return {
    // Header value is plain text, with controls removed to prevent line injection.
    subject: fr
      ? `Votre accès ${payload.productName.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, " ")} est prêt | Echelon Institute`
      : `Your ${payload.productName.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, " ")} is ready | Echelon Institute`,
    text: [
      L("Purchase confirmed", "Achat confirmé"), "", fr ? `Votre accès ${payload.productName} est prêt.` : `Your ${payload.productName} is ready.`,
      `${L("Amount paid:", "Montant payé :")} ${formatting.amountFormatted}`, payment, `${formatting.accessLabel}.`, "",
      L("Open your account: ", "Ouvrir votre compte : ") + account.href, signIn, `${L("Checkout email:", "Courriel utilisé lors du paiement :")} ${payload.email}`, "",
      ...(features.length ? [L("Your study tools", "Vos outils d'étude"), ...features.map(feature => `- ${feature}`), ""] : [fallback, ""]),
      ...links.map(link => `${link.label}: ${link.url}`),
      ...(games ? ["", `${games.label}: ${games.url}`] : []),
      "", support, footer,
    ].join("\n"),
    html: renderEchelonEmail({
      headingHtml: L("Your study pass is ready.", "Votre accès est prêt."),
      beforeHeadingHtml: `
<p style="margin:0 0 12px;background-color:#0F172A;color:#FFFFFF;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${L("Purchase confirmed", "Achat confirmé")}</p>
`,
      bodyHtml: `
<p style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${L("Thank you for choosing Echelon Institute.", "Merci d'avoir choisi Echelon Institute.")}</p>
<table bgcolor="#FFFFFF" border="0" cellpadding="0" cellspacing="0" role="presentation" style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;border-collapse:collapse;width:100%;max-width:100%;table-layout:fixed;" width="100%">
<tr bgcolor="#FFFFFF" style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;"><td bgcolor="#FFFFFF" style="padding:20px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
<p style="margin:0 0 12px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${productName}</p>
<p style="margin:0 0 8px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${L("Amount paid:", "Montant payé :")} <strong style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${amount}</strong></p>
<p style="margin:0 0 8px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${payment}</p>
<p style="margin:0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${access}.</p>
</td></tr>
</table>
<h2 style="margin:28px 0 12px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-size:20px;line-height:28px;font-weight:700;">${L("Start in your account", "Commencez dans votre compte")}</h2>
<p style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${signIn}</p>
<p style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${L("Checkout email:", "Courriel utilisé lors du paiement :")} <strong style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${email}</strong></p>
<table bgcolor="#FFFFFF" border="0" cellpadding="0" cellspacing="0" role="presentation" style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;border-collapse:collapse;"><tr bgcolor="#FFFFFF" style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;"><td bgcolor="#0F172A" style="background-color:#0F172A;color:#FFFFFF;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;border-radius:6px;mso-padding-alt:14px 24px;">
<a href="${escapeHtml(account.href)}" style="display:inline-block;vertical-align:middle;box-sizing:border-box;max-width:100%;min-height:50px;padding:13px 24px;background-color:#0F172A;color:#FFFFFF;border-radius:6px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;font-weight:700;text-align:center;text-decoration:none;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${L("Open your account", "Ouvrir votre compte")}</a>
</td></tr></table>
          ${featureHtml}
          ${links.length ? `<table bgcolor="#FFFFFF" border="0" cellpadding="0" cellspacing="0" role="presentation" style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;border-collapse:collapse;width:100%;max-width:100%;table-layout:fixed;" width="100%">${linkRows}</table>` : ""}
          ${games ? `<p style="margin:16px 0 24px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;"><a href="${escapeHtml(games.url)}" style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;text-decoration:underline;">${games.label}</a></p>` : ""}

`,
      footerHtml: `<p style="margin:0 0 12px;background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${support}</p>
<p style="margin:0;background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${footer}</p>
`,
      titleHtml: L("Purchase confirmed", "Achat confirmé"),
      lang: fr ? "fr-CA" : "en-CA",
    }),
  };
}

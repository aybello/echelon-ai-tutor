/**
 * The "How did your exam go?" email, sent the day after a learner's exam date
 * and once more a week later if no result has been recorded. The two buttons
 * open the dashboard with the answer chosen, so recording the result and the
 * optional feedback takes one tap and one save.
 */
import { renderEchelonEmail } from "../emailDesign";
import { escapeHtml } from "../staticHead";
import type { StudyLocale } from "../../shared/studyLocale";
import { SITE_ORIGINS } from "../../shared/sitePolicy";
import { courseEmail } from "../courseEmail";

const TEXT = "background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;";
const FOOT = "background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;";
const BUTTON = "display:inline-block;vertical-align:middle;box-sizing:border-box;max-width:100%;min-height:50px;margin:0 8px 10px 0;padding:13px 22px;border-radius:6px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;font-weight:700;text-align:center;text-decoration:none;";

export function examResultUrl(courseKey: string, result: "passed" | "failed"): string {
  return `${courseEmail(courseKey)?.origin ?? SITE_ORIGINS.CA}/dashboard?course=${encodeURIComponent(courseKey)}&examResult=${result}#exam-result`;
}

export function renderExamFollowupEmail(input: {
  courseKey: string;
  courseName: string;
  examDate: Date;
  /** True for the one reminder a week later. */
  isReminder: boolean;
  locale: StudyLocale;
}): { subject: string; html: string } {
  const fr = input.locale === "fr";
  const name = escapeHtml(input.courseName);
  const date = input.examDate.toLocaleDateString(input.locale === "fr" ? "fr-CA" : courseEmail(input.courseKey)?.englishLang ?? "en-CA", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
  const subject = fr
    ? (input.isReminder ? `Rappel : comment s'est passé votre examen ${input.courseName}?` : `Comment s'est passé votre examen ${input.courseName}?`)
    : (input.isReminder ? `Reminder: how did your ${input.courseName} exam go?` : `How did your ${input.courseName} exam go?`);
  const about = courseEmail(input.courseKey), site = about?.origin ?? SITE_ORIGINS.CA;
  const operator = (about?.trade ?? "water") === "water";
  const passed = examResultUrl(input.courseKey, "passed");
  const failed = examResultUrl(input.courseKey, "failed");
  const html = renderEchelonEmail({
    lang: fr ? "fr-CA" : about?.englishLang ?? "en-CA",
    headingHtml: fr ? "Comment s'est passé votre examen?" : "How did your exam go?",
    bodyHtml: `
<p style="margin:0 0 16px;${TEXT}">${fr
      ? `Votre examen ${name} était prévu le ${escapeHtml(date)}. Que vous ayez réussi ou non, votre résultat nous aide à améliorer la préparation pour les prochains ${operator ? "opérateurs" : "candidats"}.`
      : `Your ${name} exam was set for ${escapeHtml(date)}. Pass or not, your result helps us improve the preparation for the next ${operator ? "operators" : "candidates"}.`}</p>
<p style="margin:0 0 20px;${TEXT}">${fr
      ? "Choisissez votre résultat. Vous pourrez aussi nous dire en une minute ce qui vous a aidé et ce qu'il faudrait ajouter."
      : "Pick your result. You can also tell us in a minute what helped and what we should add."}</p>
<div style="margin-bottom:24px;${TEXT}">
<a href="${passed}" style="${BUTTON}background-color:#0F766E;color:#FFFFFF;">${fr ? "J'ai réussi" : "I passed"}</a>
<a href="${failed}" style="${BUTTON}background-color:#FFFFFF;color:#0F172A;border:2px solid #0F172A;">${fr ? "Je n'ai pas réussi cette fois" : "I didn't pass this time"}</a>
</div>
<p style="margin:0;${TEXT}">${fr
      ? "Vous n'avez pas encore passé l'examen? Changez la date dans votre compte et vos rappels suivront la nouvelle date."
      : "Haven't written it yet? Change the date in your account and your reminders will follow the new date."}</p>
`,
    footerHtml: `
<p style="margin:0 0 6px;${FOOT}">${fr
      ? `Vous recevez ce courriel parce que vous avez indiqué une date d'examen pour ${name} sur Echelon Institute.`
      : `You're receiving this because you set an exam date for ${name} on Echelon Institute.`}</p>
<p style="margin:0;${FOOT}">${fr
      ? `Pour retirer votre date d'examen, visitez votre <a href="${site}/account" style="${FOOT}text-decoration:underline;">page Compte</a>.`
      : `To remove your exam date, visit your <a href="${site}/account" style="${FOOT}text-decoration:underline;">Account page</a>.`}</p>
`,
  });
  return { subject, html };
}

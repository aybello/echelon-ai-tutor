import { type CourseEntry } from "../../shared/courseRegistry";
import { localeForCourse } from "../../shared/studyLocale";
import { renderEchelonEmail } from "../emailDesign";
import { escapeHtml } from "../staticHead";
import { examResultUrl } from "./examFollowupEmail";

/** Personal, one-time outreach. The normal day-one and day-seven emails stay separate. */
export function renderExamCatchupEmail(course: CourseEntry) {
  const fr = localeForCourse(course) === "fr";
  const copy = fr ? {
    subject: "Comment s’est passé votre examen de certification?",
    hello: "Bonjour,",
    intro: `Merci d’avoir choisi Echelon pour préparer votre examen de certification (${course.shortName}). J’aimerais savoir comment il s’est passé.`,
    action: "Si vous avez passé l’examen, choisissez votre résultat ci-dessous, confirmez la date et cliquez sur « Enregistrer le résultat ». Vous pouvez aussi répondre directement à ce courriel.",
    yes: "J’ai réussi", no: "Je n’ai pas réussi cette fois",
    feedback: "Y a-t-il un sujet que vous auriez aimé approfondir? Même une courte réponse m’aiderait à améliorer les questions d’entraînement pour les prochains opérateurs.",
    later: "Si vous n’avez pas encore passé l’examen, vous n’avez rien à faire.",
    thanks: "Merci d’avoir étudié avec nous,", role: "Fondateur et chef de la direction | Echelon Institute Inc.",
  } : {
    subject: "How did your certification exam go?",
    hello: "Hi there,",
    intro: `Thanks for using Echelon to prepare for your ${course.shortName} exam. I wanted to check in and see how it went.`,
    action: "If you’ve written it, choose your result below, confirm your exam date and select Save Result. You can also reply directly to this email.",
    yes: "I passed", no: "I didn’t pass this time",
    feedback: "Was there a topic you wish we’d covered better? Even a sentence would help me improve the practice questions for the next group of operators.",
    later: "If you haven’t written your exam yet, there’s nothing you need to do.",
    thanks: "Thanks for studying with us,", role: "Founder & CEO | Echelon Institute Inc.",
  };
  const passed = examResultUrl(course.courseKey, "passed");
  const failed = examResultUrl(course.courseKey, "failed");
  const name = "Ay Bello, EIT, PMP®, CSPO®, LSSBB";
  const address = "Suite 218, 1291 Gordon Street, Guelph, ON N1L 0M5";
  const contacts = [
    { label: "P", value: "289-788-1885", href: "tel:+12897881885" },
    { label: "E", value: "abello@echeloninstitute.ca", href: "mailto:abello@echeloninstitute.ca" },
    { label: "W", value: "echeloninstitute.ca", href: "https://echeloninstitute.ca/" },
  ];
  const signoff = [copy.thanks, "", name, copy.role, ...contacts.map(c => `${c.label}: ${c.value}`), address];
  const contactHtml = contacts.map(c =>
    `${c.label}: <a href="${c.href}" style="color:#0f4c62;text-decoration:underline">${c.value}</a>`
  ).join("<br>");
  const text = [copy.hello, copy.intro, copy.action, `${copy.yes}\n${passed}\n\n${copy.no}\n${failed}`, copy.feedback, copy.later, signoff.join("\n")].join("\n\n");
  const paragraph = (value: string) => `<p style="margin:0 0 18px">${escapeHtml(value)}</p>`;
  const button = (url: string, label: string) => `<a href="${escapeHtml(url)}" style="display:block;max-width:100%;margin:0 0 12px;padding:14px 12px;border-radius:8px;background:#0f4c62;color:white;text-decoration:none;text-align:center;font-weight:bold;line-height:1.4;">${escapeHtml(label)}</a>`;
  return {
    subject: copy.subject,
    text,
    html: renderEchelonEmail({
      lang: fr ? "fr-CA" : "en-CA", titleHtml: escapeHtml(copy.subject), headingHtml: escapeHtml(copy.subject),
      bodyHtml: [
        paragraph(copy.hello), paragraph(copy.intro), paragraph(copy.action),
        button(passed, copy.yes), button(failed, copy.no),
        '<div style="height:8px"></div>', paragraph(copy.feedback), paragraph(copy.later),
        paragraph(copy.thanks),
        `<p style="margin:0 0 8px;line-height:1.45"><strong>${escapeHtml(name)}</strong><br>${escapeHtml(copy.role)}</p>`,
        `<p style="margin:0;font-size:15px;line-height:1.6">${contactHtml}<br>${escapeHtml(address)}</p>`,
      ].join("\n"),
      footerHtml: "",
    }),
  };
}

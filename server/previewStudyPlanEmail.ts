import { leadEmailSite } from "./leadCourse";
import { MAILING_ADDRESS, renderEchelonEmail } from "./emailDesign";
import nodemailer, { type Transporter } from "nodemailer";
import { ENV } from "./_core/env";

/**
 * Email sent when a learner finishes the free preview and asks for their
 * study plan.
 *
 * Why this exists: before this, a learner who used the entire free preview
 * either bought immediately or vanished. Over a 30 day window 78 learners
 * exhausted the preview and only 2 were reachable afterwards. The offer was
 * present and working, but it was a single-moment, one-answer-only decision.
 *
 * This gives the learner something genuinely useful for their own study, and
 * gives the business permission to follow up. The plan is built from their
 * real preview answers, so it is specific to them rather than a generic
 * marketing email.
 */
export interface PreviewStudyPlanEmailPayload {
  email: string;
  courseLabel: string;
  score: number;
  correct: number;
  total: number;
  /** Modules the learner missed at least one question in, strongest first. */
  weakTopics: string[];
  /** Absolute quiz URL when the course resolves; otherwise use the offer fallback. */
  courseUrl?: string;
  /** Absolute URL to the matching Exam Pass. */
  offerUrl: string;
  priceLabel: string;
  /**
   * Where in the preview the learner asked for the plan. The offer now also
   * appears partway through, so the email must not tell someone they finished
   * a preview they are still in the middle of.
   */
  stage?: "in_preview" | "preview_complete";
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

/** Escape user-influenced values before they enter an HTML email body. */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Build the ordered study steps from the learner's own preview result.
 * Kept pure and exported so the wording is testable without sending mail.
 */
export function buildStudyPlanSteps(payload: {
  score: number;
  weakTopics: string[];
  courseLabel: string;
}): string[] {
  const { score, weakTopics, courseLabel } = payload;
  const steps: string[] = [];

  if (weakTopics.length > 0) {
    steps.push(
      `Start with ${weakTopics[0]}. This is where you missed the most in your preview, so it is the fastest place to gain marks.`
    );
    if (weakTopics[1]) {
      steps.push(
        `Then work through ${weakTopics[1]}, and keep going until you can answer it without hesitating.`
      );
    }
  } else {
    steps.push(
      `You answered every preview question correctly, so widen your range. Practise across all modules of ${courseLabel} rather than repeating what you already know.`
    );
  }

  steps.push(
    score >= 80
      ? "Move to a timed mock exam early. Your accuracy is strong, so your next gain comes from working at exam pace."
      : "Practise in short daily sessions rather than long occasional ones. Spacing your practice is what moves scores on certification exams."
  );

  steps.push(
    "Use the AI Tutor on every question you get wrong. Reading the reason a distractor is wrong is what stops you repeating the mistake on exam day."
  );

  return steps;
}

export async function sendPreviewStudyPlanEmail(
  payload: PreviewStudyPlanEmailPayload
): Promise<void> {
  const {
    email,
    courseLabel,
    score,
    correct,
    total,
    weakTopics,
    courseUrl,
    offerUrl,
    priceLabel,
    stage = "preview_complete",
  } = payload;

  if (!ENV.smtpHost || !ENV.smtpUser || !ENV.smtpPass) {
    // Capture must never depend on mail delivery. The lead is already stored.
    console.error("[preview-plan] SMTP not configured; skipping plan email.");
    return;
  }

  const steps = buildStudyPlanSteps({ score, weakTopics, courseLabel });
  const safeCourse = escapeHtml(courseLabel);
  const inPreview = stage === "in_preview";
  const practiceCta = courseUrl ? "Keep practising" : "View course access";
  const site = leadEmailSite(offerUrl);
  const practiceUrl = courseUrl ?? offerUrl;
  const resultLabel = inPreview ? "YOUR RESULT SO FAR" : "YOUR PREVIEW RESULT";
  const subheading = inPreview
    ? "Built from the questions you have answered so far."
    : "Built from the questions you just answered.";
  const topicsLine = weakTopics.length
    ? weakTopics.map(escapeHtml).join(", ")
    : inPreview
      ? "None so far. You have answered every question correctly."
      : "None. You answered every preview question correctly.";

  const textBody = [
    `Here is your ${courseLabel} study plan.`,
    ``,
    `${inPreview ? "Your result so far" : "Your preview result"}: ${score} percent (${correct} of ${total} correct)`,
    `Topics to strengthen: ${weakTopics.length ? weakTopics.join(", ") : "none, you answered every question correctly"}`,
    ``,
    `Your plan:`,
    ...steps.map((step, index) => `${index + 1}. ${step}`),
    ``,
    `${practiceCta}: ${practiceUrl}`,
    `Full access to ${courseLabel} is ${priceLabel} for 12 months: ${offerUrl}`,
    ``,
    `This preview is a study diagnostic, not a prediction of your official exam result.`,
    ``,
    `Echelon Institute`,
    site.origin,
    MAILING_ADDRESS,
  ].join("\n");

  const transporter = createTransporter();
  await transporter.sendMail({
    from: `"Echelon Institute" <${ENV.smtpUser || "no-reply@echeloninstitute.ca"}>`,
    to: email,
    subject: `Your ${courseLabel} study plan`,
    text: textBody,
    html: renderEchelonEmail({
      lang: site.lang,
      headingHtml: `Your ${safeCourse} study plan`,
      beforeHeadingHtml: `

`,
      bodyHtml: `
<p style="margin:8px 0 0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${subheading}</p>


<div style="padding:16px 20px;margin-bottom:20px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;border:1px solid #E2E8F0;border-radius:6px;">
<p style="margin:0 0 6px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${resultLabel}</p>
<p style="margin:0 0 10px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${score}%<span style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">  ${correct} of ${total} correct</span></p>
<p style="margin:0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;"><strong style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">Topics to strengthen:</strong> ${topicsLine}</p>
</div>
<p style="margin:0 0 10px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">YOUR PLAN</p>
<ol style="margin:0 0 22px;padding-left:20px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
            ${steps.map(step => `<li style="margin-bottom:10px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${escapeHtml(step)}</li>`).join("")}
          </ol>
<div style="margin-bottom:18px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
<a href="${practiceUrl}" style="display:inline-block;vertical-align:middle;box-sizing:border-box;max-width:100%;min-height:50px;padding:13px 24px;background-color:#0F172A;color:#FFFFFF;border-radius:6px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;font-weight:700;text-align:center;text-decoration:none;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${practiceCta}</a>
</div>
<p style="margin:0 0 18px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
            When you are ready for the full question bank, timed mock exam and AI Tutor on every question,
            <a href="${offerUrl}" style="background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;text-decoration:underline;">${safeCourse} is ${escapeHtml(priceLabel)}</a>
            for 12 months of access.
          </p>
`,
      footerHtml: `<p style="margin:0;background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
            This preview is a study diagnostic, not a prediction of your official exam result.<br style="background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;"/>
            Echelon Institute · <a href="${site.origin}" style="background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;text-decoration:underline;">${site.hostname}</a>
</p>

`,
      titleHtml: `Echelon Institute`
    }),
  });

  console.log(
    `[preview-plan] Sent to ${email.replace(/(^.{3}).+@/, "$1***@")}`
  );
}

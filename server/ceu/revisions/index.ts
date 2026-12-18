import type {
  CeuCurriculum,
  CeuQuestionKey,
} from "../../../shared/ceuLearning";
import conceptExams from "./conceptExams.json" with { type: "json" };
import questions from "./questions.json" with { type: "json" };
import { reviseLessons } from "./lessons";
import { reviseSources } from "./sources";

const revised: Record<string, Omit<CeuQuestionKey, "id" | "objective">> = {
  ...conceptExams,
  ...questions,
};

// Feedback is independent of display order. The prompt, options and keys stay
// identical for these items, so the same guidance also works on saved exams.
const feedback: Record<string, string> = {
  "ceu-drinking-water-compliance-sampling-a3":
    "The receipt temperature of 9.6 °C is 0.4 °C below the supplied 10.0 °C limit. It meets this condition. The small margin warrants reviewing transport controls.",
  "ceu-lift-stations-why-lift-stations-f2":
    "At 280 gallons per minute, multiply by 60 minutes per hour and 24 hours per day. That gives 16,800 gallons per hour and 403,200 gallons per day.",
  "ceu-fluoride-what-and-why-a3":
    "Changes in flow, background fluoride and feeder output cause variation. A defined control band helps operators spot drift and respond according to the approved plan.",
  "ceu-chloramines-why-and-how-a5":
    "Total minus free estimates combined chlorine. This can include several chloramines, and interference can bias the free reading high. Use a method specific to monochloramine when a separate result is required.",
};

function reviseQuestion(q: CeuQuestionKey, check = false): CeuQuestionKey {
  const change = revised[q.id];
  if (!change)
    return feedback[q.id] ? { ...q, explanation: feedback[q.id] } : q;
  return {
    ...q,
    ...change,
    id: q.id + "-r2",
    ...(check ? { previousQuestionId: q.id } : {}),
  };
}

/** Apply once at catalogue load. Keep the signed-off source files intact for
 * saved exam manifests and retain module IDs and slide positions for resumes. */
export function reviseCourse(original: CeuCurriculum) {
  const course = structuredClone(original);
  reviseSources(course);
  reviseLessons(course);
  for (const module of course.modules) {
    module.checks = module.checks.map(q => {
      if (course.key === "ceu-lime-softening") q.objective = module.id;
      return reviseQuestion(q, true);
    });
  }
  course.finalAssessment = course.finalAssessment.map(q => reviseQuestion(q));
  course.alternateFinalAssessment = course.alternateFinalAssessment?.map(q =>
    reviseQuestion(q)
  );
  return course;
}

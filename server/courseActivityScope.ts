import { TRPCError } from "@trpc/server";
import { and, eq, inArray, isNull, notInArray, or, sql, gte, lt, type SQL } from "drizzle-orm";
import { examResults, questionAttempts } from "../drizzle/schema";
import { resolveCourseKey } from "../shared/courseRegistry";
import { ELECTRICIAN_309A_PRACTICE_NUMBERS } from "../shared/electrician309aBlueprint";

/** Course identity wins over old bank/history names. Never merge regulatory families. */
export function courseActivityScope(key: string, options?: { requireActive?: boolean }) {
  const course = resolveCourseKey(key);
  if (!course) throw new TRPCError({ code: "BAD_REQUEST", message: "Unknown study course." });
  // Serving NEW study content from an inactive course must fail closed: an
  // unreleased course is not learner-visible. Reading PAST history must not,
  // or a learner would lose their own records if a course is ever retired.
  // Callers that hand out questions pass requireActive; history filters do not.
  if (options?.requireActive && !course.isActive) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Unknown study course." });
  }
  const keys = [...new Set([course.courseKey, course.questionBankKey, ...course.aliases])]
    .filter(key => key !== "class1"); // Historical combined bank requires stream evidence.
  return { course, keys };
}

function matchCourse(key: string, recordedKey: SQL, legacyStream: SQL) {
  const { course, keys } = courseActivityScope(key);
  const exact = inArray(recordedKey, keys);
  return ["class1-water", "class1-ww"].includes(course.courseKey)
    ? or(exact, and(eq(recordedKey, "class1"), legacyStream))!
    : exact;
}

/** Every saved answer that belongs to the course's CURRENT questions. Answers to
 * the retired 309A bank stay stored but never count toward the new questions. */
export function attemptCourseFilter(key: string) {
  const { course } = courseActivityScope(key);
  const recordedKey = sql`COALESCE(NULLIF(${questionAttempts.courseKey}, ''), NULLIF(${questionAttempts.bankKey}, ''), ${questionAttempts.examType})`;
  // Old combined-bank rows without a course key can only be attributed when
  // their stored module identifies a stream. Ambiguous historical rows stay out.
  const topics = course.courseKey === "class1-ww"
    ? ["Wastewater Treatment", "Wastewater Collection"]
    : ["Water Treatment", "Water Distribution"];
  const matches = matchCourse(key, recordedKey, inArray(questionAttempts.topic, topics));
  return course.courseKey === "electrician-309a"
    ? and(matches, gte(questionAttempts.questionId, ELECTRICIAN_309A_PRACTICE_NUMBERS.first))!
    : matches;
}

/** Keep answers to the retired 309A bank out of review lists that are not
 * limited to one course. Their numbers no longer identify a question. */
export function answersToCurrentQuestions() {
  const { keys } = courseActivityScope("electrician-309a");
  return or(notInArray(questionAttempts.examType, keys),
    gte(questionAttempts.questionId, ELECTRICIAN_309A_PRACTICE_NUMBERS.first))!;
}

export function examCourseFilter(key: string, stream?: "water" | "wastewater") {
  const resolvedKey = key === "class1" && stream === "wastewater" ? "class1-ww" : key;
  const { course } = courseActivityScope(resolvedKey);
  const recordedKey = sql`COALESCE(NULLIF(${examResults.courseKey}, ''), NULLIF(${examResults.bankKey}, ''), ${examResults.examType})`;
  const matches = matchCourse(resolvedKey, recordedKey, eq(examResults.stream, course.courseKey === "class1-ww" ? "wastewater" : "water"));
  // The retired free 309A mock saved its scores as "water". The current one saves no stream,
  // so old scores stay stored but never appear as results on the new questions.
  return course.courseKey === "electrician-309a" ? and(matches, isNull(examResults.stream))! : matches;
}

export function attemptIdentityFilter(userId: number | null, email: string | null) {
  const normalized = email?.trim().toLowerCase();
  if (!userId && !normalized) throw new Error("A verified learner identity is required");
  return or(
    userId ? eq(questionAttempts.userId, userId) : undefined,
    normalized ? eq(questionAttempts.studentEmail, normalized) : undefined,
  )!;
}

/** Team-only filter. A signed, persisted licence ID is required; guessing from
 * identity/course/time alone would include ambiguous legacy or personal study. */
export type FlexActivityScope = { orgId: number; licenceId: number; startsAt: Date; endsAt: Date };
export function flexActivityFilter(scope: FlexActivityScope) {
  return and(eq(questionAttempts.orgId, scope.orgId), eq(questionAttempts.flexLicenceId, scope.licenceId),
    gte(questionAttempts.createdAt, scope.startsAt), lt(questionAttempts.createdAt, scope.endsAt))!;
}

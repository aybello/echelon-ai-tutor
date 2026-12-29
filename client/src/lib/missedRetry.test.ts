import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { PRACTICE_STRINGS as practiceStrings } from "@shared/studyStrings/practice";
import { MISSED_RETRY_LIMIT, railMissedKey, retryMistakeKey } from "./missedRetry";

describe("wording for missed questions", () => {
  it("counts the mistakes while the number is the real total", () => {
    expect(retryMistakeKey(1)).toBe("practice.retryMistakeOne");
    expect(retryMistakeKey(12)).toBe("practice.retryMistakeMany");
    expect(railMissedKey(1)).toBe("rail.missedOne");
    expect(railMissedKey(49)).toBe("rail.missedMany");
  });

  it("says 'latest' once the number is only the size of one retry", () => {
    expect(retryMistakeKey(MISSED_RETRY_LIMIT)).toBe("practice.retryMistakeLatest");
    expect(railMissedKey(MISSED_RETRY_LIMIT)).toBe("rail.missedLatest");
    expect(practiceStrings["practice.retryMistakeLatest"].en).toBe("🔁 Retry your latest {count} mistakes");
    expect(practiceStrings["rail.missedLatest"].en).toContain("{count} or more missed questions");
    for (const key of ["practice.retryMistakeLatest", "rail.missedLatest"] as const) expect(practiceStrings[key].fr).toContain("{count}");
  });

  it("uses the same limit the practice session asks the server for", () => {
    const session = readFileSync(resolve(process.cwd(), "client/src/hooks/useQuizSession.ts"), "utf8");
    expect(session).toContain(`trpc.quiz.getMissedQuestions.useQuery(\n      { examType, limit: ${MISSED_RETRY_LIMIT} },`);
  });
});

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

  // The count stops at 50 and the retry itself is drawn at random from every
  // open mistake, so the wording may not promise a total, a size or an order.
  it("says '50 or more' at the limit, and promises neither an order nor a size", () => {
    expect(retryMistakeKey(MISSED_RETRY_LIMIT)).toBe("practice.retryMistakeAtLeast");
    expect(railMissedKey(MISSED_RETRY_LIMIT)).toBe("rail.missedAtLeast");
    const button = practiceStrings["practice.retryMistakeAtLeast"], rail = practiceStrings["rail.missedAtLeast"];
    expect(button.en).toBe("🔁 Retry mistakes ({count} or more)");
    expect(button.fr).toBe("🔁 Reprendre les erreurs ({count} ou plus)");
    expect(rail.en).toContain("{count} or more missed questions");
    expect(rail.fr).toContain("{count} questions manquées ou plus");
    for (const text of [button, rail]) expect(`${text.en} ${text.fr}`).not.toMatch(/latest|newest|recent|dernière|récent/i);
  });

  it("uses the same limit the practice session asks the server for", () => {
    const session = readFileSync(resolve(process.cwd(), "client/src/hooks/useQuizSession.ts"), "utf8");
    expect(session).toContain(`trpc.quiz.getMissedQuestions.useQuery(\n      { examType, limit: ${MISSED_RETRY_LIMIT} },`);
  });
});

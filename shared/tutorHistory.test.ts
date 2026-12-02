import { describe, expect, it } from "vitest";
import { AI_TUTOR_MAX_CONVERSATION_CHARS, AI_TUTOR_MAX_HISTORY_MESSAGES, boundTutorHistory, type TutorHistoryMessage } from "./tutorHistory";

describe("frontend-safe tutor history", () => {
  it("bounds transport without mutating or truncating the visible/saved source transcript", () => {
    const transcript: TutorHistoryMessage[] = Array.from({ length: 26 }, (_, index) => ({
      role: index % 2 ? "user" : "assistant", content: `Complete turn ${index}`,
    }));
    const before = structuredClone(transcript);
    const request = boundTutorHistory(transcript);
    expect(request).toEqual(transcript.slice(-AI_TUTOR_MAX_HISTORY_MESSAGES));
    expect(transcript).toEqual(before);
    expect(transcript).toHaveLength(26);
    expect(request.at(-1)).toBe(transcript.at(-1));
    expect(request.filter(message => message.content === "Complete turn 25")).toHaveLength(1);
  });

  it("drops oldest whole turns to the unchanged character budget, never slicing the latest question", () => {
    const transcript: TutorHistoryMessage[] = [
      { role: "assistant", content: "a".repeat(16_000) },
      { role: "user", content: "first question" },
      { role: "assistant", content: "b".repeat(16_000) },
      { role: "user", content: "second question" },
      { role: "assistant", content: "c".repeat(16_000) },
      { role: "user", content: "Latest complete question" },
    ];
    const request = boundTutorHistory(transcript);
    expect(request).toEqual(transcript.slice(1));
    expect(request.reduce((total, message) => total + message.content.length, 0)).toBeLessThanOrEqual(AI_TUTOR_MAX_CONVERSATION_CHARS);
    expect(transcript[0].content).toHaveLength(16_000);
    expect(request.at(-1)?.content).toBe("Latest complete question");
  });

  it("retains an oversized latest message for the real server schema to reject rather than silently altering it", () => {
    const invalid: TutorHistoryMessage[] = [{ role: "user", content: "x".repeat(40_001) }];
    expect(boundTutorHistory(invalid)).toEqual(invalid);
    expect(boundTutorHistory([])).toEqual([]);
  });
});

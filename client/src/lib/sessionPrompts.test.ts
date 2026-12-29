import { describe, expect, it } from "vitest";
import { SESSION_PROMPTS, takeSessionPromptTurn } from "./sessionPrompts";

function memory(initial?: string) {
  const values = new Map<string, string>(initial === undefined ? [] : [["echelon_session_prompt_turn", initial]]);
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } };
}

describe("requests at the end of a practice session", () => {
  it("asks one thing per finished session and gives each request its turn", () => {
    const storage = memory();
    const asked = Array.from({ length: 7 }, () => takeSessionPromptTurn(storage));
    expect(asked).toEqual(["suggestion", "pulse", "review", "suggestion", "pulse", "review", "suggestion"]);
    expect(new Set(asked)).toEqual(new Set(SESSION_PROMPTS));
  });

  it("starts again from the first request when the saved turn is unusable", () => {
    for (const saved of ["banana", "-1", "1.5", ""]) expect(takeSessionPromptTurn(memory(saved))).toBe("suggestion");
    expect(takeSessionPromptTurn(memory("5"))).toBe("review");
  });

  it("still asks when the browser has no storage", () => {
    const blocked = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };
    expect(takeSessionPromptTurn(blocked)).toBe("suggestion");
  });
});

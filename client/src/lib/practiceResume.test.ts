import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  clearPracticeResume, paidPracticeAddress, paidPracticePosition, practiceItemSignature, practiceResumeScope, readPracticeResume, writePracticeResume,
  type PracticeResumeDraft, type ResumeItem,
} from "./practiceResume";

class MemoryStorage {
  data = new Map<string, string>();
  getItem(k: string) { return this.data.get(k) ?? null; }
  setItem(k: string, v: string) { this.data.set(k, v); }
  removeItem(k: string) { this.data.delete(k); }
}

let tab: MemoryStorage, disk: MemoryStorage;
const question = { question: "Synthetic private practice prompt", options: ["blue", "red"], correctIndex: 1 };
const item = (id: number, confirmed = false): ResumeItem => ({
  id, selected: confirmed ? 1 : null, confidence: null, confirmed, signature: practiceItemSignature(question),
});
const draft = (id: number): PracticeResumeDraft => ({ history: [item(1, true)], current: item(id), forward: [] });
beforeEach(() => {
  tab = new MemoryStorage(); disk = new MemoryStorage();
  vi.stubGlobal("sessionStorage", tab); vi.stubGlobal("localStorage", disk);
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

it("keeps verified courses and actors separate and writes neither account identity nor question content", async () => {
  const k = (await practiceResumeScope("operator@example.test|oit", true))!;
  const d = { ...draft(2), token: "sensitive", current: { ...item(2), question } };
  writePracticeResume(k, d);
  vi.stubGlobal("sessionStorage", new MemoryStorage());
  expect(readPracticeResume(k)).toEqual(draft(2));
  expect(readPracticeResume((await practiceResumeScope("operator@example.test|wt", true))!)).toBeNull();
  expect(readPracticeResume((await practiceResumeScope("other@example.test|oit", true))!)).toBeNull();
  expect(JSON.stringify([...disk.data])).not.toMatch(/operator|example|private practice prompt|sensitive|blue|red"/);
});

it("keeps anonymous progress in its own tab and expires stale data", async () => {
  const key = (await practiceResumeScope("preview|oit"))!;
  vi.useFakeTimers(); vi.setSystemTime(new Date("2026-06-05T12:00:00Z"));
  writePracticeResume(key, draft(2));
  expect(disk.data.size).toBe(0);
  expect(readPracticeResume(key)).toEqual(draft(2));
  vi.advanceTimersByTime(24 * 60 * 60 * 1000);
  expect(readPracticeResume(key)).toBeNull();
  expect(tab.data.size).toBe(0);
});

it("preserves a newer saved tab when an older tab writes or resets", async () => {
  const key = (await practiceResumeScope("paid|oit", true))!;
  writePracticeResume(key, draft(2));
  const other = new MemoryStorage();
  vi.stubGlobal("sessionStorage", other);
  expect(readPracticeResume(key)).toEqual(draft(2));
  writePracticeResume(key, draft(3));
  vi.stubGlobal("sessionStorage", tab);
  writePracticeResume(key, draft(4));
  expect(readPracticeResume(key)).toEqual(draft(4));
  clearPracticeResume(key);
  vi.stubGlobal("sessionStorage", new MemoryStorage());
  expect(readPracticeResume(key)).toEqual(draft(3));
  clearPracticeResume(key);
  expect(disk.data.size).toBe(0);
});

it("rejects corrupt or contradictory answers without making storage a prerequisite for practice", async () => {
  const key = (await practiceResumeScope("anon"))!;
  writePracticeResume(key, { ...draft(2), current: item(1, false) });
  expect(readPracticeResume(key)).toBeNull();
  writePracticeResume(key, { history: [item(1, true), item(2, true)], current: item(1, true), forward: [item(3), item(2, true)] });
  const name = [...tab.data.keys()][0];
  expect(readPracticeResume(key)?.forward).toHaveLength(2);
  tab.setItem(name, "{invalid json");
  expect(readPracticeResume(key)).toBeNull();
  vi.stubGlobal("sessionStorage", { getItem() { throw Error("storage unavailable"); } });
  expect(() => writePracticeResume(key, draft(2))).not.toThrow();
  expect(readPracticeResume(key)).toBeNull();
});

it("invalidates a draft when the answer order, keyed choice or diagram changes", () => {
  const original = practiceItemSignature(question);
  for (const changed of [
    { ...question, options: ["red", "blue"] }, { ...question, correctIndex: 0 }, { ...question, diagramId: "revised" },
  ]) expect(practiceItemSignature(changed)).not.toBe(original);
});

it("skips hashing in environments without tab storage", async () => {
  const digest = vi.fn();
  vi.stubGlobal("sessionStorage", undefined);
  vi.stubGlobal("crypto", { subtle: { digest } });
  expect(await practiceResumeScope("paid|oit", true)).toBeNull();
  expect(digest).not.toHaveBeenCalled();
});

it("accepts only the available untimed practice settings, without retaining extra fields", async () => {
  const key = (await practiceResumeScope("paid|course", true))!;
  const selection = { sessionSize: 30, difficulty: "hard", calcOnly: true, module: "Pumps" } as const;
  const cleanDraft = { ...draft(2), selection };
  const extra = { ...selection, token: "private" };
  writePracticeResume(key, { ...draft(2), selection: extra });
  expect(readPracticeResume(key)).toEqual(cleanDraft);
  for (const change of [{ sessionSize: 0 }, { sessionSize: 500 }, { difficulty: "extreme" },
    { module: " ".repeat(256) }, { calcOnly: "false" }]) {
    writePracticeResume(key, { ...draft(3), selection: { ...selection, ...change } } as PracticeResumeDraft);
    expect(readPracticeResume(key)).toEqual(cleanDraft);
  }
  expect(JSON.stringify([...disk.data])).not.toContain("private");
});


it("provides only a matching course’s position without claiming the draft for this tab", async () => {
  const actor = JSON.stringify({ identity: "synthetic@example.test", courseKey: "oit" });
  const address = paidPracticeAddress("oit", actor, false);
  expect(address).toBe(JSON.stringify(["oit", actor, false, "paid-standard"]));
  expect(paidPracticeAddress("oit", actor, false, null)).toBe(address);
  const filtered = paidPracticeAddress("oit", actor, false, "Treatment");
  expect(filtered).not.toBe(address);
  expect(filtered).not.toBe(paidPracticeAddress("oit", actor, false, "Collection"));
  const scope = (await practiceResumeScope(address, true))!;
  writePracticeResume(scope, { ...draft(2), selection: { sessionSize: 15, module: null, calcOnly: false, difficulty: "all" } });
  tab = new MemoryStorage();
  vi.stubGlobal("sessionStorage", tab);
  expect(await paidPracticePosition(address)).toEqual({ current: 2, total: 15 });
  expect(await paidPracticePosition(paidPracticeAddress("oit", "other-actor", false))).toBeNull();
  expect(await paidPracticePosition(paidPracticeAddress("oit", actor, true))).toBeNull();
  expect(await paidPracticePosition(paidPracticeAddress("wt", actor, false))).toBeNull();
  expect(tab.data.size).toBe(0);
});

import { describe, expect, it, vi } from "vitest";
import {
  enqueuePracticeSave,
  listPendingPracticeSaves,
  onPracticeRetryConfirmed,
  practiceSaveInput,
  retryPendingPracticeSave,
  type PendingPracticeSave,
} from "./practiceSaveOutbox";

const scope = { identity: "user:101", courseKey: "oit" };
function storage() {
  const data = new Map<string, string>();
  return {
    get length() { return data.size; },
    key: (index: number) => [...data.keys()][index] ?? null,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); },
  };
}
function originalItem(): PendingPracticeSave {
  return {
    version: 1, idempotencyVersion: 1,
    operationId: "550e8400-e29b-41d4-a716-446655440001",
    scope, examType: "oit", bankKey: "oit", questionId: 4, selectedIndex: 2,
    quizMode: "standard", sessionId: "550e8400-e29b-41d4-a716-446655440000",
    confidence: "low", bookmarked: false,
    attemptToken: `e30.${btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 }))}.synthetic`,
    createdAt: 1,
  };
}

describe("practice retry acknowledgement-only reconciliation", () => {
  it("does not let reconciliation permission authorize an inactive dispatch", async () => {
    const db = storage(), original = originalItem();
    enqueuePracticeSave(db, original);
    const save = vi.fn(), observer = vi.fn(), canReconcile = vi.fn(() => true);
    const unsubscribe = onPracticeRetryConfirmed(observer);
    try {
      expect(await retryPendingPracticeSave(db, scope, original.operationId, save, () => false, canReconcile))
        .toContain("No retry was sent");
      expect(save).not.toHaveBeenCalled();
      expect(canReconcile).not.toHaveBeenCalled();
      expect(observer).not.toHaveBeenCalled();
      expect(listPendingPracticeSaves(db, scope)).toEqual([original]);
    } finally { unsubscribe(); }
  });

  it.each(["legacy", "retained", "retired"] as const)("uses %s permission only after a successful held response", async permission => {
    const db = storage(), original = originalItem();
    enqueuePracticeSave(db, original);
    let active = true;
    let release!: (result: { success: boolean }) => void;
    const save = vi.fn(() => new Promise<{ success: boolean }>(resolve => { release = resolve; }));
    const observer = vi.fn(), canReconcile = vi.fn(() => permission === "retained");
    const unsubscribe = onPracticeRetryConfirmed(observer);
    try {
      const retry = permission === "legacy"
        ? retryPendingPracticeSave(db, scope, original.operationId, save, () => active)
        : retryPendingPracticeSave(db, scope, original.operationId, save, () => active, canReconcile);
      expect(save.mock.calls).toEqual([[practiceSaveInput(original)]]);
      expect(observer).not.toHaveBeenCalled();
      expect(canReconcile).not.toHaveBeenCalled();
      active = false;
      release({ success: true });
      expect(await retry).toContain("Answer confirmed saved");
      expect(listPendingPracticeSaves(db, scope)).toEqual([]);
      if (permission === "retained") expect(observer.mock.calls).toEqual([[original]]);
      else expect(observer).not.toHaveBeenCalled();
      expect(canReconcile).toHaveBeenCalledTimes(permission === "legacy" ? 0 : 1);
      expect(save).toHaveBeenCalledTimes(1);
    } finally { unsubscribe(); }
  });

  it.each(["denied", "lost"] as const)("does not notify observers for a %s acknowledgement", async result => {
    const db = storage(), original = originalItem();
    enqueuePracticeSave(db, original);
    const observer = vi.fn(), canReconcile = vi.fn(() => true);
    const unsubscribe = onPracticeRetryConfirmed(observer);
    try {
      await retryPendingPracticeSave(db, scope, original.operationId, async () => {
        if (result === "lost") throw Error("synthetic acknowledgement loss");
        return { success: false };
      }, () => true, canReconcile);
      expect(observer).not.toHaveBeenCalled();
      expect(canReconcile).not.toHaveBeenCalled();
      expect(listPendingPracticeSaves(db, scope)).toEqual([original]);
    } finally { unsubscribe(); }
  });
});

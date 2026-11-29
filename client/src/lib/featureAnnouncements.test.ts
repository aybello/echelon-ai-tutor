import { afterEach, describe, expect, it, vi } from "vitest";
import {
  announcementPreferenceKey,
  announcementScopeKey,
  createAnnouncementViewGuard,
  readAnnouncementPreference,
  writeAnnouncementPreference,
} from "./featureAnnouncements";

const manager = (identityKey = "manager@example.test", organizationId: number | string = 7) => announcementScopeKey({ audience: "manager", identityKey, organizationId })!;
function storage() {
  const data = new Map<string, string>();
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value); } };
}
afterEach(() => vi.unstubAllGlobals());

describe("announcement scope and browser-local preferences", () => {
  it("normalizes server email while separating account and organization namespaces", () => {
    expect(manager(" Manager@Example.Test ")).toBe(manager());
    expect(manager("other@example.test")).not.toBe(manager());
    expect(manager(undefined, 8)).not.toBe(manager());
    expect(manager("a:b", "c")).not.toBe(manager("a", "b:c"));
    expect(manager()).not.toContain("manager@example.test");
    expect(manager()).toContain("manager%40example.test");
    expect(announcementScopeKey({ audience: "learner", identityKey: "manager@example.test", organizationId: 7 })).not.toBe(manager());
  });

  it("fails closed for unresolved identity, missing manager organization and unsupported audiences", () => {
    for (const identityKey of [null, undefined, "", "  "]) expect(announcementScopeKey({ audience: "manager", identityKey, organizationId: 7 })).toBeNull();
    for (const organizationId of [null, undefined, " ", 0, NaN, -1, Infinity]) expect(announcementScopeKey({ audience: "manager", identityKey: "valid@example.test", organizationId })).toBeNull();
    expect(announcementScopeKey({ audience: "applicant" as "manager", identityKey: "valid@example.test", organizationId: 7 })).toBeNull();
    expect(manager("\uD800")).toBeNull();
    expect(announcementScopeKey({ audience: "learner", identityKey: "learner@example.test" })).toBeTruthy();
  });

  it("keeps seen/dismissed values isolated by account, org and announcement", () => {
    const local = storage();
    const key = announcementPreferenceKey(manager(), "training-desk-v1");
    const preference = { version: 1 as const, seenAt: 100, dismissedAt: 200 };
    expect(writeAnnouncementPreference(key, preference, local)).toBe(true);
    expect(readAnnouncementPreference(key, local)).toEqual(preference);
    for (const other of [announcementPreferenceKey(manager("other@example.test"), "training-desk-v1"), announcementPreferenceKey(manager(undefined, 8), "training-desk-v1"), announcementPreferenceKey(manager(), "training-desk-v2")]) {
      expect(readAnnouncementPreference(other, local)).toEqual({ version: 1 });
    }
  });

  it("never reads a stale stored identity to build scope", () => {
    const getItem = vi.fn(() => "old-manager@example.test");
    vi.stubGlobal("window", { localStorage: { getItem } });
    expect(announcementScopeKey({ audience: "manager", identityKey: null, organizationId: 7 })).toBeNull();
    expect(manager("new-manager@example.test")).toContain("new-manager%40example.test");
    expect(getItem).not.toHaveBeenCalled();
  });

  it.each(["bad-json", "null", "[]", '{"version":2,"dismissedAt":100}', '{"version":1,"seenAt":"100","dismissedAt":-1}'])("safely ignores malformed storage %s", raw => {
    const local = storage(); local.setItem("key", raw);
    const result = readAnnouncementPreference("key", local);
    expect(result.dismissedAt).toBeUndefined();
    expect(result.seenAt).toBeUndefined();
  });

  it("contains get/set failures, including localStorage property getter failures", () => {
    const broken = { getItem() { throw Error("blocked"); }, setItem() { throw Error("quota"); } };
    expect(readAnnouncementPreference("key", broken)).toEqual({ version: 1 });
    expect(writeAnnouncementPreference("key", { version: 1, dismissedAt: 10 }, broken)).toBe(false);
    vi.stubGlobal("window", { get localStorage() { throw Error("blocked getter"); } });
    expect(readAnnouncementPreference("key")).toEqual({ version: 1 });
    expect(writeAnnouncementPreference("key", { version: 1 })).toBe(false);
  });

  it("is safe without a browser", () => {
    vi.stubGlobal("window", undefined);
    expect(readAnnouncementPreference("key")).toEqual({ version: 1 });
    expect(writeAnnouncementPreference("key", { version: 1 })).toBe(false);
  });

  it("guards exposure in memory per mounted scope, independently of storage", () => {
    const a = createAnnouncementViewGuard(); const b = createAnnouncementViewGuard();
    expect(a("training-desk-v1")).toBe(true);
    expect(a("training-desk-v1")).toBe(false);
    expect(a("another-feature")).toBe(true);
    expect(b("training-desk-v1")).toBe(true);
  });
});

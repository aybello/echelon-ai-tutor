import { useCallback, useEffect, useMemo, useState } from "react";
import { GUIDE_REGISTRY, GUIDE_STEPS, type GuideId, type GuideJurisdiction, type GuideLevel } from "@/lib/guideRegistry";

const STORAGE_KEY = "echelon_process_guides_v1";
const CHANGE_EVENT = "echelon:guide-progress";

export interface GuideProgressRecord {
  viewedStepIds: string[];
  completedStepIds: string[];
  bookmarkedStepIds: string[];
  lastStepId: string | null;
  lastVisitedAt: string | null;
}

interface GuideProgressStore {
  version: 1;
  preferences: {
    jurisdiction: GuideJurisdiction;
    level: GuideLevel;
  };
  guides: Partial<Record<GuideId, GuideProgressRecord>>;
}

const DEFAULT_STORE: GuideProgressStore = {
  version: 1,
  preferences: { jurisdiction: "ontario", level: "1" },
  guides: {},
};

function unique(values: string[]): string[] {
  return Array.from(new Set(values));
}

function normalizeRecord(id: GuideId, value?: Partial<GuideProgressRecord>): GuideProgressRecord {
  const valid = (key: unknown): key is string => typeof key === "string" && Object.hasOwn(GUIDE_STEPS[id], key);
  const list = (keys: unknown) => Array.isArray(keys) ? unique(keys.filter(valid)) : [];
  return {
    viewedStepIds: list(value?.viewedStepIds),
    completedStepIds: list(value?.completedStepIds),
    bookmarkedStepIds: list(value?.bookmarkedStepIds),
    lastStepId: valid(value?.lastStepId) ? value.lastStepId : null,
    lastVisitedAt: typeof value?.lastVisitedAt === "string" && Number.isFinite(Date.parse(value.lastVisitedAt))
      ? value.lastVisitedAt : null,
  };
}

// Storage can be disabled or full. Keep this tab usable without claiming
// that those changes survived a reload.
let tabStore: GuideProgressStore | undefined;
export function readGuideProgressStore(): GuideProgressStore {
  if (typeof window === "undefined") return DEFAULT_STORE;
  if (tabStore) return tabStore;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STORE;
    const parsed = JSON.parse(raw) as Partial<GuideProgressStore>;
    const guides: GuideProgressStore["guides"] = {};
    for (const { id } of GUIDE_REGISTRY) {
      const record = parsed.guides?.[id];
      if (record) guides[id] = normalizeRecord(id, record);
    }
    return {
      version: 1,
      preferences: {
        jurisdiction: parsed.preferences?.jurisdiction === "wpi" ? "wpi" : "ontario",
        level: ["oit", "1", "2", "3", "4"].includes(parsed.preferences?.level ?? "")
          ? parsed.preferences!.level
          : "1",
      },
      guides,
    };
  } catch {
    return DEFAULT_STORE;
  }
}

function writeGuideProgressStore(store: GuideProgressStore): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    tabStore = undefined;
  } catch {
    tabStore = store;
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
}

export function getGuideResumeStep(guideId: GuideId, validStepIds: string[]): string | null {
  const requested = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("step");
  if (requested && validStepIds.includes(requested)) return requested;
  const lastStepId = readGuideProgressStore().guides[guideId]?.lastStepId;
  return lastStepId && validStepIds.includes(lastStepId) ? lastStepId : null;
}

export function shouldResumeGuide(): boolean {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get("resume") === "1";
}

export function useGuideOverview() {
  const [store, setStore] = useState<GuideProgressStore>(() => readGuideProgressStore());

  useEffect(() => {
    const refresh = () => setStore(readGuideProgressStore());
    window.addEventListener(CHANGE_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(CHANGE_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  return { ...store, sessionOnly: !!tabStore };
}

export function useGuideProgress(guideId: GuideId, totalSteps: number, currentStepId?: string) {
  const [store, setStore] = useState<GuideProgressStore>(() => readGuideProgressStore());

  const persist = useCallback((next: GuideProgressStore) => {
    setStore(next);
    writeGuideProgressStore(next);
  }, []);

  useEffect(() => {
    if (!currentStepId) return;
    const latest = readGuideProgressStore();
    const current = normalizeRecord(guideId, latest.guides[guideId]);
    const nextRecord: GuideProgressRecord = {
      ...current,
      viewedStepIds: unique([...current.viewedStepIds, currentStepId]),
      lastStepId: currentStepId,
      lastVisitedAt: new Date().toISOString(),
    };
    // Reopening a saved step, even the same one, makes this guide the most recent.
    persist({ ...latest, guides: { ...latest.guides, [guideId]: nextRecord } });
  }, [currentStepId, guideId, persist]);

  useEffect(() => {
    const refresh = () => setStore(readGuideProgressStore());
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);

  const record = normalizeRecord(guideId, store.guides[guideId]);
  const progressPercent = totalSteps > 0
    ? Math.round((record.completedStepIds.length / totalSteps) * 100)
    : 0;

  const updateRecord = useCallback((updater: (record: GuideProgressRecord) => GuideProgressRecord) => {
    const latest = readGuideProgressStore();
    const current = normalizeRecord(guideId, latest.guides[guideId]);
    persist({ ...latest, guides: { ...latest.guides, [guideId]: updater(current) } });
  }, [guideId, persist]);

  const toggleComplete = useCallback((stepId: string) => {
    updateRecord((current) => ({
      ...current,
      completedStepIds: current.completedStepIds.includes(stepId)
        ? current.completedStepIds.filter((id) => id !== stepId)
        : unique([...current.completedStepIds, stepId]),
    }));
  }, [updateRecord]);

  const toggleBookmark = useCallback((stepId: string) => {
    updateRecord((current) => ({
      ...current,
      bookmarkedStepIds: current.bookmarkedStepIds.includes(stepId)
        ? current.bookmarkedStepIds.filter((id) => id !== stepId)
        : unique([...current.bookmarkedStepIds, stepId]),
    }));
  }, [updateRecord]);

  const setJurisdiction = useCallback((jurisdiction: GuideJurisdiction) => {
    const latest = readGuideProgressStore();
    const level = jurisdiction === "wpi" && latest.preferences.level === "oit"
      ? "1"
      : latest.preferences.level;
    persist({ ...latest, preferences: { jurisdiction, level } });
  }, [persist]);

  const setLevel = useCallback((level: GuideLevel) => {
    const latest = readGuideProgressStore();
    persist({ ...latest, preferences: { ...latest.preferences, level } });
  }, [persist]);

  return useMemo(() => ({
    record,
    progressPercent,
    preferences: store.preferences,
    isCurrentComplete: currentStepId ? record.completedStepIds.includes(currentStepId) : false,
    isCurrentBookmarked: currentStepId ? record.bookmarkedStepIds.includes(currentStepId) : false,
    toggleComplete,
    toggleBookmark,
    setJurisdiction,
    setLevel,
  }), [
    currentStepId,
    progressPercent,
    record,
    setJurisdiction,
    setLevel,
    store.preferences,
    toggleBookmark,
    toggleComplete,
  ]);
}

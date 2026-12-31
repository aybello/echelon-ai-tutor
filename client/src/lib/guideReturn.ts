import { useHistoryState } from "wouter/use-browser-location";

// Keep free text off URLs, analytics and links shared outside the tab.
// A position describes a public control, never a navigation destination.
export type GuideReturn = { search: string; saved: boolean; target?: string; offset?: number };
export type GuideHistory = { guideList?: GuideReturn };

export function useGuideReturn(): GuideReturn | undefined {
  const saved = useHistoryState<GuideHistory | null>()?.guideList;
  if (!saved || typeof saved.search !== "string" || typeof saved.saved !== "boolean") return;
  return {
    search: saved.search.slice(0, 150),
    saved: saved.saved,
    target: typeof saved.target === "string" ? saved.target : undefined,
    offset: Number.isFinite(saved.offset) ? saved.offset : undefined,
  };
}

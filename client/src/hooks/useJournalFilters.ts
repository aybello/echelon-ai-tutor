import { useEffect, useLayoutEffect, useState } from "react";

type ListEntry = { path: string; query: string; category: string; top: number };

// Bind the search to this history entry. No query text in links, analytics,
// cookies or local storage. Preserve other state owned by the router.
export function useJournalFilters<T extends string>(categories: readonly T[], ready = true) {
  const [saved] = useState<ListEntry | undefined>(() => {
    if (typeof window === "undefined") return;
    const state = window.history.state?.journal;
    if (state?.path === location.pathname && typeof state.query === "string" &&
        categories.includes(state.category) && Number.isFinite(state.top)) return state;
  });
  const [category, setCategory] = useState<T>((saved?.category ?? "All") as T);
  const [query, setQuery] = useState(saved?.query ?? "");
  useLayoutEffect(() => {
    if (!ready) return;
    function remember() {
      try {
        const journal = { path: location.pathname, query, category, top: window.scrollY };
        history.replaceState({ ...history.state, journal }, "");
      } catch { /* Restricted history should not prevent filtering. */ }
    }
    // Capture before a Link pushes the article onto the history stack.
    document.addEventListener("click", remember, true);
    window.addEventListener("pagehide", remember);
    return () => {
      document.removeEventListener("click", remember, true);
      window.removeEventListener("pagehide", remember);
    };
  }, [category, query, ready]);
  useEffect(() => {
    if (!ready || !saved?.top) return;
    // The browser restores its previous document offset as it commits Back.
    // Wait for the filtered list to lay out before applying our entry offset.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => window.scrollTo({ top: saved.top, behavior: "instant" }));
    });
    return () => cancelAnimationFrame(frame);
  }, [ready, saved]);
  return { category, setCategory, query, setQuery };
}

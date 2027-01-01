import { useEffect, useLayoutEffect, useRef } from "react";

type Board = "CA" | "US";
type Search = { keyword: string; location: string };
type Filters = { board: Board; region: string; page: number; search: Search };
type JobsEntry = Filters & { path: string; top: number; focus?: string };

/** The list belongs to one history entry. Never serialize a job, a qualification
 * check, a form draft or a pasted description. Only public list filters belong here. */
export function jobsEntry(board: Board): JobsEntry | undefined {
  if (typeof window === "undefined") return;
  const entry = window.history?.state?.jobs;
  if (!entry || entry.board !== board || entry.path !== window.location.pathname ||
      typeof entry.region !== "string" || !Number.isSafeInteger(entry.page) || entry.page < 1 ||
      !Number.isFinite(entry.top) || entry.top < 0 ||
      ![entry.search?.keyword, entry.search?.location].every(v => typeof v === "string" && v.length <= 100) ||
      (entry.focus != null && typeof entry.focus !== "string")) return;
  const { region, page, path, focus, top, search: { keyword, location } } = entry;
  return { board, region, page, path, focus, top, search: { keyword, location } };
}

/** Capture before Wouter changes the active entry. Wait for the filtered
 * results to mount before restoring focus and position, including after reload. */
export function useJobsReturn(saved: JobsEntry | undefined, filters: Filters, ready: boolean) {
  const { board, region, page, search: { keyword, location } } = filters;
  const restored = useRef<JobsEntry | undefined>(undefined);
  useLayoutEffect(() => {
    const path = window.location.pathname;
    const previous = jobsEntry(board);
    const unchanged = previous?.region === region && previous.page === page &&
      previous.search.keyword === keyword && previous.search.location === location;
    let focus = unchanged ? previous.focus : undefined;
    function remember() {
      if (window.location.pathname !== path || history.state?.jobDetail) return;
      try {
        const jobs = { board, path, region, page, search: { keyword, location }, focus, top: window.scrollY };
        history.replaceState({ ...history.state, jobs }, "");
      } catch { /* Restricted history must not prevent browsing. */ }
    }
    function capture(event: MouseEvent) {
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>("a, [data-job-focus]") : null;
      if (!target) return;
      focus = target.dataset.jobFocus ?? focus;
      remember();
    }
    document.addEventListener("click", capture, true);
    window.addEventListener("pagehide", remember);
    return () => {
      document.removeEventListener("click", capture, true);
      window.removeEventListener("pagehide", remember);
    };
  }, [board, region, page, keyword, location]);

  useEffect(() => {
    if (!ready || !saved || restored.current === saved || saved.region !== region || saved.page !== page ||
        saved.search.keyword !== keyword || saved.search.location !== location) return;
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        restored.current = saved;
        if (history.state?.jobDetail || window.location.pathname !== saved.path) return;
        if (saved.focus) {
          const link = Array.from(document.querySelectorAll<HTMLElement>("[data-job-focus]"))
            .find(element => element.dataset.jobFocus === saved.focus);
          link?.focus({ preventScroll: true });
        }
        window.scrollTo({ top: saved.top, behavior: "instant" });
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [ready, saved, region, page, keyword, location]);
}

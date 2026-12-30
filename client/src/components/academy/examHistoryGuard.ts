import { useLayoutEffect } from "react";

// Import once at app startup, before wouter subscribes. In Chromium a listener
// added only after editing can run after the router has unmounted the player.
// Only a mounted, dirty exam supplies a callback. Never put responses in history.
let protectExam: ((event: PopStateEvent) => void) | undefined;
if (typeof window !== "undefined") {
  window.addEventListener("popstate", event => protectExam?.(event), true);
}

export function useExamHistoryGuard(dirty: boolean, confirmLeave: () => boolean) {
  useLayoutEffect(() => {
    if (!dirty) return;
    const url = location.href;
    const state = history.state;
    const onPop = (event: PopStateEvent) => {
      if (location.href === url || confirmLeave()) return;
      // The URL has already changed. Restore this entry synchronously before
      // any route listener can observe the destination and drop the draft.
      event.stopImmediatePropagation();
      history.pushState(state, "", url);
    };
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    protectExam = onPop;
    window.addEventListener("beforeunload", beforeUnload);
    return () => {
      if (protectExam === onPop) protectExam = undefined;
      window.removeEventListener("beforeunload", beforeUnload);
    };
  }, [dirty, confirmLeave]);
}

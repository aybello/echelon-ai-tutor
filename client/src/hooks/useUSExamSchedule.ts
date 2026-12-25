import { useEffect, useReducer } from "react";
import { US_STATE_CONFIGS } from "@shared/usExamRouting";

// Use the same boundary as resolveUSProgram, including the authority's time
// zone. A single boundary can change several streams at once.
const changes = Object.values(US_STATE_CONFIGS).flatMap(state =>
  state.programs.flatMap(program => program.scheduledChange
    ? [{ code: state.code, at: Date.parse(program.scheduledChange.effectiveFrom) }]
    : []),
).filter(change => Number.isFinite(change.at)).sort((a, b) => a.at - b.at);

export function nextUSExamChange(code: string | undefined, now = Date.now()) {
  return changes.find(change => (code === "*" || code === change.code) && change.at > now)?.at;
}

export function watchUSExamChange(at: number, refresh: () => void) {
  let timer: number | undefined;
  function stop() {
    window.clearTimeout(timer);
    window.removeEventListener("focus", check);
    window.removeEventListener("pageshow", check);
    document.removeEventListener("visibilitychange", check);
  }
  function check() {
    window.clearTimeout(timer);
    const remaining = at - Date.now();
    if (remaining <= 0) {
      stop();
      refresh();
    } else {
      // Browser timeouts overflow beyond about 24.8 days.
      timer = window.setTimeout(check, Math.min(remaining, 2_147_483_647));
    }
  }
  window.addEventListener("focus", check);
  window.addEventListener("pageshow", check);
  document.addEventListener("visibilitychange", check);
  check();
  return stop;
}

/** Refresh discovery in place. Include the return value in catalogue memos.
 * Never reload the page or change the form for a mock already in progress. */
export function useUSExamSchedule(code: string | undefined) {
  const [, refresh] = useReducer((value: number) => value + 1, 0);
  const next = nextUSExamChange(code);
  useEffect(() => next === undefined ? undefined : watchUSExamChange(next, refresh), [next]);
  return next;
}

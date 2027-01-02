import { useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { Bookmark, ChevronRight, RefreshCw } from "lucide-react";
import { practiceKeys, practiceTopics } from "./practiceTopics";
import { reviewSelection } from "./bookmarkSession";
import "./practiceBookmarks.css";

type Props = {
  scope: Parameters<typeof practiceKeys>[0] | null;
  session: Parameters<typeof reviewSelection>[2];
  current: string;
  practice: Parameters<typeof practiceTopics>[1];
  read: (signal: AbortSignal) => Promise<readonly string[]>;
  set: (id: string, bookmarked: boolean, signal: AbortSignal) => Promise<void>;
  onReview: (ids: readonly string[]) => void;
};
type Status = "loading" | "pending" | "ready" | "unconfirmed" | "unavailable";

// Mount beside the confirmed item. The list is the current authorized paper.
// Hide controls during an identity change or if the item is no longer offered.
export function PracticeBookmarks({ scope, ...props }: Props) {
  if (!scope || !props.practice.some(item => item.id === props.current))
    return null;
  practiceTopics(scope.paper, props.practice);
  const key = JSON.stringify([practiceKeys(scope).mount, props.current]);
  return <Controls key={key} {...props} />;
}

function Controls({
  current,
  session,
  practice,
  read,
  set,
  onReview,
}: Omit<Props, "scope">) {
  const [ids, update] = useState<string[]>([]);
  const [status, show] = useState<Status>("loading");
  const active = useRef<{
    controller: AbortController;
    writing: boolean;
  } | null>(null);
  const selected = ids.includes(current);
  const review = reviewSelection(practice, ids, session);
  const failed = status === "unavailable" || status === "unconfirmed";
  const busy = status === "loading" || status === "pending";

  // Even a rejected request may already have committed. A retry reads the
  // current state before the learner decides whether to try a change again.
  async function sync(wanted?: boolean) {
    if (active.current) {
      // On return, supersede an outdated read. A write in progress already
      // reads back its result, so never send it twice.
      if (wanted !== undefined || active.current.writing) return;
      active.current.controller.abort();
    }
    const controller = new AbortController();
    const request = { controller, writing: wanted !== undefined };
    active.current = request;
    const { signal } = controller;
    const saving = wanted !== undefined;
    show(saving ? "pending" : "loading");
    function fail() {
      if (signal.aborted) return;
      controller.abort();
      active.current = null;
      show(saving ? "unconfirmed" : "unavailable");
    }
    const timer = window.setTimeout(fail, 15000);
    signal.addEventListener("abort", () => window.clearTimeout(timer), {
      once: true,
    });
    try {
      if (saving) await set(current, wanted, signal);
      if (signal.aborted) return;
      request.writing = false;
      const saved = await read(signal);
      if (signal.aborted) return;
      if (
        !Array.isArray(saved) ||
        !saved.every(id => typeof id === "string" && id)
      )
        throw new Error();
      const present = new Set(saved);
      if (saving && present.has(current) !== wanted) throw new Error();
      update(practice.filter(row => present.has(row.id)).map(row => row.id));
      show("ready");
    } catch {
      fail();
    } finally {
      window.clearTimeout(timer);
      if (active.current === request) active.current = null;
    }
  }
  const refresh = useEffectEvent(() => {
    void sync();
  });
  useLayoutEffect(() => {
    refresh();
    function restore() {
      if (document.visibilityState === "visible") refresh();
    }
    document.addEventListener("visibilitychange", restore);
    window.addEventListener("pageshow", restore);
    window.addEventListener("online", restore);
    return () => {
      active.current?.controller.abort();
      active.current = null;
      document.removeEventListener("visibilitychange", restore);
      window.removeEventListener("pageshow", restore);
      window.removeEventListener("online", restore);
    };
  }, []);
  return (
    <div
      className="pe-bookmarks"
      role="group"
      aria-label="Practice bookmarks"
      aria-busy={busy}
    >
      {failed ? (
        <>
          <p role="alert">
            {status === "unconfirmed"
              ? "Couldn’t confirm the change. Retry to check your bookmarks."
              : "Couldn’t load bookmarks."}
          </p>
          <button type="button" onClick={() => void sync()}>
            <RefreshCw size={16} aria-hidden="true" />
            Retry
          </button>
        </>
      ) : (
        <>
          <button
            type="button"
            disabled={busy}
            aria-pressed={selected}
            onClick={() => void sync(!selected)}
          >
            <Bookmark
              size={18}
              fill={selected ? "currentColor" : "none"}
              aria-hidden="true"
            />
            {busy
              ? status === "loading"
                ? "Checking…"
                : "Updating…"
              : selected
                ? "Bookmarked"
                : "Bookmark"}
          </button>
          <button
            type="button"
            disabled={busy || review.size === 0}
            onClick={() => onReview([...review])}
          >
            Review saved ({review.size}){" "}
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </>
      )}
    </div>
  );
}

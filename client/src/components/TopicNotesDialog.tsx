import { ArrowLeft, BookOpen } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { useStudyLocale, useStudyText } from "@/lib/studyLocale";
import { HTML_LANG } from "@shared/studyLocale";
import "./TopicNotesDialog.css";

export type NotesSource = "question" | "workspace" | "link";

// Only a click in this quiz creates a Back step. Keep the question and topic
// in memory. History gets one opaque marker, even if the learner reads ten topics.
export function useTopicNotesHistory(questionId: number | string | undefined, confirmed: boolean) {
  const [open, setOpen] = useState<NotesSource | null>(null);
  const entry = useRef<{ token: string; questionId?: number | string; source: "workspace" | "question" } | null>(null);

  function show(source: NotesSource) {
    if (source !== "link") {
      try {
        const token = crypto.randomUUID();
        window.history.pushState({ quizNotes: token }, "");
        entry.current = { token, questionId, source };
      } catch {
        // The return button and Escape still work if history is restricted.
        entry.current = null;
      }
    }
    setOpen(source);
  }

  useEffect(() => {
    function navigate(event: PopStateEvent) {
      const owned = entry.current;
      if (!owned) return;
      // Forward may revisit our entry after the learner has moved on.
      if (event.state?.quizNotes === owned.token && owned.questionId === questionId &&
          (owned.source === "workspace" || confirmed)) {
        setOpen(owned.source);
      } else {
        setOpen(previous => previous === "link" ? previous : null);
      }
    }
    window.addEventListener("popstate", navigate);
    return () => window.removeEventListener("popstate", navigate);
  }, [questionId, confirmed]);

  function close() {
    setOpen(null);
    try {
      const history = window.history;
      if (open && open !== "link" && entry.current && history.state?.quizNotes === entry.current.token) {
        history.back();
      } else if (open === "link") {
        const url = new URL(window.location.href);
        if (url.searchParams.get("panel") === "notes") {
          url.searchParams.delete("panel");
          history.replaceState(history.state, "", url.pathname + url.search + url.hash);
        }
      }
    } catch {
      // Never navigate away from the question to dismiss the reader.
    }
  }

  return { open, show, close };
}

export default function TopicNotesDialog({ courseLabel, position, onDismiss, returnFocus, suspended = false, children }: {
  courseLabel: string;
  position: number;
  onDismiss: () => void;
  returnFocus: RefObject<HTMLElement | null>;
  suspended?: boolean;
  children: ReactNode;
}) {
  const t = useStudyText();
  const locale = useStudyLocale();
  const title = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const lastScroll = useRef(0);
  useLayoutEffect(() => {
    // An open modal is in the browser's top layer. Close it during account
    // verification, retaining the reader only in this owner's mounted round.
    if (suspended) return;
    const element = dialog.current!;
    const region = body.current!;
    element.showModal();
    region.scrollTop = lastScroll.current;
    return () => {
      // Capture synchronously: a programmatic or just-finished scroll may not
      // have dispatched its event before identity verification closes the modal.
      lastScroll.current = region.scrollTop;
      element.close();
      returnFocus.current?.focus({ preventScroll: true });
    };
  }, [returnFocus, suspended]);

  return (
    <dialog ref={dialog} className="quiz-notes" aria-labelledby={title} lang={HTML_LANG[locale]}
      onCancel={event => { event.preventDefault(); onDismiss(); }}
      onClick={event => { if (event.target === event.currentTarget) onDismiss(); }}>
      <div className="quiz-notes-header">
        <div className="quiz-notes-context">
          <BookOpen size={22} aria-hidden />
          <div>
            <h2 id={title}>{t("quiz.notesHeading")}</h2>
            <p>{courseLabel}</p>
          </div>
        </div>
        <button type="button" className="quiz-notes-return" onClick={onDismiss}>
          <ArrowLeft size={18} aria-hidden />
          {t("quiz.backToQuestion", { current: position })}
        </button>
      </div>
      <div ref={body} className="quiz-notes-body" tabIndex={0}
        onScroll={event => { if (!suspended && dialog.current?.open) lastScroll.current = event.currentTarget.scrollTop; }} role="region" aria-label={t("notes.topicsAria")}>
        {children}
      </div>
    </dialog>
  );
}

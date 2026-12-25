import { useEffect, useRef, type ReactNode } from "react";
import { useSearch } from "wouter";
import SiteNav from "./SiteNav";
import "./StudyWorkspace.css";
import "./PracticeWorkspace.css";
import "./QuizPage.css";
import "./FocusedPractice.css";
import "./QuizWorkspacePage.css";

/** Course tabs and stand-alone exercises share the learner workspace.
 * The exercise owns any timer, score or submission handler. */
export default function QuizWorkspacePage({ title, subtitle, navigation, children, currentPath = "/us/courses", className = "" }: {
  title: string; subtitle: string; navigation?: ReactNode; children: ReactNode;
  currentPath?: string; className?: string;
}) {
  const search = useSearch();
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    const anchor = document.getElementById(window.location.hash.slice(1));
    if (anchor && main.current?.contains(anchor)) {
      if (anchor instanceof HTMLDetailsElement) anchor.open = true;
      anchor.scrollIntoView({ block: "start" });
    } else {
      main.current?.scrollTo(0, 0);
      document.getElementById("course-page-heading")?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }, [search]);
  return <div className={`practice-page practice-screen focused-practice learning-redesign quiz-reading-page ${className}`}>
    <SiteNav currentPath={currentPath} />
    <div className="practice-screen-main">
      <header className="practice-header">
        <div className="practice-header-inner">
          <div className="practice-title-row">
            <p className="workspace-eyebrow">{subtitle}</p>
            <h1 id="course-page-heading" tabIndex={-1}>{title}</h1>
          </div>
          {navigation}
        </div>
      </header>
      <main className="practice-content" aria-labelledby="course-page-heading" ref={main} tabIndex={-1}>
        <div className="us-page quiz-reading-content">{children}</div>
      </main>
    </div>
  </div>;
}

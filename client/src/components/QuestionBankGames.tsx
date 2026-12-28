import { useMemo } from "react";
import { useLocation, useSearch } from "wouter";
import type { CourseEntry } from "@shared/courseRegistry";
import { courseProvinceHref, funnelProvince } from "@shared/funnelNavigation";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuestionBank } from "@/hooks/useQuestionBank";
import { adaptCourseQuestionsToInteractiveDrills } from "@/lib/courseInteractiveAdapter";
import FlashcardErrorBoundary from "./FlashcardErrorBoundary";
import { InteractiveDrill } from "./InteractiveDrill";
import PurchaseGate from "./PurchaseGate";
import SiteNav from "./SiteNav";
import "./GameWorkspace.css";
import "./QuestionBankGames.css";

// These drills use only the current course's authorized practice questions.
// Published games and their saved sessions have a separate delivery path.
function BankActivities({ bankKey }: { bankKey: string }) {
  const { questions, isLoading, dbUnavailable, error } = useQuestionBank(bankKey, "full", "practice");
  const examples = useMemo(() => adaptCourseQuestionsToInteractiveDrills(questions).examples, [questions]);
  if (isLoading) return <p role="status">Loading activities…</p>;
  if (dbUnavailable && error) {
    return <div className="bank-games__notice" role="alert">
      <p>We couldn’t load the practice questions for these games.</p>
      <button type="button" onClick={() => window.location.reload()}>Try again</button>
    </div>;
  }
  if (!examples.length) return <p className="bank-games__notice" role="status">
    No questions are available for games in this course right now. Try practice questions or flashcards.
  </p>;
  return <InteractiveDrill examples={examples} />;
}

export default function QuestionBankGames({ course }: { course: CourseEntry }) {
  const [currentPath] = useLocation();
  const search = useSearch();
  const province = funnelProvince(new URLSearchParams(search).get("province"));
  const backPath = courseProvinceHref(course.quizPath, course.courseKey, province, search);
  usePageMeta({
    title: `${course.displayName} Interactive Drills`,
    description: `Quick games based on ${course.displayName} practice questions. Independent exam preparation.`,
    noindex: true,
  });

  return <div className="game-workspace">
    <SiteNav currentPath={currentPath} />
    <FlashcardErrorBoundary examName={`${course.displayName} games`} backPath={backPath}>
      <PurchaseGate examType={course.courseKey} productKey={course.productKey} backPath={backPath}>
        <main className="game-workspace__content bank-games" aria-labelledby="bank-games-title">
          <header className="game-workspace__heading">
            <h1 id="bank-games-title">Practice games<span className="sr-only"> · {course.displayName}</span></h1>
          </header>
          <BankActivities bankKey={course.questionBankKey} />
          <a className="game-workspace__back" href={backPath}>← Practice questions</a>
        </main>
      </PurchaseGate>
    </FlashcardErrorBoundary>
  </div>;
}

import { useMemo } from "react";
import { useSearch } from "wouter";
import type { CourseEntry } from "@shared/courseRegistry";
import { courseProvinceHref, funnelProvince } from "@shared/funnelNavigation";
import { withUSStudyContext } from "@shared/usStudyContext";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuestionBank } from "@/hooks/useQuestionBank";
import { adaptCourseQuestionsToInteractiveDrills } from "@/lib/courseInteractiveAdapter";
import FlashcardErrorBoundary from "./FlashcardErrorBoundary";
import { InteractiveDrill } from "./InteractiveDrill";
import PurchaseGate from "./PurchaseGate";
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
  const search = useSearch();
  const province = funnelProvince(new URLSearchParams(search).get("province"));
  const studyPath = (path: string) => course.examFamily === "ontario"
    ? courseProvinceHref(path, course.courseKey, province, search)
    : withUSStudyContext(path, course.productKey, search);
  const backPath = studyPath(course.quizPath);
  usePageMeta({
    title: `${course.displayName} Interactive Drills`,
    description: `Quick games based on ${course.displayName} practice questions. Independent exam preparation.`,
    noindex: true,
  });

  return <FlashcardErrorBoundary examName={`${course.displayName} games`} backPath={backPath}>
    <PurchaseGate examType={course.courseKey} productKey={course.productKey} backPath={backPath}>
      <main className="bank-games">
        <nav aria-label="Study navigation">
          <a href={backPath}>← Practice questions</a>
          {course.flashcardPath && <a href={studyPath(course.flashcardPath)}>Flashcards</a>}
          <a href={studyPath(course.mockExamPath)}>Mock exam</a>
        </nav>
        <div className="bank-games__workspace">
          <header>
            <p>Practice games</p>
            <h1>{course.displayName}</h1>
          </header>
          <BankActivities bankKey={course.questionBankKey} />
        </div>
      </main>
    </PurchaseGate>
  </FlashcardErrorBoundary>;
}

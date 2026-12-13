import { useMemo } from "react";
import { useParams, useSearch } from "wouter";
import { getCourseByKey } from "@shared/courseRegistry";
import { statePracticeBank, PA_PRACTICE_MOCK, type StatePracticeCourseKey } from "@shared/pennsylvaniaBanks";
import { withUSStudyContext } from "@shared/usStudyContext";
import UsBankQuiz from "./UsBankQuiz";
import MockExamShell from "@/components/MockExamShell";
import FlashcardShell, { type FlashcardQuestion } from "@/components/FlashcardShell";
import FlashcardErrorBoundary from "@/components/FlashcardErrorBoundary";
import PurchaseGate from "@/components/PurchaseGate";
import QuizSkeleton from "@/components/QuizSkeleton";
import { InteractiveDrill } from "@/components/InteractiveDrill";
import { adaptCourseQuestionsToInteractiveDrills } from "@/lib/courseInteractiveAdapter";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuestionBank, useMockExamMetadata } from "@/hooks/useQuestionBank";

type StudyTool = "practice" | "mock" | "flashcards" | "games";
export default function UsBankStudyRoute({ tool }: { tool: StudyTool }) {
  const { courseKey = "" } = useParams<{ courseKey: string }>();
  const bank = statePracticeBank(courseKey);
  const course = getCourseByKey(courseKey);
  if (!bank || !course?.isActive) return <main><h1>Course not found</h1><a href="/us/states">State preparation</a></main>;
  if (tool === "practice") return <UsBankQuiz key={courseKey} courseKey={bank.courseKey} />;
  if (tool === "mock") return <UsBankMock key={courseKey} courseKey={bank.courseKey} />;
  if (tool === "games") return <UsBankGames key={courseKey} courseKey={bank.courseKey} />;
  return <UsBankFlashcards key={courseKey} courseKey={bank.courseKey} />;
}
function UsBankMock({ courseKey }: { courseKey: StatePracticeCourseKey }) {
  const course = getCourseByKey(courseKey)!;
  const bank = statePracticeBank(courseKey)!;
  const { isLoading, dbUnavailable } = useMockExamMetadata(courseKey);
  if (isLoading) return <QuizSkeleton />;
  if (dbUnavailable) return <QuizSkeleton dbUnavailable />;
  return <MockExamShell
    title={`${course.displayName} Practice Mock`}
    badge={`${bank.stateName.toUpperCase()} · INDEPENDENT PRACTICE`}
    noindex
    metaDescription={`Echelon practice session, not an official ${bank.stateName} exam blueprint or prediction.`}
    examQuestions={PA_PRACTICE_MOCK.count}
    examDuration={PA_PRACTICE_MOCK.duration}
    passThreshold={PA_PRACTICE_MOCK.passThreshold}
    moduleTargets={{}}
    moduleColors={{}}
    productKey={courseKey}
    practicePath={course.quizPath}
    practiceLabel={course.shortName}
    formulaPath={course.formulaPath ?? undefined}
    formulaLabel={course.formulaPath ? "Formula sheet" : undefined}
    currentPath={course.mockExamPath}
    infoLine={`Echelon practice settings only: 100 questions, 3 hours, 70% practice target. Not ${bank.stateName} exam requirements.`}
    stream={course.track === "wastewater-collection" || course.track === "wastewater-treatment" ? "wastewater" : "water"}
    showProvinceSelector={false}
    accentColor="#0369A1"
  />;
}
function UsBankGames({ courseKey }: { courseKey: StatePracticeCourseKey }) {
  const course = getCourseByKey(courseKey)!;
  const bank = statePracticeBank(courseKey)!;
  const search = useSearch();
  usePageMeta({
    title: `${course.displayName} Interactive Drills`,
    description: `Quick interactive drills built from the ${bank.stateName} practice bank. Independent preparation, not an official exam.`,
    noindex: true,
  });
  const { questions, isLoading, dbUnavailable } = useQuestionBank(courseKey, "full", "practice");
  // The classic drills (Rapid Swipe, Tap-the-Flaw, Odd-One-Out, Cause-Effect,
  // Before/After) are generated client-side from this bank's own questions via
  // the shared adapter — no trusted interactive-engine content is loaded.
  const examples = useMemo(
    () => adaptCourseQuestionsToInteractiveDrills(questions).examples,
    [questions],
  );
  if (isLoading) return <QuizSkeleton />;
  if (dbUnavailable) return <QuizSkeleton dbUnavailable />;
  return (
    <FlashcardErrorBoundary examName={`${course.displayName} Drills`} backPath={course.quizPath}>
      <PurchaseGate examType={courseKey} productKey={course.productKey} backPath={course.quizPath}>
        <main className="us-bank-games" style={{ maxWidth: 920, margin: "0 auto", padding: "24px 16px" }}>
          <nav style={{ display: "flex", gap: 16, flexWrap: "wrap", marginBottom: 16, fontSize: 14 }} aria-label="Study navigation">
            <a href={withUSStudyContext(course.quizPath, course.productKey, search)} style={{ color: "#0369A1", fontWeight: 700 }}>← Practice questions</a>
            <a href={withUSStudyContext(course.flashcardPath ?? course.quizPath, course.productKey, search)} style={{ color: "#0369A1" }}>Flashcards</a>
            <a href={withUSStudyContext(course.mockExamPath, course.productKey, search)} style={{ color: "#0369A1" }}>Mock exam</a>
          </nav>
          <header style={{ marginBottom: 20 }}>
            <p style={{ textTransform: "uppercase", letterSpacing: "0.08em", fontSize: 12, color: "#0369A1", fontWeight: 800, margin: 0 }}>Interactive drills</p>
            <h1 style={{ fontSize: 26, margin: "6px 0 8px", color: "#0F172A" }}>{course.displayName}</h1>
            <p style={{ color: "#475569", margin: 0, fontSize: 15 }}>
              Fast, low-stakes reps built from your {bank.stateName} practice bank. Choose an activity and go.
            </p>
          </header>
          {examples.length === 0 ? (
            <p role="status" style={{ padding: 24, background: "#F1F5F9", borderRadius: 12, color: "#475569" }}>
              Interactive drills are not available for this course yet. Try the practice questions or flashcards.
            </p>
          ) : (
            <InteractiveDrill examples={examples} />
          )}
        </main>
      </PurchaseGate>
    </FlashcardErrorBoundary>
  );
}

function UsBankFlashcards({ courseKey }: { courseKey: StatePracticeCourseKey }) {
  const course = getCourseByKey(courseKey)!;
  const { questions, modules, isLoading, dbUnavailable } = useQuestionBank(courseKey, "full", "flashcards");
  if (isLoading) return <QuizSkeleton />;
  if (dbUnavailable) return <QuizSkeleton dbUnavailable />;
  return <FlashcardErrorBoundary examName={course.displayName} backPath={course.quizPath}>
    <PurchaseGate examType={courseKey} productKey={course.productKey} backPath={course.quizPath}>
      <FlashcardShell questions={questions.filter(q => !q.isCalc) as unknown as FlashcardQuestion[]}
        examName={course.displayName} examType={courseKey} backPath={course.quizPath} modules={modules} />
    </PurchaseGate>
  </FlashcardErrorBoundary>;
}

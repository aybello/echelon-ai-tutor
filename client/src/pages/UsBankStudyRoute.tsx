import { useMemo, useState } from "react";
import { useParams } from "wouter";
import { getCourseByKey } from "@shared/courseRegistry";
import { statePracticeBank, PA_PRACTICE_MOCK, type StatePracticeCourseKey } from "@shared/pennsylvaniaBanks";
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
    metaDescription={`Echelon practice session, not an official ${bank.stateName} exam blueprint or prediction. Full course-pass sales are not available yet.`}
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
    infoLine={`Echelon practice settings only: 100 questions, 3 hours, 70% practice target. Not ${bank.stateName} exam requirements. Full course-pass sales are not available yet.`}
    stream={course.track === "wastewater-collection" || course.track === "wastewater-treatment" ? "wastewater" : "water"}
    showProvinceSelector={false}
    accentColor="#0369A1"
  />;
}
/** Difficulty bands the learner can target. A higher-class operator focuses on
 * Medium/Hard; an entry learner on Easy/Medium. The system has no per-class
 * signal (banks span the whole class ladder), so the learner picks the band. */
type GamesDifficulty = "all" | "easy" | "medium" | "hard";
const GAMES_DIFFICULTY_TABS: { id: GamesDifficulty; label: string }[] = [
  { id: "all", label: "All levels" },
  { id: "easy", label: "Easy" },
  { id: "medium", label: "Medium" },
  { id: "hard", label: "Hard" },
];

function UsBankGames({ courseKey }: { courseKey: StatePracticeCourseKey }) {
  const course = getCourseByKey(courseKey)!;
  const bank = statePracticeBank(courseKey)!;
  const [difficulty, setDifficulty] = useState<GamesDifficulty>("all");
  usePageMeta({
    title: `${course.displayName} Interactive Drills`,
    description: `Quick interactive drills built from the ${bank.stateName} practice bank. Independent preparation, not an official exam.`,
    noindex: true,
  });
  const { questions, isLoading, dbUnavailable } = useQuestionBank(courseKey, "full", "practice");
  // The classic drills (Rapid Swipe, Tap-the-Flaw, Odd-One-Out, Cause-Effect,
  // Before/After) are generated client-side from this bank's own questions via
  // the shared adapter — no trusted interactive-engine content is loaded. We
  // filter by the question's own difficulty tag BEFORE adapting, so a learner
  // preparing for a higher class can drill harder items than an entry learner.
  const byTier = useMemo(() => {
    const build = (qs: typeof questions) => adaptCourseQuestionsToInteractiveDrills(qs).examples;
    const at = (d: GamesDifficulty) => questions.filter(q => (q.difficulty ?? "").toLowerCase() === d);
    return {
      all: build(questions),
      easy: build(at("easy")),
      medium: build(at("medium")),
      hard: build(at("hard")),
    } as Record<GamesDifficulty, ReturnType<typeof build>>;
  }, [questions]);
  const examples = byTier[difficulty];
  if (isLoading) return <QuizSkeleton />;
  if (dbUnavailable) return <QuizSkeleton dbUnavailable />;
  return (
    <FlashcardErrorBoundary examName={`${course.displayName} Drills`} backPath={course.quizPath}>
      <PurchaseGate examType={courseKey} productKey={course.productKey} backPath={course.quizPath}>
        <main className="us-bank-games" style={{ maxWidth: 920, margin: "0 auto", padding: "24px 16px" }}>
          <nav style={{ display: "flex", gap: 16, flexWrap: "wrap", marginBottom: 16, fontSize: 14 }} aria-label="Study navigation">
            <a href={course.quizPath} style={{ color: "#0369A1", fontWeight: 700 }}>← Practice questions</a>
            <a href={course.flashcardPath ?? course.quizPath} style={{ color: "#0369A1" }}>Flashcards</a>
            <a href={course.mockExamPath} style={{ color: "#0369A1" }}>Mock exam</a>
          </nav>
          <header style={{ marginBottom: 16 }}>
            <p style={{ textTransform: "uppercase", letterSpacing: "0.08em", fontSize: 12, color: "#0369A1", fontWeight: 800, margin: 0 }}>Interactive drills</p>
            <h1 style={{ fontSize: 26, margin: "6px 0 8px", color: "#0F172A" }}>{course.displayName}</h1>
            <p style={{ color: "#475569", margin: 0, fontSize: 15 }}>
              Fast, low-stakes reps built from your {bank.stateName} practice bank. Preparing for a higher class? Focus on Medium and Hard.
            </p>
          </header>
          <div role="group" aria-label="Difficulty" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 20 }}>
            {GAMES_DIFFICULTY_TABS.map(tab => {
              const count = byTier[tab.id].length;
              const active = tab.id === difficulty;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDifficulty(tab.id)}
                  aria-pressed={active}
                  disabled={count === 0}
                  style={{
                    border: `1.5px solid ${active ? "#0369A1" : "#CBD5E1"}`,
                    background: active ? "#0369A1" : count === 0 ? "#F1F5F9" : "#fff",
                    color: active ? "#fff" : count === 0 ? "#94A3B8" : "#0F172A",
                    borderRadius: 999, padding: "7px 14px", fontSize: 14, fontWeight: 700,
                    cursor: count === 0 ? "not-allowed" : "pointer", fontFamily: "inherit",
                  }}
                >
                  {tab.label} <span style={{ fontWeight: 500, opacity: 0.8 }}>({count})</span>
                </button>
              );
            })}
          </div>
          {examples.length === 0 ? (
            <p role="status" style={{ padding: 24, background: "#F1F5F9", borderRadius: 12, color: "#475569" }}>
              {difficulty === "all"
                ? "Interactive drills are not available for this course yet. Try the practice questions or flashcards."
                : `No ${difficulty} drills in this bank — pick another level above.`}
            </p>
          ) : (
            <InteractiveDrill key={difficulty} examples={examples} />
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

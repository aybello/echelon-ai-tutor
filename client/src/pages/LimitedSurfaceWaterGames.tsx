import { useMemo } from "react";
import PurchaseGate from "@/components/PurchaseGate";
import QuizSkeleton from "@/components/QuizSkeleton";
import FlashcardErrorBoundary from "@/components/FlashcardErrorBoundary";
import { InteractiveDrill } from "@/components/InteractiveDrill";
import { adaptCourseQuestionsToInteractiveDrills } from "@/lib/courseInteractiveAdapter";
import { useQuestionBank } from "@/hooks/useQuestionBank";
import { usePageMeta } from "@/hooks/usePageMeta";

/**
 * Interactive drills for Ontario Limited System Surface Water. Like the state
 * banks, the drills are generated client-side from this course's own reviewed
 * questions; no trusted interactive-engine content is loaded.
 */
export default function LimitedSurfaceWaterGames() {
  usePageMeta({
    title: "Ontario Limited System Surface Water Interactive Drills",
    description: "Quick interactive drills built from the Ontario Limited System Surface Water practice bank. Independent preparation, not an official exam.",
    noindex: true,
  });
  const { questions, isLoading, dbUnavailable } = useQuestionBank("limited-surface-water", "full", "practice");
  const examples = useMemo(() => adaptCourseQuestionsToInteractiveDrills(questions).examples, [questions]);
  if (isLoading) return <QuizSkeleton />;
  if (dbUnavailable) return <QuizSkeleton dbUnavailable />;
  return (
    <FlashcardErrorBoundary examName="Ontario Limited System Surface Water Drills" backPath="/limited-surface-water">
      <PurchaseGate examType="limited-surface-water" productKey="limited-surface-water" backPath="/limited-surface-water">
        <main style={{ maxWidth: 920, margin: "0 auto", padding: "24px 16px" }}>
          <nav style={{ display: "flex", gap: 16, flexWrap: "wrap", marginBottom: 16, fontSize: 14 }} aria-label="Study navigation">
            <a href="/limited-surface-water" style={{ color: "#0369A1", fontWeight: 700 }}>← Practice questions</a>
            <a href="/limited-surface-water-flashcards" style={{ color: "#0369A1" }}>Flashcards</a>
            <a href="/limited-surface-water-mock" style={{ color: "#0369A1" }}>Mock exam</a>
          </nav>
          <header style={{ marginBottom: 20 }}>
            <p style={{ textTransform: "uppercase", letterSpacing: "0.08em", fontSize: 12, color: "#0369A1", fontWeight: 800, margin: 0 }}>Interactive drills</p>
            <h1 style={{ fontSize: 26, margin: "6px 0 8px", color: "#0F172A" }}>Limited System Surface Water</h1>
            <p style={{ color: "#475569", margin: 0, fontSize: 15 }}>Fast, low-stakes reps built from the Limited System Surface Water practice bank. Choose an activity and go.</p>
          </header>
          {examples.length === 0 ? (
            <p role="status" style={{ padding: 24, background: "#F1F5F9", borderRadius: 12, color: "#475569" }}>Interactive drills are not available yet. Try the practice questions or flashcards.</p>
          ) : (
            <InteractiveDrill examples={examples} />
          )}
        </main>
      </PurchaseGate>
    </FlashcardErrorBoundary>
  );
}

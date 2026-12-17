import { useQuestionBank } from "@/hooks/useQuestionBank";
import QuizSkeleton from "@/components/QuizSkeleton";
import PurchaseGate from "@/components/PurchaseGate";
import FlashcardShell, { type FlashcardQuestion } from "@/components/FlashcardShell";
import FlashcardErrorBoundary from "@/components/FlashcardErrorBoundary";
import { usePageMeta } from "@/hooks/usePageMeta";

export default function LimitedSurfaceWaterFlashcards() {
  usePageMeta({
    title: "Ontario Limited System Surface Water Flashcards",
    description: "Flashcards for the Ontario Limited System Surface Water operator certification exam.",
    noindex: true
  });
  const { questions, modules, isLoading, dbUnavailable } = useQuestionBank("limited-surface-water");
  if (isLoading) return <QuizSkeleton />;
  if (dbUnavailable) return <QuizSkeleton dbUnavailable />;
  return (
    <FlashcardErrorBoundary examName="Ontario Limited System Surface Water" backPath="/limited-surface-water">
      <PurchaseGate
        examType="limited-surface-water"
        productKey="limited-surface-water"
        productName="Ontario Limited System Surface Water Practice Pass"
        price={49}
      >
        <FlashcardShell
          questions={questions as unknown as FlashcardQuestion[]}
          examName="Ontario Limited System Surface Water"
          examType="limited-surface-water"
          backPath="/limited-surface-water"
          modules={modules as unknown as string[]}
        />
      </PurchaseGate>
    </FlashcardErrorBoundary>
  );
}

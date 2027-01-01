import { useMemo } from "react";
import FlashcardErrorBoundary from "@/components/FlashcardErrorBoundary";
import FlashcardShell, { type FlashcardQuestion } from "@/components/FlashcardShell";
import PurchaseGate from "@/components/PurchaseGate";
import QuizSkeleton from "@/components/QuizSkeleton";
import WrittenCardsNotice from "@/components/WrittenCardsNotice";
import { TEXAS_ELECTRICIAN_PASS_FEATURES, TEXAS_ELECTRICIAN_SECTIONS } from "@/components/texasElectrician/course";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useWrittenCards } from "@/hooks/useWrittenCards";

const COURSE = "tx-journeyman-electrician";
const PATH = "/us/texas-electrician";

/** The cards come from flashcard.getWrittenCards, which checks for a pass before it sends any text. */
function WrittenDeck() {
  const { cards, isLoading, locked, unavailable, retry } = useWrittenCards(COURSE);
  const questions = useMemo<FlashcardQuestion[]>(() => cards.map(card => ({
    id: card.id, module: card.module, topic: card.section, question: card.front, options: [card.back], correctIndex: 0, explanation: "",
  })), [cards]);
  if (isLoading) return <QuizSkeleton />;
  if (locked || unavailable || !questions.length) {
    return <WrittenCardsNotice locked={locked} onRetry={retry} currentPath={`${PATH}-flashcards`} />;
  }
  return <FlashcardShell
    questions={questions}
    examName="Texas Journeyman Electrician"
    examType={COURSE}
    backPath={PATH}
    modules={TEXAS_ELECTRICIAN_SECTIONS.map(section => section.name)}
    cardContent={card => ({
      kicker: card.module,
      // A code section to open, or the name of a theory topic.
      topic: /\d/.test(card.topic ?? "") ? `Code book: ${card.topic}` : card.topic ?? "",
      prompt: card.question ?? "",
      answer: card.options[0] ?? "",
      answerLabel: "Answer",
    })}
  />;
}

export default function TexasElectricianFlashcards() {
  usePageMeta({
    title: "Texas Journeyman Electrician Flashcards",
    description: "Written flashcards for the Texas Journeyman Electrician exam, organized by the 10 topics on the outline. Included with the course pass.",
    path: `${PATH}-flashcards`,
  });
  return <FlashcardErrorBoundary examName="Texas Journeyman Electrician" backPath={PATH}>
    <PurchaseGate examType={COURSE} productKey={COURSE} features={TEXAS_ELECTRICIAN_PASS_FEATURES} backPath={PATH}>
      <WrittenDeck />
    </PurchaseGate>
  </FlashcardErrorBoundary>;
}

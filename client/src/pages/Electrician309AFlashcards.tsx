import { useMemo } from "react";
import FlashcardErrorBoundary from "@/components/FlashcardErrorBoundary";
import FlashcardShell, { type FlashcardQuestion } from "@/components/FlashcardShell";
import PurchaseGate from "@/components/PurchaseGate";
import QuizSkeleton from "@/components/QuizSkeleton";
import { ELECTRICIAN_309A_PASS_FEATURES, ELECTRICIAN_309A_SECTIONS } from "@/components/electrician309a/course";
import Electrician309ACardsNotice from "@/components/electrician309a/CardsNotice";
import { useElectrician309ACards } from "@/hooks/useElectrician309ACards";
import { usePageMeta } from "@/hooks/usePageMeta";
import { ELECTRICIAN_309A_TASKS } from "@shared/electrician309aBlueprint";

const TASK_TITLES = new Map(ELECTRICIAN_309A_TASKS.map(task => [task.code, task.title]));

/** The cards come from flashcard.getWrittenCards, which checks for a pass before it sends any text. */
function WrittenDeck() {
  const { cards, isLoading, locked, unavailable, retry } = useElectrician309ACards();
  const questions = useMemo<FlashcardQuestion[]>(() => cards.map(card => ({
    id: card.id, module: card.module, topic: card.task, question: card.front, options: [card.back], correctIndex: 0, explanation: "",
  })), [cards]);
  if (isLoading) return <QuizSkeleton />;
  if (locked || unavailable || !questions.length) {
    return <Electrician309ACardsNotice locked={locked} onRetry={retry} currentPath="/electrician-309a-flashcards" />;
  }
  return <FlashcardShell
    questions={questions}
    examName="Ontario 309A Electrician"
    examType="electrician-309a"
    backPath="/electrician-309a"
    modules={ELECTRICIAN_309A_SECTIONS.map(section => section.name)}
    cardContent={card => ({
      kicker: `Section ${card.module.charAt(0)}`,
      topic: `${card.topic} · ${TASK_TITLES.get(card.topic ?? "") ?? card.module}`,
      prompt: card.question ?? "",
      answer: card.options[0] ?? "",
      answerLabel: "Answer",
    })}
  />;
}

export default function Electrician309AFlashcards() {
  usePageMeta({
    title: "Ontario 309A Electrician Flashcards",
    description: "Written flashcards for the Ontario 309A Construction Electrician exam, organized by exam section. Included with the 309A pass.",
    path: "/electrician-309a-flashcards",
  });
  return <FlashcardErrorBoundary examName="Ontario 309A Electrician" backPath="/electrician-309a">
    <PurchaseGate examType="electrician-309a" productKey="electrician-309a" features={ELECTRICIAN_309A_PASS_FEATURES} backPath="/electrician-309a">
      <WrittenDeck />
    </PurchaseGate>
  </FlashcardErrorBoundary>;
}

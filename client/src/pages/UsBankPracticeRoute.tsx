import { lazy, Suspense } from "react";
import { useParams, useSearch } from "wouter";
import { getCourseByKey } from "@shared/courseRegistry";
import { statePracticeBank } from "@shared/pennsylvaniaBanks";
import { pennsylvaniaPartOne, pennsylvaniaStudySelection } from "@shared/pennsylvaniaTechnology";
import QuizSkeleton from "@/components/QuizSkeleton";
import UsBankQuiz from "./UsBankQuiz";

const PennsylvaniaTechnologyStudy = lazy(() => import("@/components/PennsylvaniaTechnologyStudy"));

function PennsylvaniaPractice() {
  const technology = pennsylvaniaStudySelection(useSearch());
  if (!technology) return <UsBankQuiz courseKey={pennsylvaniaPartOne} />;
  return <Suspense fallback={<QuizSkeleton />}>
    <PennsylvaniaTechnologyStudy key={technology.id} technology={technology} />
  </Suspense>;
}

export function StudyCourseNotFound() {
  return <main><h1>Course not found</h1><a href="/us/states">State preparation</a></main>;
}

/**
 * Practice for one US state course. It is its own page so that opening a
 * practice link, where most visitors arrive, does not also download the mock
 * exam, the flashcards and the games.
 */
export default function UsBankPracticeRoute() {
  const { courseKey = "" } = useParams<{ courseKey: string }>();
  const bank = statePracticeBank(courseKey);
  const course = getCourseByKey(courseKey);
  if (!bank || !course?.isActive) return <StudyCourseNotFound />;
  if (bank.courseKey === pennsylvaniaPartOne) return <PennsylvaniaPractice />;
  return <UsBankQuiz key={courseKey} courseKey={bank.courseKey} />;
}

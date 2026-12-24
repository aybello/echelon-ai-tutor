import { stateLevelLabel } from "@shared/seoCatalog";
import { useParams, useSearch } from "wouter";
import { lazy, Suspense } from "react";
import { pennsylvaniaPartOne, pennsylvaniaStudySelection } from "@shared/pennsylvaniaTechnology";
import { getCourseByKey } from "@shared/courseRegistry";
import { isPaCourse } from "@shared/pennsylvaniaSession";
import PennsylvaniaSession from "@/components/PennsylvaniaSession";
import { usMockFormat } from "@shared/usMockFormat";
import { statePracticeBank, PA_PRACTICE_MOCK, type StatePracticeCourseKey } from "@shared/pennsylvaniaBanks";
import QuestionBankGames from "@/components/QuestionBankGames";
import UsBankQuiz from "./UsBankQuiz";
import MockExamShell from "@/components/MockExamShell";
import FlashcardShell, { type FlashcardQuestion } from "@/components/FlashcardShell";
import FlashcardErrorBoundary from "@/components/FlashcardErrorBoundary";
import PurchaseGate from "@/components/PurchaseGate";
import QuizSkeleton from "@/components/QuizSkeleton";
import { useQuestionBank, useMockExamMetadata } from "@/hooks/useQuestionBank";

const PennsylvaniaTechnologyStudy = lazy(() => import("@/components/PennsylvaniaTechnologyStudy"));

function PennsylvaniaPractice() {
  const technology = pennsylvaniaStudySelection(useSearch());
  if (!technology) return <UsBankQuiz courseKey={pennsylvaniaPartOne} />;
  return <Suspense fallback={<QuizSkeleton />}>
    <PennsylvaniaTechnologyStudy key={technology.id} technology={technology} />
  </Suspense>;
}

type StudyTool = "practice" | "mock" | "flashcards" | "games";
export default function UsBankStudyRoute({ tool }: { tool: StudyTool }) {
  const { courseKey = "" } = useParams<{ courseKey: string }>();
  const bank = statePracticeBank(courseKey);
  const course = getCourseByKey(courseKey);
  if (!bank || !course?.isActive) return <main><h1>Course not found</h1><a href="/us/states">State preparation</a></main>;
  if (tool === "practice" && bank.courseKey === pennsylvaniaPartOne) return <PennsylvaniaPractice />;
  if (tool === "practice") return <UsBankQuiz key={courseKey} courseKey={bank.courseKey} />;
  if (tool === "mock" && isPaCourse(bank.courseKey)) {
    return <PennsylvaniaSession course={bank.courseKey} key={bank.courseKey}>
      <UsBankMock courseKey={bank.courseKey} />
    </PennsylvaniaSession>;
  }
  if (tool === "mock") return <UsBankMock key={courseKey} courseKey={bank.courseKey} />;
  if (tool === "games") return <QuestionBankGames key={courseKey} course={course} />;
  return <UsBankFlashcards key={courseKey} courseKey={bank.courseKey} />;
}
function UsBankMock({ courseKey }: { courseKey: StatePracticeCourseKey }) {
  const course = getCourseByKey(courseKey)!;
  const bank = statePracticeBank(courseKey)!;
  const { count, duration, passThreshold } = usMockFormat(courseKey) ?? PA_PRACTICE_MOCK;
  const scope = courseKey === "de-wastewater-treatment"
    ? "This multiple-choice practice covers wastewater treatment. Delaware also uses true or false questions. "
    : courseKey === "ok-wastewater-collection" || courseKey === "ok-water-distribution"
      ? "Oklahoma’s Class T exam covers distribution and collection together. This practice set covers " +
        (courseKey === "ok-water-distribution" ? "water distribution" : "wastewater collection") + " only. "
      : courseKey === "ca-water-treatment-t5"
        ? "The state's T5 exam is oral. Use this practice to find gaps in your knowledge, not to copy the exam. "
        : courseKey === "ca-wastewater-treatment-i"
          ? "The state's Grade I exam has 45 true or false, 25 multiple-choice and 10 math questions. This practice is all multiple choice. "
          : "";
  const { isLoading, dbUnavailable, modules } = useMockExamMetadata(courseKey);
  if (isLoading) return <QuizSkeleton />;
  if (dbUnavailable) return <QuizSkeleton dbUnavailable />;
  return <MockExamShell
    title={`${course.displayName} Practice Mock`}
    badge={[bank.stateName, stateLevelLabel(courseKey)].filter(Boolean).join(" · ").toUpperCase()}
    noindex
    metaDescription={`Echelon practice session, not an official ${bank.stateName} exam blueprint or prediction.`}
    examQuestions={count}
    examDuration={duration}
    passThreshold={passThreshold}
    moduleTargets={{}}
    moduleCount={modules?.length || undefined}
    moduleColors={{}}
    productKey={courseKey}
    practicePath={course.quizPath}
    practiceLabel={course.shortName}
    formulaPath={course.formulaPath ?? undefined}
    formulaLabel={course.formulaPath ? "Formula sheet" : undefined}
    currentPath={course.mockExamPath}
    infoLine={`${scope}Echelon practice uses ${count} questions, a ${duration / 3600}-hour timer and a ${Math.round(passThreshold * 100)}% target. Check your ${bank.stateName} exam notice for current requirements.`}
    stream={course.track === "wastewater-collection" || course.track === "wastewater-treatment" ? "wastewater" : "water"}
    showProvinceSelector={false}
    accentColor="#0369A1"
  />;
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

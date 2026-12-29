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
    ? "Practise multiple choice and true or false for Delaware wastewater. "
    : courseKey === "ok-wastewater-collection" || courseKey === "ok-water-distribution"
      ? "Oklahoma Class T combines distribution and collection. Each correct answer earns two points. Aim for 35 of 50 correct (70 points). The timing and topic split are for practice. "
      : courseKey === "ca-water-treatment-t5"
        ? "Choose T5 oral rehearsal to practise six spoken answers in 30 minutes. The multiple-choice set is for general study. "
        : "";
  const { isLoading, dbUnavailable, modules } = useMockExamMetadata(courseKey);
  if (isLoading) return <QuizSkeleton />;
  if (dbUnavailable) return <QuizSkeleton dbUnavailable />;
  return <MockExamShell
    title={`${course.displayName.replace(/ Practice$/, "")} Practice Mock`}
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

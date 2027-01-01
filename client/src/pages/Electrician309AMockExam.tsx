import MockExamShell from "@/components/MockExamShell";
import QuizSkeleton from "@/components/QuizSkeleton";
import { ELECTRICIAN_309A_PASS_FEATURES, ELECTRICIAN_309A_SECTIONS, renderElectrician309ADrawing } from "@/components/electrician309a/course";
import { useMockExamMetadata } from "@/hooks/useQuestionBank";
import { ELECTRICIAN_309A, ELECTRICIAN_309A_MOCK_POOL_SIZE, ELECTRICIAN_309A_TASKS } from "@shared/electrician309aBlueprint";

const DESCRIPTION = "A 100-question Red Seal Construction Electrician mock exam with a four-hour limit, weighted to the published Red Seal task counts. Included with the course pass.";

export default function Electrician309AMockExam() {
  const { isLoading, dbUnavailable } = useMockExamMetadata("electrician-309a");
  if (isLoading) return <QuizSkeleton />;
  if (dbUnavailable) return <QuizSkeleton dbUnavailable />;
  return <MockExamShell
    title="Red Seal Electrician Mock Exam"
    badge="RED SEAL · CONSTRUCTION ELECTRICIAN"
    metaDescription={DESCRIPTION}
    metaKeywords="Red Seal electrician mock exam, 309A mock exam, Construction Electrician practice exam, Red Seal electrician practice test"
    examQuestions={ELECTRICIAN_309A.examQuestions}
    examDuration={ELECTRICIAN_309A.examDurationMinutes * 60}
    passThreshold={ELECTRICIAN_309A.passMarkPercent / 100}
    moduleTargets={Object.fromEntries(ELECTRICIAN_309A_SECTIONS.map(section => [section.name, section.examQuestions]))}
    moduleColors={Object.fromEntries(ELECTRICIAN_309A_SECTIONS.map(({ name, bg, color }) => [name, { bg, color }]))}
    productKey="electrician-309a"
    features={ELECTRICIAN_309A_PASS_FEATURES}
    practicePath="/electrician-309a"
    practiceLabel="309A Electrician Practice"
    currentPath="/electrician-309a-mock"
    infoLine={`Each mock uses the published Red Seal question count for all ${ELECTRICIAN_309A_TASKS.length} tasks. Its questions come from a set of ${ELECTRICIAN_309A_MOCK_POOL_SIZE} that practice never shows.`}
    introNotice={<>The real exam supplies a formula sheet. Open the{" "}
      <a className="font-semibold text-blue-800 underline" href="/electrician-309a-formulas" target="_blank" rel="noopener noreferrer">309A formula sheet</a>{" "}
      in another tab before you start.</>}
    formulaPath="/electrician-309a-formulas"
    formulaLabel="309A Formula Sheet"
    renderQuestionSupplement={renderElectrician309ADrawing}
    accentColor="#0047AB"
    accentColor2="#087C99"
  />;
}

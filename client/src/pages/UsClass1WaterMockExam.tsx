import MockExamShell from "@/components/MockExamShell";
import { useMockExamMetadata } from "@/hooks/useQuestionBank";
import QuizSkeleton from "@/components/QuizSkeleton";
import { usePageMeta } from "@/hooks/usePageMeta";

const MOCK_DESCRIPTION = "Take a timed US Class I water treatment mock exam. Aim for 70% on 100 scored questions and review your answers after submission.";

const MODULE_COLORS: Record<string, { bg: string; color: string }> = {
  "Treatment processes":             { bg: "#DBEAFE", color: "#1D4ED8" },
  "Laboratory":                      { bg: "#EDE9FE", color: "#6D28D9" },
  "Equipment":                       { bg: "#DCFCE7", color: "#15803D" },
  "Source water":                    { bg: "#CCFBF1", color: "#0F766E" },
  "Safety/security/administration":  { bg: "#FFEDD5", color: "#C2410C" },
};

export default function UsClass1WaterMockExam() {
  usePageMeta({
    title: "US Class I Water Treatment Mock Exam",
    description: MOCK_DESCRIPTION,
    noindex: true,
  });

  const { moduleTargets: dbModuleTargets, totalQuestions, isLoading: bankLoading, dbUnavailable } = useMockExamMetadata("us-class1-water");


  if (bankLoading) return <QuizSkeleton />;
  if (dbUnavailable) return <QuizSkeleton dbUnavailable />;

  return (
    <MockExamShell
      title="US Class I Water Treatment Mock Exam"
      badge="US CLASS I · WATER TREATMENT"
      metaDescription={MOCK_DESCRIPTION}
      noindex
      metaKeywords="US Class I water treatment mock exam, WPI Class 1 water treatment exam prep, state water operator certification practice exam"
      examQuestions={100}
      examDuration={3 * 60 * 60}
      passThreshold={0.7}
      moduleTargets={dbModuleTargets ?? {}}
      moduleColors={MODULE_COLORS}
      productKey="us-class1-water"
      productName="US Class I Water Treatment Practice Pass"
      price={149}
      backPath="/us"
      practicePath="/us-class1-water"
      practiceLabel="US Class I Treatment Practice"
      showProvinceSelector={false}
      currentPath="/us-class1-water-mock"
      infoLine={`${totalQuestions} practice questions · United States · WPI Class 1 Need-to-Know Criteria`}
      stream="water"
      accentColor="#0369A1"
    />
  );
}

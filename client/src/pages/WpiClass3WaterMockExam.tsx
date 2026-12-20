import MockExamShell from "@/components/MockExamShell";
import { useMockExamMetadata } from "@/hooks/useQuestionBank";
import QuizSkeleton from "@/components/QuizSkeleton";
import { usePageMeta } from "@/hooks/usePageMeta";

const MOCK_DESCRIPTION = "Take a timed WPI Class III water treatment mock exam. Aim for 70% on 100 scored questions and review your answers after submission.";

const MODULE_COLORS: Record<string, { bg: string; color: string }> = {
  "Treatment Process":    { bg: "#DBEAFE", color: "#1D4ED8" },
  "Laboratory Analysis":  { bg: "#EDE9FE", color: "#6D28D9" },
  "Equipment O&M":        { bg: "#DCFCE7", color: "#15803D" },
  "Source Water":         { bg: "#CCFBF1", color: "#0F766E" },
  "Safety & Admin":       { bg: "#FFEDD5", color: "#C2410C" },
};

export default function WpiClass3WaterMockExam() {
  usePageMeta({
    title: "WPI Class III Water Treatment Mock Exam",
    description: MOCK_DESCRIPTION,
    noindex: true
  });

  const { moduleTargets: dbModuleTargets, totalQuestions, isLoading: bankLoading, dbUnavailable } = useMockExamMetadata("wpi-class3-water");
  

  if (bankLoading) return <QuizSkeleton />;
  if (dbUnavailable) return <QuizSkeleton dbUnavailable />;

  return (
    <MockExamShell
      title="WPI Class III Water Treatment Mock Exam"
      badge="WPI CLASS III · WATER TREATMENT"
      metaDescription={MOCK_DESCRIPTION}
      noindex
      metaKeywords="WPI Class III water treatment mock exam, ABC WPI exam prep, BC EOCP Level III, Alberta AWWOA Class III, US water operator exam"
      examQuestions={100}
      examDuration={3 * 60 * 60}
      passThreshold={0.7}
      moduleTargets={dbModuleTargets ?? {}}
      moduleColors={MODULE_COLORS}
      productKey="wpi-class3-water"
      productName="WPI Class III Water Treatment Practice Pass"
      price={249}
      backPath="/wpi"
      practicePath="/wpi-class3-water"
      practiceLabel="Class III Water Practice"
      showProvinceSelector={false}
      currentPath="/wpi-class3-water-mock"
      infoLine={`${totalQuestions} practice questions · Canada & US · ABC/WPI Standard · Class III`}
      stream="water"
      accentColor="#0F766E"
    />
  );
}

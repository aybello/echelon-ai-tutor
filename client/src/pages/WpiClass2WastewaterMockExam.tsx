import MockExamShell from "@/components/MockExamShell";
import { useMockExamMetadata } from "@/hooks/useQuestionBank";
import QuizSkeleton from "@/components/QuizSkeleton";
import { usePageMeta } from "@/hooks/usePageMeta";

const MOCK_DESCRIPTION = "Take a three-hour WPI Class II wastewater treatment mock exam. Aim for 70% on 100 scored questions and review your answers after submission.";
const MODULE_COLORS: Record<string, { bg: string; color: string }> = {
  "Equipment Evaluation, Maintenance & Operation": { bg: "#DBEAFE", color: "#1D4ED8" },
  "Treatment Process Evaluation & Adjustment":     { bg: "#DCFCE7", color: "#15803D" },
  "Laboratory Analysis":                           { bg: "#EDE9FE", color: "#6D28D9" },
  "Safety & Admin":                                { bg: "#FEE2E2", color: "#B91C1C" },
};

export default function WpiClass2WastewaterMockExam() {
  usePageMeta({
    title: "WPI Class II Wastewater Treatment Mock Exam",
    description: MOCK_DESCRIPTION,
    noindex: true
  });

  const { moduleTargets: dbModuleTargets, totalQuestions, isLoading: bankLoading, dbUnavailable } = useMockExamMetadata("wpi-class2-wastewater");
  

  if (bankLoading) return <QuizSkeleton />;
  if (dbUnavailable) return <QuizSkeleton dbUnavailable />;

  return (
    <MockExamShell
      title="WPI Class II Wastewater Treatment Mock Exam"
      badge="WPI CLASS II · WASTEWATER TREATMENT"
      metaDescription={MOCK_DESCRIPTION}
      noindex
      metaKeywords="WPI Class II wastewater treatment mock exam, ABC WPI exam prep, BC EOCP Level II, Alberta AWWOA Class II, US wastewater operator exam"
      examQuestions={100}
      examDuration={3 * 60 * 60}
      passThreshold={0.7}
      moduleTargets={dbModuleTargets ?? {}}
      moduleColors={MODULE_COLORS}
      productKey="wpi-class2-wastewater"
      productName="WPI Class II Wastewater Treatment Practice Pass"
      price={149}
      backPath="/wpi"
      practicePath="/wpi-class2-wastewater"
      practiceLabel="Class II Wastewater Practice"
      showProvinceSelector={false}
      currentPath="/wpi-class2-wastewater-mock"
      infoLine={`${totalQuestions} practice questions · Class II Treatment · Check your exam edition with your certifying authority`}
      stream="wastewater"
      accentColor="#0F766E"
    />
  );
}

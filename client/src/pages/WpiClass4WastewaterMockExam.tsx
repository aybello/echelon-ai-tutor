import MockExamShell from "@/components/MockExamShell";
import { useMockExamMetadata } from "@/hooks/useQuestionBank";
import QuizSkeleton from "@/components/QuizSkeleton";
import { usePageMeta } from "@/hooks/usePageMeta";

const MOCK_DESCRIPTION = "Take a timed WPI Class IV wastewater treatment mock exam. Aim for 70% on 100 scored questions and review your answers after submission.";
const MODULE_COLORS: Record<string, { bg: string; color: string }> = {
  "Equipment Evaluation, Maintenance & Operation": { bg: "#DBEAFE", color: "#1D4ED8" },
  "Treatment Process Evaluation & Adjustment":     { bg: "#DCFCE7", color: "#15803D" },
  "Laboratory Analysis":                           { bg: "#EDE9FE", color: "#6D28D9" },
  "Safety & Admin":                                { bg: "#FEE2E2", color: "#B91C1C" },
};

export default function WpiClass4WastewaterMockExam() {
  usePageMeta({
    title: "WPI Class IV Wastewater Treatment Mock Exam",
    description: MOCK_DESCRIPTION,
    noindex: true
  });

  const { blueprintVersion, moduleTargets: dbModuleTargets, totalQuestions, isLoading: bankLoading, dbUnavailable } = useMockExamMetadata("wpi-class4-wastewater");
  

  if (bankLoading) return <QuizSkeleton />;
  if (dbUnavailable) return <QuizSkeleton dbUnavailable />;

  return (
    <MockExamShell
      title="WPI Class IV Wastewater Treatment Mock Exam"
      badge="WPI CLASS IV · WASTEWATER TREATMENT"
      metaDescription={MOCK_DESCRIPTION}
      noindex
      metaKeywords="WPI Class IV wastewater treatment mock exam, ABC WPI exam prep, BC EOCP Level IV, Alberta AWWOA Class IV, US wastewater operator exam"
      examQuestions={110}
      examDuration={3 * 60 * 60}
      passThreshold={0.7}
      blueprintVersion={blueprintVersion}
      moduleTargets={dbModuleTargets ?? {}}
      moduleColors={MODULE_COLORS}
      productKey="wpi-class4-wastewater"
      productName="WPI Class IV Wastewater Treatment Practice Pass"
      price={299}
      backPath="/wpi"
      practicePath="/wpi-class4-wastewater"
      practiceLabel="Class IV Wastewater Practice"
      showProvinceSelector={false}
      currentPath="/wpi-class4-wastewater-mock"
      infoLine="110 questions · 100 scored + 10 unscored practice items · WPI Class IV"
      stream="wastewater"
      accentColor="#0F766E"
    />
  );
}

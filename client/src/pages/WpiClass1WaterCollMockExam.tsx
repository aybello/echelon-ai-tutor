import MockExamShell from "@/components/MockExamShell";
import { useMockExamMetadata } from "@/hooks/useQuestionBank";
import QuizSkeleton from "@/components/QuizSkeleton";
import { usePageMeta } from "@/hooks/usePageMeta";

const MOCK_DESCRIPTION = "Take a three-hour WPI Class I wastewater collection mock exam. Aim for 70% on 100 scored questions and review your answers after submission.";
const MODULE_COLORS: Record<string, { bg: string; color: string }> = {
  "Equipment Operation & Maintenance":         { bg: "#DBEAFE", color: "#1D4ED8" },
  "Collection System Components":              { bg: "#DCFCE7", color: "#15803D" },
  "Lift Station Operation and Maintenance":    { bg: "#EDE9FE", color: "#6D28D9" },
  "Collection System Monitoring & Evaluation": { bg: "#CCFBF1", color: "#0F766E" },
  "Safety & Regulations":                      { bg: "#FEE2E2", color: "#B91C1C" },
};
export default function WpiClass1WaterCollMockExam() {
  usePageMeta({
    title: "WPI Class I Wastewater Collection Mock Exam",
    description: MOCK_DESCRIPTION,
    noindex: true
  });

  const { moduleTargets: dbModuleTargets, totalQuestions, isLoading: bankLoading, dbUnavailable } = useMockExamMetadata("wpi-class1-wastewater-coll");
  

  if (bankLoading) return <QuizSkeleton />;
  if (dbUnavailable) return <QuizSkeleton dbUnavailable />;

  return (
    <MockExamShell
      title="WPI Class I Wastewater Collection Mock Exam"
      badge="WPI CLASS I · WASTEWATER COLLECTION"
      metaDescription={MOCK_DESCRIPTION}
      noindex
      metaKeywords="WPI Class I wastewater collection mock exam, ABC WPI exam prep, BC EOCP Level I, Alberta AWWOA Class I, US wastewater collection operator exam"
      examQuestions={100}
      examDuration={3 * 60 * 60}
      passThreshold={0.7}
      moduleTargets={dbModuleTargets ?? {}}
      moduleColors={MODULE_COLORS}
      productKey="wpi-class1-water-coll"
      productName="WPI Class I Wastewater Collection Practice Pass"
      price={99}
      backPath="/wpi"
      practicePath="/wpi-class1-water-coll"
      practiceLabel="Class I Collection Practice"
      showProvinceSelector={false}
      currentPath="/wpi-class1-water-coll-mock"
      infoLine={`${totalQuestions} practice questions · Class I Collection · Check your exam edition with your certifying authority`}
      stream="wastewater"
      accentColor="#065F46"
    />
  );
}

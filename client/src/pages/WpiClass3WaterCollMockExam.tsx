import MockExamShell from "@/components/MockExamShell";
import { useMockExamMetadata } from "@/hooks/useQuestionBank";
import QuizSkeleton from "@/components/QuizSkeleton";
import { usePageMeta } from "@/hooks/usePageMeta";

const MOCK_DESCRIPTION = "Take a three-hour WPI Class III wastewater collection mock exam. Aim for 70% on 100 scored questions and review your answers after submission.";
const MODULE_COLORS: Record<string, { bg: string; color: string }> = {
  "Equipment Operation & Maintenance":         { bg: "#DBEAFE", color: "#1D4ED8" },
  "Collection System Components":              { bg: "#DCFCE7", color: "#15803D" },
  "Lift Station Operation and Maintenance":    { bg: "#EDE9FE", color: "#6D28D9" },
  "Collection System Monitoring & Evaluation": { bg: "#CCFBF1", color: "#0F766E" },
  "Safety & Regulations":                      { bg: "#FEE2E2", color: "#B91C1C" },
};
export default function WpiClass3WaterCollMockExam() {
  usePageMeta({
    title: "WPI Class III Wastewater Collection Mock Exam",
    description: MOCK_DESCRIPTION,
    noindex: true
  });

  const { moduleTargets: dbModuleTargets, totalQuestions, isLoading: bankLoading, dbUnavailable } = useMockExamMetadata("wpi-class3-wastewater-coll");
  

  if (bankLoading) return <QuizSkeleton />;
  if (dbUnavailable) return <QuizSkeleton dbUnavailable />;

  return (
    <MockExamShell
      title="WPI Class III Wastewater Collection Mock Exam"
      badge="WPI CLASS III · WASTEWATER COLLECTION"
      metaDescription={MOCK_DESCRIPTION}
      noindex
      metaKeywords="WPI Class III wastewater collection mock exam, ABC WPI exam prep, BC EOCP Level III, Alberta AWWOA Class III, US wastewater collection operator exam"
      examQuestions={100}
      examDuration={3 * 60 * 60}
      passThreshold={0.7}
      moduleTargets={dbModuleTargets ?? {}}
      moduleColors={MODULE_COLORS}
      productKey="wpi-class3-water-coll"
      productName="WPI Class III Wastewater Collection Practice Pass"
      price={249}
      backPath="/wpi"
      practicePath="/wpi-class3-water-coll"
      practiceLabel="Class III Collection Practice"
      showProvinceSelector={false}
      currentPath="/wpi-class3-water-coll-mock"
      infoLine={`${totalQuestions} practice questions · Class III Collection · Check your exam edition with your certifying authority`}
      stream="wastewater"
      accentColor="#7C3AED"
    />
  );
}

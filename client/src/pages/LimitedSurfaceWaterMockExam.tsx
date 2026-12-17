import MockExamShell from "@/components/MockExamShell";
import { useMockExamMetadata } from "@/hooks/useQuestionBank";
import QuizSkeleton from "@/components/QuizSkeleton";
import { usePageMeta } from "@/hooks/usePageMeta";

const MODULE_COLORS: Record<string, { bg: string; color: string }> = {
  "Ontario regulations and certification": { bg: "#EDE9FE", color: "#6D28D9" },
  "Source water and water quality":        { bg: "#E0F2FE", color: "#0369A1" },
  "Treatment and filtration":              { bg: "#DCFCE7", color: "#15803D" },
  "Disinfection":                          { bg: "#DBEAFE", color: "#1D4ED8" },
  "Sampling, testing and adverse results": { bg: "#FEF9C3", color: "#A16207" },
  "Equipment, operations and maintenance": { bg: "#F1F5F9", color: "#475569" },
  "Safety":                                { bg: "#FFEDD5", color: "#C2410C" },
  "Water math":                            { bg: "#FCE7F3", color: "#BE185D" },
};

export default function LimitedSurfaceWaterMockExam() {
  usePageMeta({
    title: "Ontario Limited System Surface Water Mock Exam",
    description: "Timed practice mock exam for the Ontario Limited System Surface Water Certificate. Practice format, not the official exam format.",
    noindex: true
  });
  const { moduleTargets: dbModuleTargets, totalQuestions, isLoading: bankLoading, dbUnavailable } = useMockExamMetadata("limited-surface-water");
  if (bankLoading) return <QuizSkeleton />;
  if (dbUnavailable) return <QuizSkeleton dbUnavailable />;
  return (
    <MockExamShell
      title="Ontario Limited System Surface Water Mock Exam"
      badge="ONTARIO · LIMITED SYSTEM SURFACE WATER"
      metaDescription="Timed practice mock exam for the Ontario Limited System Surface Water Certificate. Practice format, not the official exam format."
      metaKeywords="Ontario Limited System Surface Water mock exam, limited system operator, Ontario operator certification"
      examQuestions={100}
      examDuration={3 * 60 * 60}
      passThreshold={0.7}
      moduleTargets={dbModuleTargets ?? {}}
      moduleColors={MODULE_COLORS}
      productKey="limited-surface-water"
      productName="Ontario Limited System Surface Water Practice Pass"
      price={49}
      backPath="/limited-surface-water"
      practicePath="/limited-surface-water"
      practiceLabel="Limited System Surface Water Practice"
      showProvinceSelector={false}
      currentPath="/limited-surface-water-mock"
      infoLine={`${totalQuestions} questions · Ontario Limited System Surface Water`}
      stream="water"
      accentColor="#0369A1"
    />
  );
}

import type { StudyQuestion } from "./wastewaterGuides/types";

export interface LocalWastewaterStudy {
  /** One short paragraph about who the grade is for and its limits. */
  scope: string;
  /** Practical guidance for confirming eligibility or the exam edition. */
  advice: string;
  notes: readonly { title: string; body: string }[];
  sources: readonly { title: string; url: string }[];
  questions: readonly (StudyQuestion & { topic: string })[];
}

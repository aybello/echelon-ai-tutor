import type { StudyQuestion } from "../wastewaterGuides/types";

export type GradeGuide = {
  grade: string;
  title: string;
  scope: string;
  eligibility: string;
  sections: {
    title: string;
    lesson: string;
    fieldCheck: string;
  }[];
  worked: { problem: string; steps: string[]; takeaway: string };
  sources: { title: string; url: string }[];
  questions: (StudyQuestion & { section: number })[];
};

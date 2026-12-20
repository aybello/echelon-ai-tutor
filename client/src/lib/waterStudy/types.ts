import type { StudyQuestion } from "../wastewaterGuides/types";

export type WaterUnit = {
  title: string;
  objective: string;
  paragraphs: string[];
  example: { problem: string; steps: string[]; takeaway: string };
  questions: [StudyQuestion, StudyQuestion, StudyQuestion, StudyQuestion];
};

export type WaterLesson = {
  title: string;
  summary: string;
  boundary: string;
  authority: string;
  nextStep: string;
  table: { title: string; headings: [string, string]; rows: [string, string][]; note: string };
  units: [WaterUnit, WaterUnit, WaterUnit, WaterUnit];
  sources: { title: string; url: string }[];
};

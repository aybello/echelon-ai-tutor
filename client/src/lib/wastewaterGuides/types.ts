import type { USStateCode } from "@shared/usStateNames";

export type StudyQuestion = {
  prompt: string;
  choices: [string, string, string, string];
  correct: 0 | 1 | 2 | 3;
  explanation: string;
};

export type WastewaterGuide = {
  state: USStateCode;
  stream: "wastewater-treatment" | "wastewater-collection";
  credential: string;
  status: "state" | "voluntary" | "unconfirmed" | "future";
  scope: string;
  nextStep: string;
  source: { title: string; url: string };
  questions: [StudyQuestion, StudyQuestion, StudyQuestion];
};

import type { StudyLesson } from "../../shared/courseSuite";

// Server-only authoring format. The correct choice comes first in source
// material. Learners receive only shuffled prompts from the assessment service.
export type Item = [
  stem: string, correct: string, wrong1: string, wrong2: string, wrong3: string,
  explanation: string, difficulty: "e" | "m" | "h", expression?: string,
];
export type Module = {
  lesson: StudyLesson;
  cards: [string, string][];
  practice: Item[];
  mock: Item[];
  sources: { title: string; url: string }[];
};

import { createHash } from "node:crypto";

export type GradeItem = {
  id: number;
  module: string;
  topic: string;
  question: string;
  difficulty: "easy" | "medium" | "hard";
  isCalc: boolean;
  options: string[];
  correctIndex: number;
  explanation: string;
  steps: { l: string; c: string }[];
};
export type Overview = {
  title: string; intro: string; keyPoints: { heading: string; body: string }[]; examTips: string[];
};
export type GradeBank = {
  id: string;
  questions: GradeItem[];
  notes: Record<string, Overview>;
};
export const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export const normalized = (s: string) => s.normalize("NFKC").toLowerCase().replace(/(?<=\d),(?=\d{3}\b)/g, "")
  .replace(/\d+(?:\.\d+)?/g, " # ").match(/[a-z]+|#/g)?.join(" ") ?? "";

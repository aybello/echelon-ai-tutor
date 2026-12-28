// Minimal metadata and question projection for in-process quiz tests only.
type Source = {
  bankKey: string; questionNum: number; module: string; topic: string;
  difficulty: string; question: string; options: string[]; correctIndex: number;
  explanation: string; steps?: string; isCalc: "yes" | "no"; cognitiveLevel: "recall" | "application";
};
export function buildCourse(id: string): { id: string; bankKey: string; base: Source[]; added: Source[] };

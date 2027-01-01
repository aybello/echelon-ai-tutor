import type { ModuleConfig } from "@/components/QuizShell";
import { ELECTRICIAN_309A_MOCK_POOL_SIZE, ELECTRICIAN_309A_MODULES, electrician309aModuleLabel, type Electrician309AModuleCode } from "@shared/electrician309aBlueprint";
import { electrician309aDrawingFor } from "@shared/electrician309aDrawings";
import { CircuitDrawing, hasCircuitDrawing } from "./CircuitDrawings";

const MODULE_STYLES: Record<Electrician309AModuleCode, { icon: string; bg: string; color: string }> = {
  A: { icon: "🦺", bg: "#DBEAFE", color: "#1D4ED8" },
  B: { icon: "⚡", bg: "#FEF3C7", color: "#92400E" },
  C: { icon: "🔌", bg: "#DCFCE7", color: "#166534" },
  D: { icon: "⚙️", bg: "#EDE9FE", color: "#6D28D9" },
  E: { icon: "📡", bg: "#CCFBF1", color: "#115E59" },
};

/** The five exam sections, named exactly as they are on every question. */
export const ELECTRICIAN_309A_SECTIONS: (Required<ModuleConfig> & { code: Electrician309AModuleCode; examQuestions: number })[] =
  ELECTRICIAN_309A_MODULES.map(module => ({
    code: module.code,
    name: electrician309aModuleLabel(module),
    examQuestions: module.examQuestions,
    ...MODULE_STYLES[module.code],
  }));

/** What a pass opens, for every 309A paywall. The live question count is added above these lines. */
export const ELECTRICIAN_309A_PASS_FEATURES = [
  "100-question mock exams with a 4-hour timer, weighted to the Red Seal task counts",
  `${ELECTRICIAN_309A_MOCK_POOL_SIZE} separate questions kept for the mock exams`,
  "Written flashcards, question drills and a matching game",
  "AI Tutor explanations on every question",
];

/** The circuit drawing a question needs, or nothing. Used in practice, mock exams and results. */
export function renderElectrician309ADrawing(question: { id?: number; diagramId?: string | null }) {
  const drawing = question.diagramId ?? (question.id === undefined ? undefined : electrician309aDrawingFor(question.id));
  return drawing && hasCircuitDrawing(drawing)
    ? <div style={{ margin: "0 0 16px" }}><CircuitDrawing id={drawing} compact /></div>
    : null;
}

/** What the course is and is not. Shown once, under the practice question. */
export function Electrician309ALimits() {
  return <p style={{ margin: "16px 0 0", color: "#475569", fontSize: 13, lineHeight: 1.55 }}>
    Independent study course, not affiliated with the Red Seal Program, any apprenticeship authority or CSA. It teaches code
    principles but does not reproduce or drill Canadian Electrical Code rules and tables. The real exam refers to the
    code book, so practise finding rules in your own copy too.
  </p>;
}

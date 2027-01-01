import type { ModuleConfig } from "@/components/QuizShell";
import { TEXAS_ELECTRICIAN_AREAS, TEXAS_ELECTRICIAN_MOCK_POOL_SIZE, TEXAS_ELECTRICIAN_PARTS, type TexasElectricianAreaCode } from "@shared/texasElectricianBlueprint";
import { TEXAS_ELECTRICIAN_LIMITS } from "@shared/texasElectricianPage";

const AREA_STYLES: Record<TexasElectricianAreaCode, { icon: string; bg: string; color: string }> = {
  theory: { icon: "📖", bg: "#DBEAFE", color: "#1D4ED8" },
  services: { icon: "⚡", bg: "#FEF3C7", color: "#92400E" },
  feeders: { icon: "🔀", bg: "#FFEDD5", color: "#9A3412" },
  branch: { icon: "🔌", bg: "#DCFCE7", color: "#166534" },
  wiring: { icon: "🧰", bg: "#CCFBF1", color: "#115E59" },
  equipment: { icon: "💡", bg: "#E0F2FE", color: "#075985" },
  motors: { icon: "⚙️", bg: "#EDE9FE", color: "#6D28D9" },
  controls: { icon: "🎛️", bg: "#FCE7F3", color: "#9D174D" },
  special: { icon: "🏊", bg: "#FEE2E2", color: "#991B1B" },
  renewable: { icon: "☀️", bg: "#ECFCCB", color: "#3F6212" },
};

/** The ten outline topics, named exactly as they are on every question. */
export const TEXAS_ELECTRICIAN_SECTIONS: (Required<ModuleConfig> & { code: TexasElectricianAreaCode; knowledge: number; calculations: number })[] =
  TEXAS_ELECTRICIAN_AREAS.map(area => ({
    code: area.code, name: area.name, knowledge: area.knowledge, calculations: area.calculations, ...AREA_STYLES[area.code],
  }));

/** What a pass opens, for every paywall of this course. The live question count is added above these lines. */
export const TEXAS_ELECTRICIAN_PASS_FEATURES = [
  `Timed mock exams for both parts: ${TEXAS_ELECTRICIAN_PARTS.knowledge.name} and ${TEXAS_ELECTRICIAN_PARTS.calculations.name}`,
  `${TEXAS_ELECTRICIAN_MOCK_POOL_SIZE} separate questions kept for the mock exams`,
  "Worked steps for every calculation",
  "Written flashcards, question drills and a matching game",
  "AI Tutor explanations on every question",
];

/** What the course is and is not. Shown once, under the practice question. */
export function TexasElectricianLimits() {
  return <p style={{ margin: "16px 0 0", color: "#475569", fontSize: 13, lineHeight: 1.55 }}>
    {TEXAS_ELECTRICIAN_LIMITS} If your code book and a question ever disagree, go by the book and use Report to tell us.
  </p>;
}

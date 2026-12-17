import type { ClarifierPartId } from "@shared/clarifierParts";
export type ClarifierView = "isometric" | "top" | "cutaway" | "exploded";
export { CLARIFIER_PARTS, type ClarifierPart, type ClarifierPartId } from "@shared/clarifierParts";

export interface ClarifierStage {
  id: string;
  step: string;
  title: string;
  description: string;
  accent: string;
}

export const CLARIFIER_STAGES = [
  {
    id: "distribute",
    step: "01",
    title: "Distribute influent",
    description: "Mixed liquor enters the centre feedwell and is distributed with lower turbulence.",
    accent: "#38BDF8",
  },
  {
    id: "settle",
    step: "02",
    title: "Settle solids",
    description: "Biological floc settles by gravity while clarified water rises toward the surface.",
    accent: "#8B5CF6",
  },
  {
    id: "collect",
    step: "03",
    title: "Collect sludge",
    description: "Scraper arms move settled solids toward the centre hopper for controlled withdrawal.",
    accent: "#F59E0B",
  },
  {
    id: "decant",
    step: "04",
    title: "Decant effluent",
    description: "Clarified water flows evenly across the weir and into the effluent launder.",
    accent: "#34D399",
  },
] as const satisfies readonly ClarifierStage[];

export type ClarifierStageId = (typeof CLARIFIER_STAGES)[number]["id"];

export const CLARIFIER_STAGE_PARTS: Record<ClarifierStageId, ClarifierPartId> = {
  distribute: "feedwell",
  settle: "weir",
  collect: "scrapers",
  decant: "weir",
};

export function resolveClarifierCount(metadataCount: unknown, fallback: number): number {
  const parsed = typeof metadataCount === "number" ? metadataCount : Number(metadataCount);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

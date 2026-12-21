import type { NYFamily } from "@shared/nyGradePractice";

export const loadGuide = {
  activated: () => import("./activated"),
  nonactivated: () => import("./nonactivated"),
  collection: () => import("./collection"),
  treatment: () => import("./treatment"),
  distribution: () => import("./distribution"),
} satisfies Record<NYFamily, () => Promise<unknown>>;

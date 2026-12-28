import { validateRegisteredCourseSuites } from "../courseSuitePublication";
import { wastewaterPaths, wastewaterProductKey, wastewaterStreams, wastewaterVersion } from "../../shared/wastewaterPaths";
import { banks } from "./banks";

type PracticeInventory = {
  totalQuestions: number;
  calculationQuestions: number;
};

// This runs on the server once per process. Count unique practice questions across
// editions, including the regional overlap, never edition count × bank size.
function validatedInventory() {
  const published = new Map(validateRegisteredCourseSuites().map(course => [course.key, course.version]));
  return new Map(wastewaterStreams.map(stream => {
    const prompts = new Set<string>();
    const calculations = new Set<string>();
    for (const edition of wastewaterPaths.filter(path => path.stream === stream)) {
      if (published.get(edition.key) !== wastewaterVersion) throw new Error("Unpublished edition " + edition.key);
      const { practice } = banks[edition.key];
      for (const row of practice) {
        const stem = row.stem.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
        prompts.add(stem);
        if (row.calculation) calculations.add(stem);
      }
    }
    return [wastewaterProductKey(stream), {
      totalQuestions: prompts.size,
      calculationQuestions: calculations.size,
    }] as const;
  }));
}

export const wastewaterPracticeInventory: ReadonlyMap<string, PracticeInventory> = validatedInventory();
export const wastewaterInventory: ReadonlyMap<string, number> = new Map(
  [...wastewaterPracticeInventory].map(([key, inventory]) => [key, inventory.totalQuestions]),
);

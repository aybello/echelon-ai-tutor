import { validateRegisteredCourseSuites } from "../courseSuitePublication";
import { wastewaterPaths, wastewaterProductKey, wastewaterStreams, wastewaterVersion } from "../../shared/wastewaterPaths";
import { banks } from "./banks";

// This runs on the server once per process. Count unique practice questions across
// editions, including the regional overlap, never edition count × bank size.
function validatedInventory() {
  const published = new Map(validateRegisteredCourseSuites().map(course => [course.key, course.version]));
  return new Map(wastewaterStreams.map(stream => {
    const prompts = new Set<string>();
    for (const edition of wastewaterPaths.filter(path => path.stream === stream)) {
      if (published.get(edition.key) !== wastewaterVersion) throw new Error("Unpublished edition " + edition.key);
      const { practice } = banks[edition.key];
      for (const row of practice) {
        prompts.add(row.stem.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim());
      }
    }
    return [wastewaterProductKey(stream), prompts.size] as const;
  }));
}

export const wastewaterInventory: ReadonlyMap<string, number> = validatedInventory();

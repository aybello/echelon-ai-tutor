import { createHash } from "node:crypto";
import { checkPaperId } from "../../client/src/powerEngineering/practiceTopics";

const prefixes = {
  "2A2": {
    practice: /^pe-2a2-w(?:19[3-9]|20[0-8])-/,
    mock: /^pe-2a2-mw(?:13[1-9]|140)-/,
  },
  "2B1": {
    practice: /^pe-2b1-d(?:0[1-9]|1[0-8])-/,
    mock: /^pe-2b1-r(?:0[1-9]|1[0-4])-/,
  },
};
const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];

type FigureRecord = {
  id: string;
  paper: string;
  pool: string;
  questionIds: readonly string[];
  description: string;
};

// The host must authorize this single item and supply the pinned record and
// trusted asset from the same version. A matching digest alone grants no access.
export function assessmentFigure(
  paper: "2A2" | "2B1",
  pool: "practice" | "mock",
  item: { id: string; diagram: string },
  record: FigureRecord,
  png: Uint8Array
): { description: string; image: Uint8Array } {
  const { questionIds, description } = record;
  if (
    (paper !== "2A2" && paper !== "2B1") ||
    (pool !== "practice" && pool !== "mock") ||
    record.paper !== paper ||
    record.pool !== pool ||
    typeof item.id !== "string" ||
    typeof item.diagram !== "string" ||
    item.diagram !== record.id ||
    !Array.isArray(questionIds) ||
    !questionIds.includes(item.id) ||
    new Set(questionIds).size !== questionIds.length
  )
    throw new Error("Inconsistent assessment figure reference");
  for (const id of questionIds) {
    if (typeof id !== "string") throw new Error("Invalid figure member");
    checkPaperId(paper, id, pool === "practice" ? "P" : "M");
  }

  if (
    typeof description !== "string" ||
    !description.trim() ||
    description.length >= 1600 ||
    /[<>\p{Cc}\p{Cf}]/u.test(description)
  )
    throw new Error("Invalid assessment figure description");

  const prefix = item.diagram.match(prefixes[paper][pool])?.[0];
  if (
    !prefix ||
    !(png instanceof Uint8Array) ||
    png.length <= pngSignature.length
  )
    throw new Error("Invalid assessment figure");

  // Copy the exact view before checking it. Buffer.slice() would share storage.
  const image = new Uint8Array(png);
  if (
    !pngSignature.every((byte, i) => image[i] === byte) ||
    item.diagram !== prefix + createHash("sha256").update(image).digest("hex")
  )
    throw new Error("Assessment figure image mismatch");
  return { description, image };
}

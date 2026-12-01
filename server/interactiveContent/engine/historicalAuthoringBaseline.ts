import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { historicalCeuPresentationSource } from "../../ceu/historicalPresentationBaseline";

/** Test-only projection of the approved Nov 30 desk-only responsive addition
 * from 2f831a1c74df5cc29bdb91f428788bfcd96f662c. Preserve the original CSS hash;
 * pin the complete approved stylesheet before removing the exact addition.
 */
export function historicalTeamsPresentationSource(source: string): string {
  if (createHash("sha256").update(source).digest("hex") !== "371d4a7eec9eb6822d6ac3f71ef274c18a6508fc0581523b2200b6c0da142f76") {
    throw new Error("Historical Teams projection requires the exact reviewed desk addition");
  }
  const addition = `  .teams-redesign--manager .workspace-view-tabs.workspace-view-tabs--desk {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .teams-redesign--manager .workspace-view-tabs.workspace-view-tabs--desk button {
    min-width: 0;
    min-height: 44px;
    justify-content: center;
    white-space: normal;
    line-height: 1.25;
    padding: 8px;
  }
`;
  if (source.split(addition).length !== 2) throw new Error("Historical Teams projection requires the exact reviewed desk addition");
  return source.replace(addition, "");
}

/**
 * Historical publication fixtures pin the pre-external-assets authoring tool.
 * Project ONLY the two declared descriptor-publication additions out of today's
 * source. All checker, review, destination and duplicate-validation bytes remain
 * protected by the original fixture SHA256 (not a newly accepted tool hash).
 * Current runtime behavior and publisher registration have separate regressions.
 */
export function historicalAuthoringBytes(path: string): Buffer {
  const bytes = readFileSync(path);
  if (path === "client/src/pages/ContinuingEducationCourse.css") {
    return Buffer.from(historicalCeuPresentationSource(path, bytes.toString("utf8")));
  }
  if (path === "client/src/styles/TeamsRedesign.css") {
    return Buffer.from(historicalTeamsPresentationSource(bytes.toString("utf8")));
  }
  if (path !== "scripts/game-authoring/build.ts") return bytes;
  let source = bytes.toString("utf8");
  for (const addition of [
    'import { registerDescriptor } from "./overlayDescriptors";\n',
    'registerDescriptor(outFile, reviewed); ',
  ]) {
    if (source.split(addition).length !== 2) throw new Error("Historical builder projection requires the exact declared publisher hook");
    source = source.replace(addition, "");
  }
  return Buffer.from(source);
}

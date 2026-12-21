import type { NYTrack } from "../../shared/nyExamPrep";
import { createHash } from "node:crypto";
import { collectionField } from "./collectionField";
import { collectionSystems } from "./collectionSystems";
import type { Module } from "./module";
import { treatmentOperations } from "./treatmentOperations";
import { treatmentProcess } from "./treatmentProcess";

type Assignments = Record<string, [practice: string, mock: string]>;

// One symbol per reviewed technical item, grouped in fives in source order.
// Keep the local chapter (eligibility, applications, etc.) out of the sampler.
// See docs/us-launch/NY-BANK-COVERAGE.md for the sources and scope limits.
//
// M = maintenance, O = equipment operation, P = process control, L = lab,
// S = safety and administration. Lowercase means activated-sludge track only.
const treatment: Assignments = {
  inlet:          ["OMMOO MMPPO PPPPP", "OPPOP PLPMO"],
  biological:     ["PpLOO POMPO OPOMP", "POlMO pPOPp"],
  control:        ["PppPl mplMp pOpPM", "ppPLp ppPpM"],
  nutrients:      ["PPLLP LPPPP POPLP", "LPPMP OPPPL"],
  residuals:      ["POOPP POOPP POOPP", "POOOP PPLOM"],
  hydraulics:     ["MPPPO PPOOO MPPOO", "MOOMP MOMOO"],
  monitoring:     ["LLLLL LLLLL LLLLL", "LLSPL LMLLL"],
  disinfection:   ["MPOPL LPMPP LLOLP", "POOLP SPOML"],
  equipment:      ["MMMOO MOOMM OOMMM", "OOMMM MOMMM"],
  stewardship:    ["SSSSS SSSSS SSSSS", "SSSSS SSSSS"],
};

// E = equipment, R = sewer operation and repair, L = lift stations,
// M = monitoring, S = safety and administration.
const collection: Assignments = {
  conveyance:     ["RRRRR MRRRR RRREM", "MRRRR RRRSR"],
  gravity:        ["RRMMM MRRRM MRRMM", "RMRMR MRMMM"],
  wetweather:     ["MMMMM MMEMM MMMMM", "MMMMM MMMEM"],
  lift:           ["LLLLL LLLLL LLLLL", "LLLLL LLLLL"],
  pumping:        ["ELLEE EELSL LEEEL", "LLELE ELELE"],
  inspection:     ["REEEE EEEEE MEMME", "REEES EEEES"],
  cleaning:       ["ERRRR EEMSM EEEMR", "REEMR MEEMS"],
  rehabilitation: ["RRRMR RRSMS RRRMM", "RMMSR SRRMR"],
  safety:         ["SSSSS SSSSS SSSSS", "SSSSS SSSSS"],
  management:     ["SRSSS SSSMR SSSSS", "SSSSS SRSSS"],
};

// Bind each position to the complete authored tuples. Changing a prompt,
// option, explanation, calculation, order or difficulty requires reclassification.
// An outdated table contributes zero eligible items for that stream.
function indexCore(
  stream: "treatment" | "collection", core: Module[], assignments: Assignments, expected: string,
) {
  const rows = new Map<string, string>();
  const snapshot = core.map(m => [m.lesson.area, m.practice, m.mock]);
  if (createHash("sha256").update(JSON.stringify(snapshot)).digest("hex") !== expected) return rows;
  for (const chapter of core) {
    const area = chapter.lesson.area;
    for (const pool of ["practice", "mock"] as const) {
      const labels = assignments[area]?.[pool === "practice" ? 0 : 1]?.replaceAll(" ", "");
      if (!labels || labels.length !== chapter[pool].length) return new Map<string, string>();
      Array.from(labels).forEach((label, index) => {
        rows.set(`us-ww-ny-${stream}.${area}.${pool}.${index + 1}`, label);
      });
    }
  }
  return rows;
}

const plant = indexCore("treatment", [...treatmentProcess, ...treatmentOperations], treatment,
  "a20eee1c94a8e3dd55fb24c48c1241570fe4162bdc749b13549322aaee43d6cc");
const sewer = indexCore("collection", [...collectionSystems, ...collectionField], collection,
  "b5147902981d55644158034840cc762db70793467955c15446e5b5023282561b");

// Positions follow the public NY guide. The activated outline combines
// equipment evaluation, maintenance and operation into the same domain.
export function nyDomain(track: NYTrack, id: string): number | undefined {
  const label = track === "collection" ? sewer.get(id) : plant.get(id);
  if (!label) return undefined;
  let index = -1;
  if (track === "collection") index = "ERLMS".indexOf(label);
  if (track === "nonactivated") index = "MOPLS".indexOf(label);
  if (track === "activated") index = "OPLS".indexOf(label.toUpperCase().replace("M", "O"));
  return index >= 0 ? index : undefined;
}

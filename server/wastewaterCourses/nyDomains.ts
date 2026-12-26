import type { NYTrack } from "../../shared/nyExamPrep";
import { createHash } from "node:crypto";
import { curricula } from "./banks";
import type { Module } from "./module";

type Assignments = Record<string, [practice: string, mock: string]>;

// One symbol per reviewed technical item, grouped in fives in source order.
// Keep the local chapter (eligibility, applications, etc.) out of the sampler.
// See docs/us-launch/NY-BANK-COVERAGE.md for the sources and scope limits.
//
// M = maintenance, O = equipment operation, P = process control, L = lab,
// S = safety and administration. Lowercase means activated-sludge track only.
const treatment: Assignments = {
  inlet:          ["OMMOO MMPPO PPPPP OPPOM PPPPL PPOOP OOPMP MPPOM MPPPP PPppM", "OPPOP PLPMO"],
  biological:     ["PpLOO POMPO OPOMP pllMp OMPPP OPMOP OOOPP PPPPP OPMPP POPPP", "POlMO pPOPp"],
  control:        ["PppPl mplMp pOpPM ppppl llppp lppmp Plppp plpol lpPPP pPpPP", "ppPLp ppPpM"],
  nutrients:      ["PPLLP LPPPP POPLP pPpPP ppPPL ppppL PpPPp PPPpP OOPpp PSpPP", "LPPMP OPPPL"],
  residuals:      ["POOPP POOPP POOPP OOOPP LPOP PPPPO OpPPP PPLPS PSPSO SLPSO", "POOOP PPLOM"],
  hydraulics:     ["MPPPO PPOOO MPPOO OOOMM OOOO OOOMO OOOOO OOOOO OPOOO OMOMO", "MOOMP MOMOO"],
  monitoring:     ["LLLLL LLLLL LLLLL LLLLL LLML LLLlL LLLLL LLLLL LLLLL LLLLL", "LLSPL LMLLL"],
  disinfection:   ["MPOPL LPMPP LLOLP PLPLP MPLP PLPPM OPPPM LSOOP PLPPS OOLOL", "POOLP SPOML"],
  equipment:      ["MMMOO MOOMM OOMMM SOMMS OOMM OOOOO OOOMM MMMMM OMOMM OOOOS", "OOMMM MOMMM"],
  stewardship:    ["SSSSS SSSSS SSSSS SSSSS SSSS SSSSS SSSSS SSSSS SSSSS SSPSS", "SSSSS SSSSS"],
};

// E = equipment, R = sewer operation and repair, L = lift stations,
// M = monitoring, S = safety and administration.
const collection: Assignments = {
  conveyance:     ["RRRRR MRRRR RRREM RRRRM RRRRR RRRRR MRRRR RLRRS RERRE RERRM", "MRRRR RRRSR"],
  gravity:        ["RRMMM MRRRM MRRMM RMMRM MRMMR RMMEM MMRMM RRRRR MMMRM MEEMR", "RMRMR MRMMM"],
  wetweather:     ["MMMMM MMEMM MMMMM MMMMM MMEMM MRLMM MMMMM MMRMM MMMMM MMRMM", "MMMMM MMMEM"],
  lift:           ["LLLLL LLLLL LLLLL LLLLL LLLLL LLLLL LLLLL LLLLL LLLLL LLLLL", "LLLLL LLLLL"],
  pumping:        ["ELLEE EELSL LEEEL LLELL ELES RRERE EEEEE MEEEE LEEEE REEEE", "LLELE ELELE"],
  inspection:     ["REEEE EEEEE MEMME MEEEE MMME MEMMM MSMMM EEEEE EEMEE MMSME", "REEES EEEES"],
  cleaning:       ["ERRRR EEMSM EEEMR REMSM EMSE EEERR SEERE EEEEE EESEE SRERE", "REEMR MEEMS"],
  rehabilitation: ["RRRMR RRSMS RRRMM RRLMM RMRS RRRRM RMRER ERRRE RRRRR ERRRR", "RMMSR SRRMR"],
  safety:         ["SSSSS SSSSS SSSSS SSSSS SSSS SSSSS SSSSS SSSSS SSSSS SSSSS", "SSSSS SSSSS"],
  management:     ["SRSSS SSSMR SSSSS SMSSR SSSS SSSSS SSSSS SSSSM SSSSR SSSSS", "SSSSS SRSSS"],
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
        rows.set(`${stream}.${area}.${pool}.${index + 1}`, label);
      });
    }
  }
  return rows;
}

const plant = indexCore("treatment", curricula.treatment.core, treatment,
  "e1ffac45df5240ebabab11a9eff20094d55a4094355769ff304fa7c969d49f8b");
const sewer = indexCore("collection", curricula.collection.core, collection,
  "75f00337070a524b77330a2c04652cd6d0853ea855c0143bea05627afe944285");

// TN combines equipment domains. WY separates them, lists laboratory first
// and includes activated sludge. Neither edition uses local licensing items.
export function outlineDomain(id: string) {
  if (id.startsWith("us-ww-tn-treatment.")) return domain("activated", id.slice("us-ww-tn-".length));
  if (/^us-ww-(?:wy|ct|ma|me|ri)-collection\./.test(id)) return domain("collection", id.slice("us-ww-wy-".length));
  if (id.startsWith("us-ww-wy-treatment.")) {
    const label = plant.get(id.slice("us-ww-wy-".length));
    if (label) return "LMOPS".indexOf(label.toUpperCase());
  }
}

export function nyDomain(track: NYTrack, id: string): number | undefined {
  if (!id.startsWith("us-ww-ny-")) return;
  return domain(track, id.slice("us-ww-ny-".length));
}

// The activated outline combines equipment evaluation, maintenance and operation.
function domain(track: NYTrack, id: string): number | undefined {
  const label = track === "collection" ? sewer.get(id) : plant.get(id);
  if (!label) return undefined;
  let index = -1;
  if (track === "collection") index = "ERLMS".indexOf(label);
  if (track === "nonactivated") index = "MOPLS".indexOf(label);
  if (track === "activated") index = "OPLS".indexOf(label.toUpperCase().replace("M", "O"));
  return index >= 0 ? index : undefined;
}

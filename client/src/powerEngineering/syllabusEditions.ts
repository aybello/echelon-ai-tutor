import inventory from "./review-packages.json";
import { paperFormat, papersByClass, type Paper } from "./papers";

// Offline mapping from the January 2027 exam map. The syllabus printing,
// delivery format and editorial package revision have separate timelines.
type Level = keyof typeof papersByClass;
const editions = {
  1: {
    printed: "2026-01",
    source:
      "https://www.sopeec.org/media/4wgp4xhy/syllabus1stclassrevised2014.pdf",
    manifest:
      "238390d7632bd9355b1540a2ed66598f7b83f4b36ed50a29472bd86839e41f13",
  },
  2: {
    printed: "2024-11",
    source: "https://www.sopeec.org/syllabus/second-class/",
    manifest:
      "a732fbf53cacdaac83d35c09837119308de7e6db3f892ecf4d318ffd19366555",
  },
  3: {
    printed: "2022-11",
    source: "https://www.sopeec.org/media/tqynym0n/syllabusthirdclass.pdf",
    manifest:
      "d1106e7a8674d61a22693e54578f611155758b372cb68d35b54656f279acb858",
  },
  4: {
    printed: "2022-11",
    effective: "2017-11-01",
    source: "https://www.sopeec.org/media/b34fhmra/syllabusfourthclass.pdf",
    manifest:
      "0e3af6313047a93e693ee26c3f2f9115a0af46ceda3a69c0a1efbbf3c136e462",
  },
  5: {
    printed: "2022-11",
    source: "https://www.sopeec.org/media/1lqelnt0/syllabusfifthclass.pdf",
    manifest:
      "3045f8a406d5dce6e1ff71d482c27b101357c90ad65bb2e4ed967d716be057c9",
  },
} as const satisfies Record<
  Level,
  { printed: string; effective?: string; source: string; manifest: string }
>;

// Pass null only when starting a certificate. A later paper needs the
// retained class edition, even across the First Class format transition.
// Matching the inventory does not verify archive bytes or authorize use.
export async function resolveSyllabus(
  paper: Paper,
  previousEdition: string | null,
  stages: readonly (typeof inventory.stages)[number][] = inventory.stages
) {
  const { level } = paperFormat(paper);
  const papers: readonly Paper[] = papersByClass[level];
  if (!papers?.includes(paper)) throw new Error("Unknown national paper");
  const edition = editions[level];
  const id = `SOPEEC-${level}-${edition.printed}`;
  if (previousEdition !== null && previousEdition !== id)
    return { status: "edition-mismatch" } as const;

  // One pin covers the class's ordered stage records, including all outer
  // and member hashes. Recheck scope before updating a changed class pin.
  const records = stages
    .filter(s => papers.some(p => Object.hasOwn(s.papers, p)))
    .sort((a, b) => a.stage - b.stage);
  // Stage 1's additionalPracticeFromPilot is a cross-reference. Include
  // each actual contribution once, including a cards-only paper if present.
  const packages = records.flatMap(
    ({ stage, revision, packageSha256, papers }) => {
      const bank = Object.entries(papers).find(([p]) => p === paper)?.[1];
      return bank ? [{ stage, revision, packageSha256, ...bank }] : [];
    }
  );
  const bytes = new TextEncoder().encode(JSON.stringify(records));
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const digest = Array.from(hash, n => n.toString(16).padStart(2, "0")).join(
    ""
  );
  if (digest !== edition.manifest)
    return { status: "needs-verification" } as const;
  return {
    status: "mapped",
    id,
    printed: edition.printed,
    effective: "effective" in edition ? edition.effective : undefined,
    source: edition.source,
    hasBank: packages.some(p => p.practice + p.reserved > 0),
    packages,
  } as const;
}

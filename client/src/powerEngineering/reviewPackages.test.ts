import { expect, it } from "vitest";
import inventory from "./review-packages.json";
import { paperFormat, papersByClass, type Paper } from "./papers";
import pilot from "./pilot-manifest.json";

it("records only counts and hashes and keeps the pilot separate from Stage 1", () => {
  const covered = new Map<string, number>();
  let items = 0;
  let cards = 0;
  const hash = /^[a-f0-9]{64}$/;
  for (const [index, s] of inventory.stages.entries()) {
    expect(s.stage).toBe(index);
    expect(s.status).toBe("private-review");
    expect(s.packageSha256).toMatch(hash);
    for (const [key, rec] of Object.entries(s.papers)) {
      expect(
        Object.keys(rec).every(k =>
          /^(practice|reserved|cards)(Sha256)?$/.test(k)
        )
      ).toBe(true);
      const record = rec as unknown as Record<string, string | number>;
      for (const field of ["practice", "reserved", "cards"]) {
        const n = Number(record[field] ?? 0);
        expect(Number.isSafeInteger(n) && n >= 0).toBe(true);
        if (n) expect(record[field + "Sha256"]).toMatch(hash);
        else expect(record[field + "Sha256"]).toBeUndefined();
        if (field === "cards") {
          cards += n;
          continue;
        }
        items += n;
        const id = key + "/" + field;
        covered.set(id, (covered.get(id) ?? 0) + n);
      }
    }
  }
  expect(inventory.stages.map(s => s.stage)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  expect(inventory.stages[0].papers["4A"]?.practiceSha256).toBe(
    pilot.bankSha256
  );
  expect(inventory.stages[1].additionalPracticeFromPilot?.["4A"]).toBe(
    pilot.items
  );
  const papers: Paper[] = Object.values(papersByClass).flat();
  expect(covered.size).toBe(papers.length * 2);
  for (const paper of papers) {
    const { practiceTarget, reservedTarget } = paperFormat(paper);
    expect(covered.get(paper + "/practice")).toBeLessThanOrEqual(
      practiceTarget
    );
    expect(covered.get(paper + "/reserved")).toBeLessThanOrEqual(
      reservedTarget
    );
  }
  expect(covered.get("4A/practice")).toBe(500);
  expect(covered.get("1B2/practice")).toBe(19);
  expect(covered.get("1B2/reserved")).toBe(21);
  expect(covered.get("1B1/practice")).toBe(11);
  expect(covered.get("1B1/reserved")).toBe(12);
  expect(covered.get("2A1/practice")).toBe(228);
  expect(covered.get("2A1/reserved")).toBe(152);
  expect(covered.get("1B3/practice")).toBe(284);
  expect(covered.get("1B3/reserved")).toBe(179);
  expect(items).toBe(8664);
  expect(cards).toBe(644);
});

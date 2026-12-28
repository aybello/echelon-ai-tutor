import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { drawQuebecWastewaterMock, QUEBEC_WASTEWATER_BANKS } from "../shared/quebecWastewater";

// Exercise the production selector with the real classification metadata.
// Keep unpublished question text and answers out of the test output.
type Entry = { bankKey: string; questionNum: number; module: string; topic: string | null };
for (const bank of QUEBEC_WASTEWATER_BANKS) {
  const id = bank.courseKey.slice(3);
  const source: Entry[] = JSON.parse(readFileSync(`content/qc-banks/${id}/questions/bank-250.json`, "utf8"));
  const pool = source.map(({ bankKey, questionNum, module, topic }) => ({ bankKey, questionNum, module, topic }));
  for (const profile of bank.profiles) {
    it(`${bank.certificate} ${profile.id} draws the prescribed mix from all eligible numbers`, () => {
      expect(pool).toHaveLength(250);
      const seen = new Set<number>();
      let seed = 47;
      const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
      for (let n = 0; n < 100; n++) {
        const form = drawQuebecWastewaterMock(bank.courseKey, profile.id, pool, random);
        expect(form).toHaveLength(profile.practiceCount);
        expect(new Set(form.map(row => row.questionNum)).size).toBe(profile.practiceCount);
        const allocation = bank.domains.map(domain => form.filter(row => domain.modules.includes(row.module)
          || (row.topic && domain.topics[row.module]?.includes(row.topic))).length);
        expect(allocation).toEqual(profile.practiceAllocation);
        form.forEach(row => seen.add(row.questionNum));
      }
      expect(seen.size).toBe(250);
    });
  }
}

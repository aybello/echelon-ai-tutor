import { fixtureConfig, syntheticWastewaterPool } from "./quebecWastewater.fixture";
import { describe, expect, it } from "vitest";
import {
  QUEBEC_WASTEWATER_BANKS, drawQuebecWastewaterMock, quebecWastewaterBank, quebecWastewaterProfile,
} from "./quebecWastewater";

function pool(key: keyof typeof fixtureConfig) {
  return syntheticWastewaterPool(key).map(({ bankKey, questionNum, module, topic }) =>
    Object.freeze({ bankKey, questionNum, module, topic }));
}

function seeded(seed: number) {
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
}

describe("Québec wastewater private practice formats", () => {
  it("keeps the two immutable draft descriptions separate from their content", () => {
    expect(QUEBEC_WASTEWATER_BANKS).toHaveLength(2);
    expect(Object.isFrozen(QUEBEC_WASTEWATER_BANKS)).toBe(true);
    for (const bank of QUEBEC_WASTEWATER_BANKS) {
      const config = fixtureConfig[bank.courseKey];
      expect(bank).toMatchObject({
        courseKey: `qc-${config.id}`, bankKey: config.bankKey, certificate: config.certificate,
        label: config.label, track: config.stream, language: config.locale,
        status: "unreviewed-local-only", count: config.count, conceptualCount: config.count - config.calcCount,
        durationMinutes: 180, passPercent: 60,
      });
      expect(quebecWastewaterBank(bank.bankKey)).toBe(bank);
      expect(quebecWastewaterBank(bank.courseKey)).toBe(bank);
      expect(bank.profiles).toHaveLength(2);
      for (const value of [bank, bank.domains, ...bank.domains, bank.profiles, ...bank.profiles,
        ...bank.profiles.flatMap(p => [p.practiceAllocation, p.publishedQuestionRange]),
        ...bank.domains.flatMap(d => [d.modules, d.topics, ...Object.values(d.topics)])]) {
        expect(Object.isFrozen(value)).toBe(true);
      }
    }
    expect(JSON.stringify(QUEBEC_WASTEWATER_BANKS)).not.toMatch(/correctIndex|correctAnswer|explanation|questionNum|price/);
  });

  it.each([
    ["qc-ow1", "acces", "Accès", 50, [45, 50], [12, 10, 28]],
    ["qc-ow1", "rehaussement", "Rehaussement", 35, [30, 40], [8, 7, 20]],
    ["qc-ow2", "initial", "Qualification", 40, [35, 45], [5, 5, 16, 14]],
    ["qc-ow2", "rehaussement", "Rehaussement", 32, [30, 40], [4, 4, 13, 11]],
  ] as const)("draws %s %s with the route's exact allocation and no duplicates", (key, id, label, count, range, quota) => {
    const bank = quebecWastewaterBank(key)!;
    expect(quebecWastewaterProfile(key, id)).toMatchObject({
      id, label, practiceCount: count, publishedQuestionRange: range, practiceAllocation: quota,
    });
    expect(quebecWastewaterProfile(bank.bankKey, id)).toBe(quebecWastewaterProfile(key, id));
    const rows = Object.freeze(pool(key));
    expect(rows).toHaveLength(250);
    const modules = new Set(rows.map(row => row.module));
    expect(modules).toEqual(new Set(bank.domains.flatMap(d => [...d.modules, ...Object.keys(d.topics)])));
    for (const domain of bank.domains) {
      for (const [module, topics] of Object.entries(domain.topics)) {
        const seen = new Set(rows.filter(r => r.module === module).map(r => r.topic));
        for (const topic of topics) expect(seen.has(topic)).toBe(true);
      }
    }
    const draws = new Set<number>();
    for (let seed = 1; seed <= 100; seed++) {
      const issued = drawQuebecWastewaterMock(key, id, rows, seeded(seed));
      expect(issued).toHaveLength(count);
      expect(new Set(issued.map(r => r.questionNum)).size).toBe(count);
      const counts = bank.domains.map(domain => issued.filter(row => domain.modules.includes(row.module)
        || domain.topics[row.module]?.includes(row.topic)).length);
      expect(counts).toEqual(quota);
      issued.forEach(r => draws.add(r.questionNum));
    }
    expect(draws.size).toBe(rows.length);
    const first = drawQuebecWastewaterMock(key, id, rows, seeded(317));
    expect(drawQuebecWastewaterMock(bank.bankKey, id, rows, seeded(317))).toEqual(first);
    expect(drawQuebecWastewaterMock(key, id, rows, seeded(318))).not.toEqual(first);
  });

  it("splits collection and headworks by exact topic, with nullable topics elsewhere", () => {
    const bank = quebecWastewaterBank("qc-ow1")!;
    const rows = pool(bank.courseKey).map(({ questionNum: id, module, topic }) => ({
      id, module, topic: module === "Collecte et prétraitement" ? topic : null,
    }));
    const issued = drawQuebecWastewaterMock(bank.courseKey, "acces", rows, seeded(1));
    const network = issued.filter(r => bank.domains[0].modules.includes(r.module) ||
      (r.module === "Collecte et prétraitement" &&
        ["Apports d'eaux parasites", "Diagnostic du réseau", "Configuration des égouts", "Débits du réseau"].includes(r.topic!)));
    expect(network).toHaveLength(12);
    expect(issued.filter(r => bank.domains[1].modules.includes(r.module))).toHaveLength(10);
    for (const topic of [null, undefined, "", "Réseau"]) {
      expect(() => drawQuebecWastewaterMock(bank.courseKey, "acces",
        [...rows, { id: 501, module: "Collecte et prétraitement", topic }])).toThrow(/Unclassified/);
    }
  });

  it("never substitutes another profile, certificate or qualification path", () => {
    for (const key of [null, undefined, "qc-opa", "QC-OW2", "constructor", "ow1", "qc-ow3"]) {
      expect(quebecWastewaterBank(key)).toBeUndefined();
    }
    for (const id of [null, undefined, "", "initial", "diplome", "acces ", "toString"]) {
      expect(quebecWastewaterProfile("qc-ow1", id)).toBeUndefined();
    }
    for (const [key, id] of [["qc-ow2", "acces"], ["qc-ow1", "initial"], ["qc-ost", "rehaussement"]]) {
      expect(() => drawQuebecWastewaterMock(key, id, [])).toThrow(/profile/);
    }
  });

  it("rejects bad metadata and insufficient domains even if other buckets have spare items", () => {
    const key = "qc-ow2";
    const rows = pool(key);
    const draw = (candidates: Parameters<typeof drawQuebecWastewaterMock>[2]) =>
      drawQuebecWastewaterMock(key, "initial", candidates, seeded(123));
    expect(() => draw([])).toThrow(/Insufficient/);
    expect(() => draw(rows.filter(r => r.module !== "Mesure du débit"))).toThrow(/Insufficient/);
    for (const extra of [rows[0], { ...rows[0], questionNum: 0 }, { module: rows[0].module },
      { ...rows[0], questionNum: 500, bankKey: "qc-ow1-station-mecanisee" },
      { ...rows[0], questionNum: 500, module: "constructor" }, { ...rows[0], questionNum: 500, id: 99 }]) {
      expect(() => draw([...rows, extra])).toThrow();
    }
    for (const n of [-1, 1, Number.NaN]) expect(() => drawQuebecWastewaterMock(key, "initial", rows, () => n)).toThrow(/random/);
  });
});

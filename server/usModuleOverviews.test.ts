/**
 * Guards the US state bank module topic-notes (study-note overviews).
 * Every content/us-banks/<bank>/overviews.json must:
 *  - be valid JSON of shape { [moduleName]: ModuleOverview }
 *  - cover exactly the distinct `module` values in that bank's questions
 *  - have a usable shape for ModuleOverviewPanel (intro, keyPoints[], examTips[])
 * These are seeded into the module_overviews table by scripts/push-us-overviews.mjs.
 */
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const banksDir = join(process.cwd(), "content", "us-banks");
const banks = readdirSync(banksDir).filter(b =>
  existsSync(join(banksDir, b, "overviews.json"))
);

describe("US bank module overviews (topic notes)", () => {
  it("covers every US bank (96 inactive banks authored)", () => {
    expect(banks.length).toBeGreaterThanOrEqual(96);
  });

  it.each(banks)("%s has well-formed overviews covering its question modules", (bank) => {
    const ov = JSON.parse(readFileSync(join(banksDir, bank, "overviews.json"), "utf8")) as Record<string, any>;
    const manifest = JSON.parse(readFileSync(join(banksDir, bank, "manifest.json"), "utf8"));
    const items = JSON.parse(readFileSync(join(banksDir, bank, manifest.file), "utf8")) as any[];
    const questionModules = [...new Set(items.map(q => q.module ?? "General"))];

    // key coverage: one overview per distinct question module, no extras
    expect(new Set(Object.keys(ov))).toEqual(new Set(questionModules));

    for (const [name, o] of Object.entries(ov)) {
      expect(typeof o.title).toBe("string");
      expect(o.title.length).toBeGreaterThan(0);
      expect(typeof o.intro).toBe("string");
      expect(o.intro.length).toBeGreaterThan(20);
      expect(Array.isArray(o.keyPoints)).toBe(true);
      expect(o.keyPoints.length).toBeGreaterThanOrEqual(3);
      for (const kp of o.keyPoints) {
        expect(typeof kp.heading).toBe("string");
        expect(typeof kp.body).toBe("string");
        expect(kp.body.length).toBeGreaterThan(0);
      }
      expect(Array.isArray(o.examTips)).toBe(true);
      expect(o.examTips.length).toBeGreaterThanOrEqual(2);
      if (o.formulaHint !== undefined) expect(typeof o.formulaHint).toBe("string");
      // keyed by the module name
      expect(name.length).toBeGreaterThan(0);
    }
  });
});

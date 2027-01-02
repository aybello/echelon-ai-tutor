import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { assessmentFigure } from "./assessmentFigure";

// One synthetic, single-pixel PNG.
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64"
);
const digest = createHash("sha256").update(png).digest("hex");

function fixture(paper = "2A2", pool = "practice", slot = "pe-2a2-w193") {
  const prefix = "PE-" + paper + (pool === "practice" ? "-P-" : "-M-");
  const item = { id: prefix + "9002", diagram: slot + "-" + digest, key: 2 };
  const record = {
    id: item.diagram,
    paper,
    pool,
    questionIds: [prefix + "9001", item.id],
    description: "A single dot.",
    notes: "Fixture only",
  };
  return { item, record };
}

describe("server-side assessment figure projection", () => {
  it("returns only the description and an independent copy of the exact PNG view", () => {
    const { item, record } = fixture();
    const source = Buffer.concat([Buffer.of(1), png, Buffer.of(2)]);
    const bytes = source.subarray(1, -1);
    const figure = assessmentFigure("2A2", "practice", item, record, bytes);
    bytes.fill(0);
    expect(figure).toStrictEqual({
      description: "A single dot.",
      image: new Uint8Array(png),
    });
    expect(figure.image.buffer.byteLength).toBe(png.length);
  });

  for (const [paper, pool, stem, first, last] of [
    ["2A2", "practice", "pe-2a2-w", 193, 208],
    ["2A2", "mock", "pe-2a2-mw", 131, 140],
    ["2B1", "practice", "pe-2b1-d", 1, 18],
    ["2B1", "mock", "pe-2b1-r", 1, 14],
  ] as const) {
    it(`accepts only the assigned ${paper} ${pool} range`, () => {
      const read = (n: number) => {
        const slot = stem + String(n).padStart(2, "0");
        const { item, record } = fixture(paper, pool, slot);
        return assessmentFigure(paper, pool, item, record, png);
      };
      for (let n = first; n <= last; n++)
        expect(read(n).description).toBe("A single dot.");
      expect(() => read(first - 1)).toThrow();
      expect(() => read(last + 1)).toThrow();
    });
  }

  it("requires matching item, paper, pool and well-scoped membership", () => {
    const { item, record } = fixture();
    for (const change of [
      { paper: "2B1" },
      { pool: "mock" },
      { id: "pe-2a2-w194-" + digest },
      { questionIds: [] },
      { questionIds: ["PE-2A2-P-9001"] },
      { questionIds: [item.id, item.id] },
      { questionIds: [item.id, "PE-2B1-P-9001"] },
      { questionIds: [item.id, "PE-2A2-M-9001"] },
      { questionIds: [item.id, "PE-2A2-P-0000"] },
    ])
      expect(() =>
        assessmentFigure("2A2", "practice", item, { ...record, ...change }, png)
      ).toThrow();
  });

  it("checks the entire diagram ID even if the record and item agree", () => {
    const { item, record } = fixture();
    for (const diagram of [
      "pe-2a2-mw131-" + digest,
      "pe-2b1-d01-" + digest,
      "pe-2a2-w0193-" + digest,
      "pe-2a2-w193-" + digest.toUpperCase(),
      item.diagram.slice(0, -1),
      item.diagram + ".png",
    ])
      expect(() =>
        assessmentFigure(
          "2A2",
          "practice",
          { ...item, diagram },
          { ...record, id: diagram },
          png
        )
      ).toThrow();
  });

  it("rejects changed bytes and checks the signature independently of the digest", () => {
    const { item, record } = fixture();
    const changed = new Uint8Array(png);
    changed[20] ^= 1;
    expect(() =>
      assessmentFigure("2A2", "practice", item, record, changed)
    ).toThrow();
    const other = Buffer.from("fixture data");
    const diagram =
      "pe-2a2-w193-" + createHash("sha256").update(other).digest("hex");
    expect(() =>
      assessmentFigure(
        "2A2",
        "practice",
        { ...item, diagram },
        { ...record, id: diagram },
        other
      )
    ).toThrow();
  });

  it("requires a bounded plain-text description", () => {
    const { item, record } = fixture();
    const read = (description: string) =>
      assessmentFigure(
        "2A2",
        "practice",
        item,
        { ...record, description },
        png
      );
    expect(read("x".repeat(1599)).description).toHaveLength(1599);
    for (const text of [" ", "<b>dot</b>", "x\0y", "x".repeat(1600)])
      expect(() => read(text)).toThrow();
  });
});

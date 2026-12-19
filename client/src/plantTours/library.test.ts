import { statSync } from "node:fs";
import { resolve } from "node:path";
import { Box3, Mesh } from "three";
import { describe, expect, it } from "vitest";
import { currentEdition, fallback, filmUrl, filterTours, formatTime, narration, poster, provinces, readTime, tours } from "./library";
import { batchParts, createModule } from "./model";
import { contactField } from "./surfaces";

const size = (path: string) => statSync(resolve(process.cwd(), "client/public", path.slice(1))).size;

describe("Canadian plant gallery", () => {
  it("covers every province and keeps the two project updates distinct", () => {
    expect(tours).toHaveLength(22);
    expect(new Set(tours.map(t => t.id)).size).toBe(22);
    expect(
      tours
        .filter(t => t.status === "upgrade")
        .map(t => t.id)
        .sort()
    ).toEqual(["north-end", "riverhead"]);
    expect(filterTours("", "", "water")).toHaveLength(10);
    expect(filterTours("", "", "waste")).toHaveLength(12);
    for (const code of Object.keys(provinces)) {
      expect(filterTours("", code, "water")).toHaveLength(1);
      expect(filterTours("", code, "waste").length).toBeGreaterThanOrEqual(1);
    }
  });

  it("searches equipment, captions, facilities and French titles without accents", () => {
    expect(filterTours("struvite", "", "").map(t => t.id)).toEqual(["saskatoon-recovery"]);
    expect(filterTours("Turtle Creek", "NB", "water").map(t => t.id)).toEqual(["turtle-creek"]);
    expect(filterTours("turtle", "AB", "")).toEqual([]);
    expect(filterTours("vercheres", "QC", "water")[0].id).toBe("vercheres");
    expect(filterTours("shepard", "AB", "waste")[0].id).toBe("calgary-reuse");
    expect(formatTime(68.7)).toBe("1:08");
  });

  it("only offers films when both editions have a media host", () => {
    expect(currentEdition("original", "")).toBe("interactive");
    expect(currentEdition("cutaway", "")).toBe("interactive");
    expect(currentEdition(null, "/films")).toBe("cutaway");
    expect(currentEdition("unknown", "/films")).toBe("cutaway");
    expect(currentEdition("original", "/films")).toBe("original");
    expect(currentEdition("interactive", "/films")).toBe("interactive");
  });

  it.each(tours)("has four playable, sourced chapters for $id", tour => {
    expect(size(narration(tour.id))).toBeGreaterThan(100_000);
    expect(size(poster(tour.id))).toBeGreaterThan(5000);
    expect(size(poster(tour.id, "cutaway"))).toBeGreaterThan(5000);
    expect(poster(tour.id, "original")).toBe(poster(tour.id));
    expect(filmUrl(tour.id, "original").split("/").pop()).toBe(tour.id + ".mp4");
    expect(filmUrl(tour.id, "cutaway").split("/").pop()).toBe("cutaway-" + tour.id + ".mp4");
    expect(tour.titleFr).not.toEqual(tour.title);
    expect(new URL(tour.source).protocol).toBe("https:");
    expect(tour.stages[0].start).toBe(0);
    expect(tour.stages).toHaveLength(4);
    expect(new Set(tour.stages.map(s => s.model)).size).toBe(4);
    tour.stages.forEach((s, i) => {
      expect(readTime(tour, s.start).index).toBe(i);
      if (i > 0) expect(readTime(tour, s.start - 0.01).index).toBe(i - 1);
      expect(s.captions[0].at).toBe(s.start);
      expect(s.captions.length).toBeGreaterThan(1);
      for (const [j, cue] of s.captions.entries()) {
        if (j > 0) expect(cue.at).toBeGreaterThan(s.captions[j - 1].at);
        expect(cue.at).toBeLessThan(tour.stages[i + 1]?.start ?? tour.duration);
        expect(readTime(tour, cue.at).caption).toBe(cue.text);
      }
    });
  });
  it("keeps separate finishes and contact shading for the clarifier", () => {
    const { root } = createModule("clarifier");
    batchParts(root);
    root.updateMatrixWorld();
    const field = contactField(root);
    expect(field.image.data?.some(value => value > 0)).toBe(true);
    expect(field.image.data?.some(value => value === 0)).toBe(true);
    field.dispose();
    const surface = new Map<string, number>();
    root.traverse(part => {
      if (!(part instanceof Mesh)) return;
      surface.set(part.material.name, part.material.roughness);
      part.geometry.dispose();
      part.material.dispose();
    });
    expect(surface.get("mineral")).toBeGreaterThan(surface.get("metal")!);
    expect(surface.get("metal")).toBeGreaterThan(surface.get("liquid")!);
  });
  it("can animate every illustrated stage with finite transforms", () => {
    const keys = new Set(tours.flatMap(t => t.stages.map(s => s.model)));
    for (const key of keys) {
      expect(size(fallback(key))).toBeGreaterThan(5000);
      const { root, ticks } = createModule(key);
      expect(ticks.length).toBeGreaterThan(0);
      batchParts(root);
      for (const time of [0, 1.3, 8.4]) {
        for (const tick of ticks) tick(time);
        root.updateMatrixWorld();
        const bounds = new Box3().setFromObject(root, true);
        expect([...bounds.min.toArray(), ...bounds.max.toArray()].every(Number.isFinite)).toBe(true);
        expect(bounds.max.y).toBeGreaterThan(0.25);
      }
      root.traverse(obj => {
        if (obj instanceof Mesh) {
          obj.geometry.dispose();
          obj.material.dispose();
        }
      });
    }
  });
});

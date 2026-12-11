import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import media from "../../shared/ceuManagedMedia.json";
import previewSources from "../../prototypes/ui-ux-preview/media-sources.json";
import { historicalCeuPresentationSource } from "./historicalPresentationBaseline";

const root = new URL("../../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const baselineBytes = read("server/ceu/fixtures/managed-media-baseline-7f604509.json");
// URL-only migration baseline from main 7f604509; not a new content approval.
expect(digest(baselineBytes)).toBe("4f356066df84b004d8b42065d8b84109f07163246758eb9f12df992f0bbe0227");
const baseline = JSON.parse(baselineBytes) as Record<string, string>;
const assets = Object.entries(media);
const runtimeFiles = Object.keys(baseline);

// The 2026-11-26 audit corrects this foundation course's misclassification.
// Keep the historical media/content hash intact. Normalize only these seven
// approved fields, after asserting the corrected values, so every other byte
// remains protected by the original baseline rather than a refreshed digest.
function normalizeWastewaterClassification(source: string): string {
  const catalogue = JSON.parse(source);
  // Reject lexical/formatting changes before projecting the seven fields.
  expect(source).toBe(JSON.stringify(catalogue, null, 2) + "\n");
  const course = catalogue.find((item: { key: string }) => item.key === "ceu-wastewater-treatment-concepts");
  expect(course).toMatchObject({
    stream: "wastewater",
    group: "foundations",
    regionLabel: "Operator foundations",
    approvalStatus: "not_submitted",
    statusLabel: "Not submitted for approval",
    statusDescription: "Educational foundation course. Not submitted for regulatory approval in any jurisdiction.",
    publicDisclosure: "No approved CEUs or regulatory recognition are awarded. Duration is being validated; no contact-hour award is made by this pilot. This foundation course has not been submitted for approval in any jurisdiction. Use current facility procedures and applicable requirements for operational decisions.",
  });
  Object.assign(course, {
    stream: "drinking_water",
    group: "applied",
    regionLabel: "Ontario drinking water",
    approvalStatus: "director_approval_required",
    statusLabel: "Director approval required",
    statusDescription: "Pilot curriculum. Director approval is required before advertising approved drinking-water CEUs.",
    publicDisclosure: "No approved CEUs or regulatory recognition are awarded. Duration is being validated; no contact-hour award is made by this pilot. Director approval is required before approved drinking-water CEUs can be offered. Use current facility procedures and applicable requirements for operational decisions.",
  });
  return JSON.stringify(catalogue, null, 2) + "\n";
}

describe("verified CEU managed media migration", () => {
  it("maps exactly 34 original JPEGs to distinct durable storage paths with byte fingerprints", () => {
    expect(assets).toHaveLength(43);
    expect(new Set(assets.map(([, asset]) => asset.url)).size).toBe(43);
    expect(assets.reduce((sum, [, asset]) => sum + asset.bytes, 0)).toBe(7_651_395);
    for (const [oldPath, asset] of assets) {
      expect(oldPath).toMatch(/^\/ceu-covers\/ceu-[a-z-]+\.jpg$/);
      expect(asset.url).toMatch(/^\/manus-storage\/ceu-[a-z-]+_[a-f0-9]{8}\.jpg$/);
      expect(asset.url.replace(/^\/manus-storage\//, "/ceu-covers/").replace(/_[a-f0-9]{8}\.jpg$/, ".jpg")).toBe(oldPath);
      expect(asset.sha256).toMatch(/^[a-f0-9]{64}$/);
      expect(asset.bytes).toBeGreaterThan(0);
      expect(existsSync(new URL(`client/public${oldPath}`, root))).toBe(false);
    }
  });

  it("preserves every pre-migration byte except the exact approved image URL substitutions", () => {
    expect(runtimeFiles).toHaveLength(30);
    expect(runtimeFiles.filter(path => path.startsWith("server/ceu/courses/"))).toHaveLength(28);
    const used = new Set<string>();
    for (const [path, expectedHash] of Object.entries(baseline)) {
      let source = read(path);
      expect(source, path).not.toContain("/ceu-covers/");
      for (const [oldPath, asset] of assets) {
        if (source.includes(asset.url)) used.add(oldPath);
        source = source.replaceAll(asset.url, oldPath);
      }
      if (path === "shared/ceuCatalogueData.json") source = normalizeWastewaterClassification(source);
      source = historicalCeuPresentationSource(path, source);
      // Pins all questions, answers, assessment hashes, versions, slide order,
      // caseSolutions, wording, alt text, JSX logic and formatting unchanged.
      expect(digest(source), path).toBe(expectedHash);
    }
    expect([...used].sort()).toEqual(assets.map(([path]) => path).sort());
  });

  it("registers the identical managed images in the offline browser fixture", () => {
    // These released originals never existed in the historical Git object.
    // PR #297 retains their exact managed bytes as committed offline fixtures.
    const releasedCovers = new Set([
      "chloramines", "effluent-filtration", "fluoride", "lift-stations",
      "lime-softening", "reverse-osmosis", "sludge-dewatering",
      "sludge-digestion", "sludge-thickening",
    ].map(stem => `/ceu-covers/ceu-${stem}-cover.jpg`));
    expect(previewSources).toHaveLength(48);
    expect(previewSources.filter(source => source.sha === "7f6045098c044aea234b3788dd2df8c73f591172")).toHaveLength(34);
    expect(previewSources.filter(source => source.sha === "HEAD")).toHaveLength(14);
    expect(assets.filter(([oldPath]) => releasedCovers.has(oldPath))).toHaveLength(9);
    for (const [oldPath, asset] of assets) {
      const released = releasedCovers.has(oldPath);
      const source = released
        ? `prototypes/ui-ux-preview/fixtures/released-course-covers/${oldPath.split("/").at(-1)}`
        : `client/public${oldPath}`;
      expect(previewSources.find(source => source.storagePath === asset.url)).toEqual({
        sha: released ? "HEAD" : "7f6045098c044aea234b3788dd2df8c73f591172",
        source,
        storagePath: asset.url,
        sha256: asset.sha256,
      });
      if (released) {
        const bytes = readFileSync(new URL(source, root));
        expect(bytes.length).toBe(asset.bytes);
        expect(createHash("sha256").update(bytes).digest("hex")).toBe(asset.sha256);
        expect(bytes.subarray(0, 3).toString("hex")).toBe("ffd8ff");
      }
    }
  });

  it("leaves no stale public image paths in runtime source or bundled public media", () => {
    const walk = (path: string): string[] => readdirSync(path, { withFileTypes: true }).flatMap(entry => {
      const child = `${path}/${entry.name}`;
      return entry.isDirectory() ? walk(child) : [child];
    });
    for (const directory of ["client/src", "server/ceu/courses", "shared"]) {
      for (const path of walk(fileURLToPath(new URL(directory, root)))) {
        if (!/\.(?:tsx?|json|css|html)$/.test(path) || /\.test\.ts$/.test(path) || path.endsWith("/ceuManagedMedia.json")) continue;
        expect(readFileSync(path, "utf8"), path).not.toContain("/ceu-covers/");
      }
    }
    const publicFiles = walk(fileURLToPath(new URL("client/public", root)));
    expect(publicFiles.some(path => /\/ceu-covers\/.*\.jpe?g$/i.test(path))).toBe(false);
  });
});

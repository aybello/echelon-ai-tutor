import safety from "../../scripts/test-safety.cjs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { decodeTrustedLogos, prepareMedia } from "./prepare-media.mjs";

safety.assertPreloaded();
const fixtureUrl = new URL("./fixtures/trusted-logos.json", import.meta.url);
const fixtures = JSON.parse(await readFile(fixtureUrl, "utf8"));
const organizations = JSON.parse(await readFile(new URL("../../client/src/lib/trustedOrganizations.json", import.meta.url), "utf8"));
const managed = organizations.filter(item => item.runtimeUrl.startsWith("/manus-storage/"));
const sources = JSON.parse(await readFile(new URL("./media-sources.json", import.meta.url), "utf8"));
const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");

// Keep the original 34 pinned CEU assets, including lesson illustrations, explicit.
const historicalPinnedFiles = [
  "ceu-activated-sludge-troubleshooting-cover_5618888a.jpg",
  "ceu-basic-hydraulics-cover_c5a35cbb.jpg",
  "ceu-basic-instrumentation-cover_9e868b43.jpg",
  "ceu-basic-instrumentation-flume_e5919382.jpg",
  "ceu-basic-instrumentation-panel_f70ff399.jpg",
  "ceu-basic-math-cover_bfce9684.jpg",
  "ceu-basic-safety-chemicals_804dd1bb.jpg",
  "ceu-basic-safety-confined-space_40e8fa9b.jpg",
  "ceu-basic-safety-cover_008a7f91.jpg",
  "ceu-basic-safety-finding-hazards_09f8320c.jpg",
  "ceu-basic-safety-fire-extinguisher_536eb0dc.jpg",
  "ceu-basic-safety-hazard-labels_81e969b7.jpg",
  "ceu-basic-safety-ppe_1a08f231.jpg",
  "ceu-basic-safety-spill-kit_98651068.jpg",
  "ceu-basic-safety-traffic-control_f8f1535f.jpg",
  "ceu-basic-safety-trench_1fe7b481.jpg",
  "ceu-chlorination-principles-chlorine-room_130e323f.jpg",
  "ceu-chlorination-principles-cover_8c50586b.jpg",
  "ceu-chlorination-principles-hypochlorite_5703f4d6.jpg",
  "ceu-coagulation-filtration-cover_0e504937.jpg",
  "ceu-collection-wet-weather-cover_1e493bea.jpg",
  "ceu-disinfection-ct-cover_5d726806.jpg",
  "ceu-distribution-water-quality-cover_1a8acfce.jpg",
  "ceu-drinking-water-compliance-cover_da3d3d38.jpg",
  "ceu-instrumentation-scada-cover_9fc6ed5d.jpg",
  "ceu-sampling-data-quality-cover_921d2611.jpg",
  "ceu-supervisor-essentials-cover_c5ab4951.jpg",
  "ceu-supervisor-essentials-shift-briefing_481b7597.jpg",
  "ceu-supervisor-essentials-team-change_cf95d5e4.jpg",
  "ceu-wastewater-treatment-process-control-cover_254148b5.jpg",
  "ceu-water-distribution-overview-cover_033f54eb.jpg",
  "ceu-water-distribution-overview-tank_b50bf863.jpg",
  "ceu-water-distribution-overview-valve_11807e04.jpg",
  "ceu-water-treatment-process-control-cover_b42f020f.jpg",
];
// c93d8b311 added these nine covers without removing or changing prior assets.
const releasedCourseFiles = [
  "ceu-chloramines-cover_04e38866.jpg",
  "ceu-effluent-filtration-cover_8e2ad7ac.jpg",
  "ceu-fluoride-cover_e8719c88.jpg",
  "ceu-lift-stations-cover_9448a07d.jpg",
  "ceu-lime-softening-cover_9d02a735.jpg",
  "ceu-reverse-osmosis-cover_eefba436.jpg",
  "ceu-sludge-dewatering-cover_a96cc290.jpg",
  "ceu-sludge-digestion-cover_e063766d.jpg",
  "ceu-sludge-thickening-cover_49d477d1.jpg",
];
const trainingPosterFiles = [
  "rc-harris-water-treatment_2f2a40a8.jpg",
  "peel-water-treatment_a87c2fde.jpg",
  "dewatering-centrifuge_50de944d.jpg",
  "peel-drinking-water_d33b4eb2.jpg",
  "peel-wastewater_0b07976f.jpg",
];
const byStoragePath = (left, right) => left.storagePath.localeCompare(right.storagePath);
const expectedSources = [
  ...trainingPosterFiles.map(file => ({
    sha: "HEAD",
    source: `prototypes/ui-ux-preview/fixtures/training-posters/${file.replace(/_[a-f0-9]{8}(?=\.jpg$)/, "")}`,
    storagePath: `/manus-storage/public/${file}`,
  })),
  ...historicalPinnedFiles.map(file => ({
    sha: "7f6045098c044aea234b3788dd2df8c73f591172",
    source: `client/public/ceu-covers/${file.replace(/_[a-f0-9]{8}(?=\.jpg$)/, "")}`,
    storagePath: `/manus-storage/${file}`,
  })),
  ...releasedCourseFiles.map(file => ({
    sha: "HEAD",
    source: `prototypes/ui-ux-preview/fixtures/released-course-covers/${file.replace(/_[a-f0-9]{8}(?=\.jpg$)/, "")}`,
    storagePath: `/manus-storage/${file}`,
  })),
  {
    sha: "HEAD",
    source: "docs/handoff/ceu-two-courses-covers/ceu-water-treatment-concepts-cover.png",
    storagePath: "/manus-storage/ceu-water-treatment-concepts-cover_6b46c3b7.png",
  },
  {
    sha: "HEAD",
    source: "docs/handoff/ceu-two-courses-covers/ceu-wastewater-treatment-concepts-cover.png",
    storagePath: "/manus-storage/ceu-wastewater-treatment-concepts-cover_abf712eb.png",
  },
].sort(byStoragePath);

function assertSourceInventory(assets) {
  assert.equal(assets.length, 50);
  assert.equal(assets.filter(asset => asset.sha === "7f6045098c044aea234b3788dd2df8c73f591172").length, 34);
  assert.equal(assets.filter(asset => asset.sha === "HEAD").length, 16);
  assert.deepEqual(assets.map(({ sha, source, storagePath }) => ({ sha, source, storagePath })).sort(byStoragePath), expectedSources);
}

test("all approved managed logo paths have byte-identical, small offline fixtures", async () => {
  assert.deepEqual(managed.map(item => item.slug).sort(), ["city-of-quinte-west", "city-of-winnipeg", "utilities-kingston"]);
  assert.equal(fixtures.length, managed.length);
  assert.ok((await readFile(fixtureUrl)).length < 150_000);
  const logos = decodeTrustedLogos(fixtures, organizations);
  assert.deepEqual(logos.map(asset => asset.storagePath).sort(), managed.map(asset => asset.runtimeUrl).sort());
  for (const [index, logo] of logos.entries()) {
    assert.equal(sha256(logo.bytes), fixtures[index].sha256);
    if (fixtures[index].extension === "png") {
      assert.equal(logo.bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    } else {
      assert.match(logo.bytes.toString("utf8"), /<svg\b/);
    }
  }
});

test("the public Clearford PNG is verified in place and never mirrored", async () => {
  const clearford = organizations.find(item => item.slug === "clearford");
  assert.ok(clearford);
  assert.equal(clearford.runtimeUrl, `/organizations/clearford-${clearford.sha256.slice(0, 8)}.png`);
  const bytes = await readFile(new URL(`../../client/public${clearford.runtimeUrl}`, import.meta.url));
  assert.equal(bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.equal(sha256(bytes), clearford.sha256);
  assert.deepEqual(decodeTrustedLogos([], [clearford]), []);
  assert.throws(() => decodeTrustedLogos([], [clearford, clearford]), /approved client manifest/);
  for (const change of [
    { logoDisplayAllowed: false }, { logoDisplayAllowed: "true" },
    { runtimeUrl: "/organizations/../clearford.png" }, { runtimeUrl: clearford.sourceAsset },
  ]) {
    assert.throws(() => decodeTrustedLogos([], [{ ...clearford, ...change }]), /approved client manifest/);
  }
  const drifted = { ...clearford, sha256: clearford.sha256.slice(0, 8) + "0".repeat(56) };
  assert.throws(() => decodeTrustedLogos([], [drifted]), /Public logo checksum mismatch/);
});

test("missing, duplicate, unregistered or drifted logo fixture paths fail closed", () => {
  assert.throws(() => decodeTrustedLogos(fixtures.slice(1), organizations), /cover every organization/);
  for (const replacement of [
    fixtures[1],
    { ...fixtures[0], storagePath: "/manus-storage/unregistered.png" },
    { ...fixtures[0], extension: "svg" },
    { ...fixtures[0], sha256: "0".repeat(64) },
  ]) {
    assert.throws(() => decodeTrustedLogos([replacement, ...fixtures.slice(1)], organizations), /approved client manifest/);
  }
});

test("non-authorized display flags cannot be used by the offline fixture", () => {
  for (const logoDisplayAllowed of [false, undefined, "true"]) {
    const changed = [{ ...organizations[0], logoDisplayAllowed }, ...organizations.slice(1)];
    assert.throws(() => decodeTrustedLogos(fixtures, changed), /approved client manifest/);
  }
});

test("corrupted bytes and non-canonical base64 are rejected", () => {
  for (const base64 of [Buffer.from("not the official logo").toString("base64"), `${fixtures[0].base64}\n`]) {
    assert.throws(() => decodeTrustedLogos([{ ...fixtures[0], base64 }, ...fixtures.slice(1)], organizations), /checksum mismatch/);
  }
});

test("inventory rejects every missing historical or released asset, even with unchanged counts", () => {
  assertSourceInventory(sources);
  for (const asset of sources) {
    const replacement = sources.find(item => item !== asset && item.sha === asset.sha);
    const changed = sources.map(item => item === asset ? replacement : item);
    assert.throws(() => assertSourceInventory(changed), assert.AssertionError, asset.storagePath);
    assert.throws(() => assertSourceInventory(sources.map(item => item === asset
      ? { ...item, source: "client/public/ceu-covers/unregistered.jpg" } : item)), assert.AssertionError, asset.source);
  }
});

test("every current TRAINING_EXAMPLES poster has one registered, byte-verified fixture", async () => {
  const { TRAINING_EXAMPLES } = await import("../../client/src/lib/trainingExamples.ts");
  assert.ok(TRAINING_EXAMPLES.length > 0);
  for (const { posterSrc } of TRAINING_EXAMPLES) {
    const matches = sources.filter(asset => asset.storagePath === posterSrc);
    assert.equal(matches.length, 1, `Expected one registered poster: ${posterSrc}`);
    const [asset] = matches;
    const bytes = await readFile(new URL(`../../${asset.source}`, import.meta.url));
    assert.equal(sha256(bytes), asset.sha256, posterSrc);
  }
});

test("offline preparation retains all pinned CEU originals and mirrors only managed logos", async () => {
  assertSourceInventory(sources);
  const output = await mkdtemp(path.join(tmpdir(), "echelon-preview-media-test-"));
  try {
    const manifest = await prepareMedia(output);
    assert.equal(manifest.length, sources.length + managed.length);
    assert.equal(new Set(manifest.map(asset => asset.storagePath)).size, sources.length + managed.length);
    assert.deepEqual(JSON.parse(await readFile(path.join(output, "assets.json"), "utf8")), manifest);
    for (const asset of [...sources, ...fixtures]) {
      const registered = manifest.find(item => item.storagePath === asset.storagePath);
      assert.ok(registered, "Every managed media path must be registered");
      assert.equal(path.dirname(registered.original), output);
      assert.equal(sha256(await readFile(registered.original)), asset.sha256);
    }
  } finally {
    await rm(output, { recursive: true, force: true });
  }
});

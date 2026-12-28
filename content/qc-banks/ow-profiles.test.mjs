// Private draft checks. No runtime registration, database, import or activation.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { isDeepStrictEqual } from "node:util";
import { createHash } from "node:crypto";
import {
  buildBank, loadConfig, normalise, validateBank,
} from "../../scripts/lib/qcBank.mjs";

const read = (id, file) =>
  JSON.parse(readFileSync(new URL("./" + id + "/" + file, import.meta.url), "utf8"));
const banks = ["ow1", "ow2"].map((id) => ({
  id, config: loadConfig(id), manifest: read(id, "manifest.json"),
  items: read(id, "questions/bank-250.json"),
  overviews: read(id, "overviews.json"), spec: read(id, "practice-profiles.json"),
}));

// Independently transcribed public ranges and approximate weights. The selected
// practice lengths and scoring of every practice item are editorial choices.
const expected = {
  ow1: { weights: [23, 20, 57], profiles: [
    ["acces", 45, 50, 50, 30], ["rehaussement", 30, 40, 35, 21],
  ] },
  ow2: { weights: [12.5, 12.5, 40, 35], profiles: [
    ["initial", 35, 45, 40, 24], ["rehaussement", 30, 40, 32, 20],
  ] },
};
const unique = (items) => new Set(items).size;
test("independent French content across both proposed certificates", () => {
  const all = banks.flatMap((b) => b.items);
  assert.equal(unique(all.map((q) => q.itemId)), 500);
  assert.equal(unique(all.map((q) => normalise(q.question))), 500);
  assert.equal(unique(all.map((q) => normalise(q.question.replace(/\d+(?:[.,]\d+)?/g, "#")))), 500);
});
for (const { id, config, manifest, items, overviews, spec } of banks) {
  const { weights, profiles } = expected[id];
  const pools = spec.domains.map((domain) => items.filter((q) =>
    domain.modules.includes(q.module) || domain.topics?.[q.module]?.includes(q.topic)));
  test(id + " reproducible draft and complete study notes", () => {
    // Do not print the exam material on failure.
    assert.ok(isDeepStrictEqual(buildBank(config), items), "Generated bank differs from the reviewed draft");
    assert.equal(validateBank(config, items).valid, true);
    assert.equal(items.length, 250);
    assert.equal(items.filter((q) => q.isCalc === "yes").length, 50);
    assert.equal(manifest.status, "validated-local-candidate-not-imported");
    assert.equal(manifest.sha256, createHash("sha256").update(JSON.stringify(items, null, 2) + "\n").digest("hex"));
    assert.equal(config.stream, "wastewater-treatment");
    assert.equal(spec.status, "unreviewed-local-only");
    assert.equal(spec.bankKey, config.bankKey);
    assert.equal(spec.language, "fr-CA");
    assert.equal(spec.durationMinutes, 180);
    assert.equal(spec.passPercent, 60);
    assert.equal(spec.profiles.length, 2);
    assert.deepEqual(spec.domains.map((d) => d.approximatePercent), weights);
    assert.equal(pools.flat().length, 250);
    assert.equal(unique(pools.flat()), 250);
    assert.deepEqual(new Set(Object.keys(overviews)), new Set(items.map((q) => q.module)));
    for (const [name, notes] of Object.entries(overviews)) {
      assert.equal(name, notes.title);
      assert.ok(notes.intro.trim() && notes.formulaHint.trim() && notes.keyPoints.length >= 3);
      assert.ok(notes.keyPoints.every((k) => k.heading.trim() && k.body.trim()));
      assert.ok(notes.examTips.length >= 2 && notes.examTips.every((tip) => tip.trim()));
    }
    for (const q of items) {
      assert.equal(q.reviewStatus, "unreviewed");
      assert.equal(q.locale, "fr-CA");
      assert.match(q.sourceUrl, /^https:\/\//);
      assert.ok(!/\b(?:option|choix|réponse) [ABCD]\b/u.test(q.explanation));
    }
  });
  for (const [key, low, high, count, passing] of profiles) {
    test(id + " " + key + " practice model, 100 samples and scoring boundary", () => {
      const profile = spec.profiles.find((p) => p.id === key);
      assert.equal(new URL(profile.source).hostname, "www.quebec.ca");
      assert.deepEqual(profile.publishedQuestionRange, [low, high]);
      assert.equal(profile.practiceCount, count);
      assert.ok(low <= count && count <= high);
      const quotas = weights.map((w) => Math.floor(w * count / 100));
      const remainder = weights.map((w, i) => ({ i, r: (w * count) % 100 }))
        .sort((a, b) => b.r - a.r || a.i - b.i);
      for (let k = quotas.reduce((a, b) => a + b), i = 0; k < count; k++, i++)
        quotas[remainder[i].i]++;
      assert.deepEqual(profile.practiceAllocation, quotas);
      const seen = new Set();
      for (let attempt = 0; attempt < 100; attempt++) {
        const form = pools.flatMap((pool, i) => pool.map((q) => ({
          q, sequence: createHash("sha256").update(key + "/" + attempt + "/" + q.itemId).digest("hex"),
        })).sort((a, b) => a.sequence.localeCompare(b.sequence))
          .slice(0, profile.practiceAllocation[i]).map((v) => v.q));
        assert.equal(unique(form), count);
        form.forEach((q) => seen.add(q.itemId));
        const passes = (right) => {
          const answers = form.map((q, i) => (q.correctIndex + Number(i >= right)) % 4);
          const score = form.filter((q, i) => q.options[answers[i]] === q.correctAnswer).length;
          return score * 100 >= count * spec.passPercent;
        };
        assert.equal(passes(passing - 1), false);
        assert.equal(passes(passing), true);
      }
      assert.equal(seen.size, 250);
    });
  }
}

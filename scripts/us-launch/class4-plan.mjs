// This module has no database or filesystem writes. Never print the internal
// snapshot. Only "report" is safe to retain as aggregate operator evidence.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  collectionReviewDigest,
  projectCollection,
} from "../../server/collectionMockPool.ts";
import { extendedStateFor } from "../../shared/extendedMock.ts";
import { REGIONAL_WASTEWATER_STATES } from "../../shared/usWastewaterRegionalOutline.ts";
import { auditWastewater } from "../audit-us-wastewater.ts";

import {
  mockBlueprintForBank,
  selectBlueprintQuestions,
  WPI_CLASS4_BANK,
  WPI_COLLECTION_BANK,
} from "../../server/mockBlueprint.ts";
import {
  mockSpecification,
  selectMockQuestions,
} from "../../server/mockExamSession.ts";
import { parseLearnerQuestions } from "../../server/routers/quizRouter.ts";
import { usWastewaterMock } from "../../shared/usWastewaterMock.ts";

export const banks = Object.freeze([WPI_CLASS4_BANK, WPI_COLLECTION_BANK]);
export const digest = value =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
const courseKeys = [WPI_CLASS4_BANK, "wpi-class4-water-coll"];

function coverage(pool, outline) {
  return outline.map(area => {
    const candidates = pool.filter(q => q.module === area.module);
    let feasible = true;
    try {
      selectBlueprintQuestions(candidates, [area], area.total, () => 0.5);
    } catch {
      feasible = false;
    }
    return {
      area: area.module,
      target: area.total,
      feasible,
      available: candidates.length,
      recall: candidates.filter(q => q.cognitiveLevel === "recall").length,
      application: candidates.filter(q => q.cognitiveLevel === "application")
        .length,
      calculations: candidates.filter(q => q.isCalc).length,
    };
  });
}

// Missouri restricts the entire candidate pool before the strict selector.
// Exercise both the ordinary form and regional forms with extra questions.
function checkForms(course, bank, pool, outline) {
  const states = [undefined, "AK", "AZ", ...REGIONAL_WASTEWATER_STATES];
  if (bank === WPI_CLASS4_BANK) states.push("MO");
  const forms = states.flatMap(state =>
    extendedStateFor(course, state)
      ? [
          [state, false],
          [state, true],
        ]
      : [[state, false]]
  );
  for (const [state, extended] of forms) {
    // Exercise the January 1 switch even in a pre-transition dry run. Without
    // an effective date, an ordinary Canadian draw could masquerade as MO.
    const effective =
      state === "MO"
        ? new Date(
            Math.max(Date.now(), Date.parse("2027-01-01T00:00:00-06:00"))
          )
        : undefined;
    const spec = mockSpecification(
      course,
      state,
      effective,
      undefined,
      extended
    );
    if (state === "MO" && spec.pretestState !== "MO") return false;
    assert(
      spec.bankKey === bank &&
        spec.scoredCount === 100 &&
        [100, 110].includes(spec.count)
    );
    let candidates = pool;
    if (spec.pretestState === "MO") {
      const profile = usWastewaterMock(course, state, effective);
      if (!profile) return false;
      candidates = pool.filter(q =>
        Object.hasOwn(profile.targets, profile.topicFor(q))
      );
      if (
        Object.entries(profile.targets).some(
          ([name, count]) =>
            candidates.filter(q => profile.topicFor(q) === name).length < count
        )
      )
        return false;
    }
    try {
      const selected = selectBlueprintQuestions(
        candidates,
        outline,
        100,
        () => 0.5
      );
      const ids = new Set(selected.map(q => q.id));
      const extras = selectMockQuestions(
        candidates.filter(q => !ids.has(q.id)),
        {},
        spec.count - 100,
        () => 0.5
      );
      if (new Set([...ids, ...extras.map(q => q.id)]).size !== spec.count)
        return false;
    } catch {
      return false;
    }
  }
  return true;
}

function upgrade(meta, pool, outline) {
  const areas = outline.map(area => area.module);
  // getBankMeta can keep just the curated list. Include every visible
  // practice module without crediting unrelated items to the strict quotas.
  const modules = [...new Set([...areas, ...pool.map(q => q.module)])];
  return {
    ...meta,
    modules: JSON.stringify(modules),
    moduleTargets: JSON.stringify(
      Object.fromEntries(outline.map(area => [area.module, area.total]))
    ),
    blueprintVersion: 2025,
    minCalcPerMock: outline.reduce((n, area) => n + area.calculations, 0),
    recallTargetPct: outline.reduce((n, area) => n + area.recall, 0),
    contentVersion: meta.contentVersion + 1,
  };
}

export function class4Plan(target, metadata, rows, restore) {
  assert(/^[a-f0-9]{64}$/.test(target));
  assert.deepEqual(
    metadata.map(m => m.bankKey),
    banks
  );
  assert(
    rows.every(
      r =>
        banks.includes(r.bankKey) &&
        ["approved", "unreviewed"].includes(r.reviewStatus)
    )
  );
  const before = restore ? restore.snapshot.before : metadata;
  assert.deepEqual(
    before.map(m => m.bankKey),
    banks
  );
  const current = auditWastewater(rows, before);
  const proposed = [];
  const status = banks.map((bank, i) => {
    const meta = before[i];
    assert(Number.isSafeInteger(meta.id) && meta.id > 0);
    assert(
      Number.isSafeInteger(meta.contentVersion) &&
        meta.contentVersion > 0 &&
        meta.contentVersion <= 2147483645
    );
    const course = courseKeys[i];
    const outline = mockBlueprintForBank(bank, 2025);
    const source = rows.filter(q => q.bankKey === bank);
    const pool = parseLearnerQuestions(source);
    const collection =
      bank === WPI_COLLECTION_BANK ? projectCollection(pool) : undefined;
    const strictPool = collection?.projected ?? pool;
    const audit = current.find(b => b.courseKey === course);
    const expected = upgrade(meta, pool, outline);
    proposed.push(expected);
    const oldModules = JSON.parse(meta.modules);
    assert(
      Array.isArray(oldModules) && oldModules.every(m => typeof m === "string")
    );
    return {
      course,
      blueprintVersion: metadata[i].blueprintVersion,
      visible: audit.visible,
      usable: audit.usable,
      published: audit.published,
      unreviewed: audit.unreviewed,
      corrections: audit.corrections,
      strict2025Enabled: !!mockBlueprintForBank(
        bank,
        metadata[i].blueprintVersion
      ),
      strict2025Feasible: audit.strict2025Feasible,
      strictMetadataMatches: [
        "blueprintVersion",
        "moduleTargets",
        "minCalcPerMock",
        "recallTargetPct",
        "modules",
      ].every(field => metadata[i][field] === expected[field]),
      legacyDraw: audit.mockDraw,
      forms: checkForms(course, bank, strictPool, outline),
      ...(collection && {
        storedAreas: coverage(pool, outline),
        review: collection.review,
      }),
      classificationsValid: source.every(
        q =>
          ["yes", "no"].includes(q.isCalc) &&
          Number.isSafeInteger(q.correctIndex) &&
          Number.isSafeInteger(q.questionNum)
      ),
      areas: coverage(strictPool, outline),
    };
  });
  const projected = auditWastewater(rows, proposed);
  for (const s of status) {
    const projectedBank = projected.find(b => b.courseKey === s.course);
    s.projectedBankChecks = projectedBank.passed;
    s.duplicateNumbers = projectedBank.duplicateNumbers;
  }
  const eligible = status.every((s, i) => {
    return (
      before[i].blueprintVersion === 2 &&
      s.legacyDraw &&
      s.forms &&
      s.classificationsValid &&
      // Native banks need no expansion. Once the reviewed expansion is
      // present, every pin has to match even if the quotas could still draw.
      (!s.review ||
        (!s.review.changed &&
          (s.review.matched === s.review.expected ||
            (s.review.matched === 0 &&
              s.storedAreas.every(a => a.feasible))))) &&
      s.strict2025Feasible &&
      s.projectedBankChecks &&
      s.areas.every(a => a.feasible)
    );
  });

  // The reviewed hash is held separately. Recompute from live rows on
  // rollback so the backup can never introduce arbitrary changes.
  const forward = {
    format: "wpi-class4-v1",
    action: "upgrade",
    target,
    questions: digest(rows),
    collectionReviewDigest,
    outlines: digest(banks.map(bank => mockBlueprintForBank(bank, 2025))),
    before,
    after: proposed,
  };
  let snapshot = forward;
  if (restore) {
    assert(eligible && digest(forward) === restore.original);
    assert.deepEqual(restore.snapshot, forward);
    assert.deepEqual(metadata, proposed);
    snapshot = {
      ...forward,
      action: "rollback",
      before: metadata,
      after: before.map(m => ({ ...m, contentVersion: m.contentVersion + 2 })),
    };
  }
  return {
    report: {
      action: snapshot.action,
      banks: status,
      eligible,
      plan: eligible ? digest(snapshot) : null,
    },
    snapshot,
  };
}

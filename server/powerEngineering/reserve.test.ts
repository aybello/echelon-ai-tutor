import { expect, it, vi } from "vitest";
import { createSignedMock } from "../signedMock";
import { practiceMix } from "../../client/src/powerEngineering/papers";
import { syllabus } from "../../client/src/powerEngineering/topics";
import { reserveSelector } from "./reserve";

function sample() {
  const pool = Array.from({ length: 300 }, (_, i) => {
    const [topic] = syllabus["4B"][Math.floor(i / 3) % 12];
    return {
      id: "PE-4B-M-" + (9000 + i),
      area: String(topic),
      topic: String(topic),
    };
  });
  const record = {
    paper: "4B",
    version: practiceMix.version,
    itemsPerForm: 100,
    durationMinutes: 180,
    passPercent: 65,
    forms: [0, 1, 2].map(i => ({
      form: i + 1,
      questionIds: pool.filter((_, k) => k % 3 === i).map(q => q.id),
    })),
  };
  return { pool, record };
}

it("keeps every section even when taking a prefix of the shuffle would omit one", () => {
  const { pool, record } = sample();
  const order = pool.map((_, i) => i).reverse();
  order.sort(
    (i, j) => Number(pool[i].area === "B1") - Number(pool[j].area === "B1")
  );
  expect(order.slice(0, 100).some(i => pool[i].area === "B1")).toBe(false);
  const choose = reserveSelector("4B", pool, record);
  for (const seed of [3, 4, 5]) {
    const shuffled = [seed, ...order.filter(n => n !== seed)];
    expect(shuffled.slice(0, 100).some(i => pool[i].area === "B1")).toBe(false);
    const chosen = choose([...shuffled]);
    expect(chosen).toEqual(shuffled.filter(n => n % 3 === seed % 3));
    expect(new Set(chosen.map(n => pool[n].area)).size).toBe(12);
    expect(chosen).toHaveLength(100);
  }
});

it("follows stable IDs when the underlying reserve is reordered before binding", () => {
  const { pool, record } = sample();
  pool.reverse();
  const choose = reserveSelector("4B", pool, record);
  const indexes = pool.map((_, i) => i);
  expect(choose(indexes).map(i => pool[i].id)).toEqual(
    [...record.forms[2].questionIds].reverse()
  );
  for (const order of [
    indexes.slice(1),
    [0, ...indexes.slice(0, -1)],
    [...indexes.slice(1), 300],
    [0.5, ...indexes.slice(1)],
  ])
    expect(() => choose(order)).toThrow();
});

it("refuses incomplete or mismatched plans and pools", () => {
  const { pool, record } = sample();
  const run = (patch: Partial<Parameters<typeof reserveSelector>[2]>) =>
    reserveSelector("4B", pool, { ...record, ...patch });
  for (const patch of [
    { paper: "4A" },
    { version: "old" },
    { itemsPerForm: 99 },
    { passPercent: 60 },
    { durationMinutes: 210 },
    { forms: record.forms.slice(1) },
  ])
    expect(() => run(patch)).toThrow();
  expect(() => reserveSelector("1B1", pool, record)).toThrow();
  expect(() => reserveSelector("4B", pool.slice(1), record)).toThrow();
  const original = pool[0];
  for (const patch of [
    { id: "PE-4B-P-9000" },
    { id: "PE-4A-M-9000" },
    { id: pool[1].id },
    { area: "wrong" },
    { topic: "" },
  ]) {
    pool[0] = { ...original, ...patch };
    expect(() => run({})).toThrow();
  }
  pool[0] = original;
  for (const q of pool.filter((_, i) => i % 3 === 0 && pool[i].area === "B1"))
    q.area = q.topic = "B2";
  expect(() => run({})).toThrow();
});

it("rejects missing, repeated and unknown form members", () => {
  for (const mutation of [
    "short",
    "extra",
    "unknown",
    "within",
    "between",
    "label",
  ]) {
    const { pool, record } = sample();
    const [a, b] = record.forms;
    if (mutation === "short") a.questionIds.pop();
    if (mutation === "extra") a.questionIds.push("extra");
    if (mutation === "label") a.form = b.form;
    if (mutation === "unknown") a.questionIds[1] = "PE-4B-M-9999";
    if (mutation === "within") a.questionIds[1] = a.questionIds[0];
    if (mutation === "between") a.questionIds[1] = b.questionIds[0];
    expect(() => reserveSelector("4B", pool, record)).toThrow();
  }
});

it("requires every topic even when its parent section is represented", () => {
  const { record } = sample();
  const topics = syllabus["3A-1"];
  const pool = Array.from({ length: 200 }, (_, i) => {
    const topic = topics[Math.floor(i / 2) % topics.length][0];
    return {
      id: "PE-3A-1-M-" + (9000 + i),
      area: topic[0],
      topic: String(topic),
    };
  });
  const forms = [0, 1].map(i => ({
    form: i + 1,
    questionIds: pool.filter((_, k) => k % 2 === i).map(q => q.id),
  }));
  const run = () =>
    reserveSelector("3A-1", pool, { ...record, paper: "3A-1", forms });
  const order = pool.map((_, i) => i);
  expect(run()(order)).toEqual(order.filter(i => i % 2 === 0));
  for (const q of pool.filter((q, i) => i % 2 === 0 && q.topic === "1a"))
    q.topic = "1b";
  expect(run).toThrow(/coverage/);
});

it("resumes and reviews the same complete form through the shared signed engine", async () => {
  const { pool, record } = sample();
  const mock = pool.map((q, i) => ({
    ...q,
    stem: "Fixture " + i,
    options: ["w", "x", "y", "z"],
    key: i % 4,
    explanation: "Fixture",
    steps: [],
  }));
  vi.stubEnv("JWT_SECRET", "local-only-power-mock-fixture");
  try {
    const engine = createSignedMock({
      version: "fixture",
      issuer: "power-form-test",
      type: "offline",
      areas: syllabus["4B"].map(([area]) => area),
      questions: record.itemsPerForm,
      seconds: record.durationMinutes * 60,
      passPercent: record.passPercent,
      poolSize: mock.length,
      data: () => ({ mock }),
      prompt: ({ id, area, topic, stem, options }) => ({
        id,
        area,
        topic,
        stem,
        options,
      }),
      selectFromShuffled: reserveSelector("4B", mock, record),
    });
    const owner = "fixture-owner";
    const start = await engine.startMock(owner);
    const shown = start.items.map(q => q.id).sort();
    expect(
      record.forms.map(form => [...form.questionIds].sort())
    ).toContainEqual(shown);
    for (const q of start.items)
      expect(Object.keys(q).sort()).toEqual([
        "area",
        "id",
        "options",
        "stem",
        "topic",
      ]);
    expect(await engine.resumeMock(owner, start.ticket)).toMatchObject({
      status: "active",
      deadline: start.deadline,
      items: start.items,
    });
    const choices = start.items.map((q, i) =>
      i < 65 ? mock.find(x => x.id === q.id)!.key : null
    );
    const result = await engine.finishMock(owner, start.ticket, choices);
    if (result.status !== "submitted")
      throw new Error("Expected an in-time submission");
    expect(result).toMatchObject({
      correct: 65,
      unanswered: 35,
      total: 100,
      passed: true,
    });
    expect(result.breakdown).toHaveLength(12);
    for (const section of result.breakdown) {
      expect(section.total).toBeGreaterThan(0);
      expect(section.total).toBe(
        start.items.filter(q => q.area === section.area).length
      );
      expect(section.correct).toBe(
        start.items.slice(0, 65).filter(q => q.area === section.area).length
      );
    }
    expect(await engine.finishMock(owner, start.ticket, choices)).toEqual(
      result
    );
    expect(await engine.readReview(owner, result.ticket)).toEqual(result);
  } finally {
    vi.unstubAllEnvs();
  }
});

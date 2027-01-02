import { expect, it } from "vitest";
import { practiceKeys, practiceTopics } from "./practiceTopics";
import type { SignedSession } from "../courseSuite/SignedAssessments";

const items = ["8b", "8a", "8a"].map((topic, i) => ({
  id: "PE-1B4-P-900" + i,
  topic,
  area: "8",
}));

it("separates topics in one section and keeps the shared practice order", () => {
  const menu = practiceTopics("1B4", items);
  expect(menu.options).toEqual([
    { code: "8a", title: "Budgets", count: 2 },
    { code: "8b", title: "Accounting and financial statements", count: 1 },
  ]);
  const { practiceFocus, topic } = menu.select("8a");
  const session: Pick<SignedSession, "practiceFocus" | "quick10"> = {
    practiceFocus,
    quick10: { key: "fixture", topic },
  };
  expect(session.quick10?.topic).toBe("8a");
  expect(items.filter(q => session.practiceFocus?.has(q.id))).toEqual(
    items.slice(1)
  );
  expect(menu.select("8b").practiceFocus).toEqual(new Set([items[0].id]));
});

it("keeps an empty or obsolete selection from widening the available pool", () => {
  const empty = practiceTopics("1B4", []);
  expect(empty.options).toEqual([]);
  expect(empty.select("8a").practiceFocus.size).toBe(0);
  const reduced = practiceTopics("1B4", items.slice(0, 1));
  for (const code of ["8a", "8", "8A", "all", "", "missing"])
    expect(reduced.select(code).practiceFocus).toEqual(new Set());
  expect(reduced.select("8b").practiceFocus.size).toBe(1);
});

it("retains punctuation and displays named topics for different label conventions", () => {
  for (const [paper, area, topic, title] of [
    ["3B-1", "13", "13e(i)-(iii)", "Fuel firing equipment"],
    ["1B3", "7", "7g and 7h", "Vessel and piping repairs"],
    ["4A", "A11", "A11", "Boilers"],
    ["5th", "B", "B", "Act and Codes"],
  ] as const) {
    const id = "PE-" + paper + "-P-9001";
    const menu = practiceTopics(paper, [{ id, area, topic }]);
    expect(menu.options).toEqual([{ code: topic, title, count: 1 }]);
    expect(menu.select(topic).practiceFocus).toEqual(new Set([id]));
  }
});

it("rejects wrong identifiers, crossed practice rows and incorrect sections", () => {
  for (const row of [
    items[0],
    { ...items[1], area: "9" },
    { ...items[1], topic: "8" },
    { ...items[1], topic: undefined },
    ...[
      "PE-1B4-M-9003",
      "PE-1B4-P-0000",
      "PE-1B4-P-91001",
      "PE-1B3-P-9003",
      "PE-1B4-F-9003",
    ].map(id => ({ ...items[1], id })),
  ])
    expect(() => practiceTopics("1B4", [items[0], row])).toThrow();
  expect(() => practiceTopics("1B1", [])).toThrow();
});

it("keeps practice selections independent of earlier sessions and mutations", () => {
  const menu = practiceTopics("1B4", items);
  const selection = menu.select("8b");
  (selection.practiceFocus as Set<string>).add("extra");
  expect(menu.select("8b").practiceFocus.size).toBe(1);
  expect(
    practiceTopics("1B4", items.slice(1)).select("8b").practiceFocus.size
  ).toBe(0);
});

it("keeps subjects with similar labels distinct", () => {
  for (const [paper, first, second] of [
    ["4A", "A1", "A11"],
    ["2B1", "10a-viii-a", "10a-viii-b"],
  ] as const) {
    const rows = [first, second].map((topic, i) => ({
      topic,
      area: paper === "4A" ? topic : "10",
      id: "PE-" + paper + "-P-900" + i,
    }));
    const menu = practiceTopics(paper, rows);
    expect(menu.select(first).practiceFocus).toEqual(new Set([rows[0].id]));
    expect(menu.select(second).practiceFocus).toEqual(new Set([rows[1].id]));
  }
});

it("isolates mounted rounds and saved practice when an access scope changes", () => {
  const scope = {
    ownerKey: "a",
    version: "v",
    paper: "1B4",
    mode: "paid",
  } as const;
  const keys = practiceKeys(scope);
  expect(practiceKeys({ ...scope })).toEqual(keys);
  expect(new Set(Object.values(keys)).size).toBe(3);
  for (const change of [
    { ownerKey: "b" },
    { version: "v2" },
    { paper: "1B3" },
    { mode: "preview" },
    { ownerKey: "a/v", version: "v" },
  ] as const) {
    const next = practiceKeys({ ...scope, ...change });
    for (const value of Object.values(next))
      expect(Object.values(keys)).not.toContain(value);
  }
  expect(practiceKeys({ ...scope, ownerKey: "a/v" })).not.toEqual(
    practiceKeys({ ...scope, version: "v/v" })
  );
  for (const change of [
    { ownerKey: " " },
    { version: "" },
    { paper: "1A1" },
    { mode: "unknown" },
  ]) {
    expect(() =>
      practiceKeys({ ...scope, ...change } as typeof scope)
    ).toThrow();
  }
});

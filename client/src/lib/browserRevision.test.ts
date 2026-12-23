import { expect, it } from "vitest";
import { browserTopics, recordAnswer, browserMark } from "./browserRevision";
const day = 86400000;

it("uses timestamps only for confirmed answers and keeps a repeated success separate", () => {
  const initial = recordAnswer(undefined, false, day);
  const repeated = recordAnswer(initial, true, 5 * day);
  expect(repeated).toEqual(initial);
  const rows = [
    { topic: "Maintenance", id: 1, seen: true, mark: repeated },
    { topic: "Maintenance", id: 2, seen: true },
    { topic: "Safety", id: 3, seen: false },
    { topic: "Maintenance", id: 4, seen: false },
  ];
  expect(browserTopics(rows, 4 * day - 1)[0].fresh).toBeUndefined();
  expect(browserTopics(rows, 4 * day)[0]).toMatchObject({ fresh: 4, first: 1, right: 0 });
  expect(browserTopics(rows.slice(0, 3), 4 * day)[0].fresh).toBeUndefined();
});

it("does not retain data outside the browser signal schema", () => {
  const recorded = recordAnswer(undefined, true, day);
  expect(browserMark.parse({ ...recorded, ticket: "ignore", prompt: "ignore", choice: 1 })).toEqual(recorded);
  expect(browserMark.safeParse({ ...recorded, firstAt: -1 }).success).toBe(false);
});

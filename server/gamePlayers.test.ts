import { describe, expect, it } from "vitest";
import { shapeGamePlayers } from "./gameAnalytics";

describe("game players list", () => {
  it("names matched identified players, keeps anonymous browsers unnamed, returning first", () => {
    const rows = shapeGamePlayers([
      { player: "h-anon", kind: "anonymous", days: 3, answers: 9, rounds: 2, last: "2026-12-12T10:00:00Z", courses: "oit" },
      { player: "h-dana", kind: "identified", days: 2, answers: 30, rounds: 5, last: "2026-12-10T10:00:00Z", courses: "oit,class1-water,oit" },
      { player: "h-new", kind: "identified", days: 1, answers: 4, rounds: 1, last: "2026-12-14T10:00:00Z", courses: "oit" },
      { player: "h-lost", kind: "identified", days: 1, answers: 2, rounds: 1, last: "2026-12-01T10:00:00Z", courses: null },
    ], new Map([
      ["h-dana", { hash: "h-dana", name: "Dana", email: "dana@x.test", selection: { userId: 7 } }],
      ["h-new", { hash: "h-new", name: null, email: "new@x.test", selection: { email: "new@x.test" } }],
    ]));
    expect(rows.map(row => [row.name ?? row.email, row.returning])).toEqual([
      [null, true], ["Dana", true], ["new@x.test", false], [null, false],
    ]);
    expect(rows[1]).toMatchObject({ courses: ["class1-water", "oit"], questionsAnswered: 30, selection: { userId: 7 } });
    expect(rows[0]).toMatchObject({ kind: "anonymous", selection: null });
    expect(rows[3]).toMatchObject({ kind: "identified", selection: null, courses: [] });
    expect(rows.every(row => !row.key.startsWith("h-"))).toBe(true);
  });
});

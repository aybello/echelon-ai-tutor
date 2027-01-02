import { expect, it } from "vitest";
import { practiceBookmarks } from "./bookmarks";
import { practiceScope, type PracticeGrant } from "./practiceScope";

const paper = "4A";
const version = "fixture-version";
const owner = "fixture-owner";
const bankKey = "fixture-bank";
const preview: PracticeGrant = {
  site: "CA",
  paper,
  owner,
  version,
  mode: "preview",
};
const paid: PracticeGrant = { ...preview, mode: "paid" };

function fixture() {
  const ids = Array.from({ length: 19 }, (_, i) => "PE-4A-P-" + (9000 + i));
  const all = ids.map(id => ({ id, topic: "A1" })).reverse();
  const access = practiceScope(paper, version, all, ids.slice(0, 15));
  const entries = ids.map((id, i) => ({ id, questionId: 701 + i * 3 }));
  const retired = { id: "PE-4A-P-" + 9999, questionId: 397 };
  const history = [retired, ...entries.map(row => ({ ...row })).reverse()];
  return {
    access,
    retired,
    ids,
    source: {
      paper: paper as PracticeGrant["paper"],
      version,
      bankKey,
      entries,
      history,
    },
  };
}

it("reads dashboard question numbers in current scope order across a downgrade", () => {
  const { access, ids, source, retired } = fixture();
  const bookmarks = practiceBookmarks(access, source);
  // The dashboard's id identifies a bookmark record, even if it matches a question number.
  const row = (questionId: number | null, examType = bankKey) => ({
    id: 704,
    questionId,
    examType,
  });
  const result = {
    owner,
    rows: [
      row(743),
      row(755),
      row(701),
      row(743),
      row(704, "other-bank"),
      row(retired.questionId),
      row(null),
      row(9001),
    ],
  };
  expect(bookmarks.read(paid, result)).toEqual([ids[18], ids[14], ids[0]]);
  expect(bookmarks.read(preview, result)).toEqual([ids[0], ids[14]]);
  expect(() => bookmarks.read(paid, { ...result, owner: "other" })).toThrow();
});

it("repeats an explicit save or removal after a lost reply and checks each request", () => {
  const { access, ids, source, retired } = fixture();
  const marks = practiceBookmarks(access, {
    ...source,
    history: source.entries,
  });
  for (const bookmarked of [true, true, false, false]) {
    expect(marks.set(paid, ids[18], bookmarked)).toStrictEqual({
      bankKey,
      questionId: 755,
      bookmarked,
    });
    expect(() => marks.set(preview, ids[18], bookmarked)).toThrow();
    expect(() => marks.set(paid, retired.id, bookmarked)).toThrow();
  }
  expect(marks.set(preview, ids[0], true).questionId).toBe(701);
  expect(() => marks.set(paid, ids[0], undefined as never)).toThrow();
  for (const change of [
    { owner: " " },
    { version: "old" },
    { site: "US" },
    { paper: "4B" },
    { mode: "unknown" },
  ]) {
    const bad = { ...paid, ...change } as PracticeGrant;
    expect(() => marks.read(bad, { owner: bad.owner, rows: [] })).toThrow();
    expect(() => marks.set(bad, ids[0], true)).toThrow();
  }
});

it("rejects incomplete, ambiguous or reassigned mappings before a learner reads them", () => {
  function reject(
    change: (source: ReturnType<typeof fixture>["source"]) => void
  ) {
    const { access, source } = fixture();
    change(source);
    expect(() => practiceBookmarks(access, source)).toThrow();
  }
  reject(s => {
    s.paper = "4B";
  });
  reject(s => {
    s.version = "old";
  });
  reject(s => {
    s.bankKey = " ";
  });
  reject(s => s.entries.pop());
  reject(s => s.history.pop());
  reject(s => s.entries.push(s.history[0]));
  reject(s => {
    s.entries[0] = s.history[0];
  });
  reject(s => s.entries.push(s.entries[0]));
  reject(s => s.history.push(s.history[0]));
  reject(s => {
    s.entries[1].id = s.entries[0].id;
  });
  reject(s => {
    s.entries[1].questionId = s.entries[0].questionId;
  });
  reject(s => {
    s.history[0].id = s.entries[0].id;
  });
  reject(s => {
    s.history[0].questionId = s.entries[0].questionId;
  });
  reject(s => {
    s.entries[0].questionId = s.history[0].questionId;
  });
  reject(({ entries: [a, b] }) => {
    [a.questionId, b.questionId] = [b.questionId, a.questionId];
  });
  for (const n of [0, -1, 3.5, NaN, 2 ** 31, 2 ** 53]) {
    reject(s => {
      s.entries[0].questionId = s.history[s.history.length - 1].questionId = n;
    });
    reject(s => {
      s.history[0].questionId = n;
    });
  }
});

it("rejects reactivation of a retired ID even with the same number", () => {
  const { source, access } = fixture();
  const history = source.history.map(row => ({
    ...row,
    retired: row.id === source.entries[0].id,
  }));
  expect(() => practiceBookmarks(access, { ...source, history })).toThrow();
});

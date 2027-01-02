import { expect, it, vi } from "vitest";
import type { SignedSession } from "../courseSuite/SignedAssessments";
import { bookmarkSession } from "./bookmarkSession";
import { practiceKeys, practiceTopics } from "./practiceTopics";

const scope = {
  paper: "4A",
  ownerKey: "fixture",
  version: "v1",
  mode: "paid",
} as const;
const practice = ["A1", "A2", "A1"].map((area, i) => ({
  id: "PE-4A-P-" + (9001 + i),
  area,
  topic: area,
}));
const ids = practice.map(row => row.id);
const [first, second, third] = ids;

function fixture() {
  const save = vi.fn<SignedSession["save"]>(() => true);
  const cursor = {
    id: third,
    save: vi.fn<(id: string) => boolean>(() => true),
  };
  const session: SignedSession = {
    saved: { practiceModule: "all", pid: second, seen: [], mock: null },
    quick10: { key: practiceKeys(scope).quick10, topic: "" },
    save,
    beginStart: () => null,
    retainStart: () => false,
    changeModule: vi.fn(),
    retainReceipt: vi.fn(),
    denied: vi.fn(),
  };
  return { session, save, cursor };
}

it("keeps authorized bookmarks in paper order and drops a stale preview cursor", () => {
  const { session, cursor } = fixture();
  const saved = [third, second, first, second, "PE-4A-M-9001"];
  const round = bookmarkSession(
    { ...scope, mode: "preview" },
    practice.slice(0, 2),
    saved,
    session,
    cursor
  );
  saved.length = 0;
  expect([...round.practiceFocus!]).toEqual([first, second]);
  expect(round.saved.pid).toBe("");
  expect(round.save({ pid: third })).toBe(false);
  expect(cursor.save).not.toHaveBeenCalled();
});

it("honours chapter selection unless an exact focus overrides it, even if empty", () => {
  const { session, cursor } = fixture();
  session.saved.practiceModule = "A2";
  const round = () => bookmarkSession(scope, practice, ids, session, cursor);
  expect(round().practiceFocus).toEqual(new Set([second]));
  const menu = practiceTopics(scope.paper, practice);
  session.practiceFocus = menu.select("A1").practiceFocus;
  expect(round().practiceFocus).toEqual(new Set([first, third]));
  session.practiceFocus = menu.select("obsolete").practiceFocus;
  expect(round().practiceFocus).toEqual(new Set());
  expect(round().save({ pid: first })).toBe(false);
});

it("keeps Quick 10 drafts separate by activity, account, access and topic", () => {
  const { session, cursor } = fixture();
  const round = (change: Partial<Parameters<typeof practiceKeys>[0]> = {}) =>
    bookmarkSession({ ...scope, ...change }, practice, ids, session, cursor);
  const key = round().quick10!.key;
  expect(key.startsWith(practiceKeys(scope).saved + ":quick10:bookmarks")).toBe(
    true
  );
  expect(key).not.toBe(session.quick10!.key);
  expect(round({ ownerKey: "other" }).quick10!.key).not.toBe(key);
  expect(round({ mode: "preview" }).quick10!.key).not.toBe(key);
  session.quick10!.topic = "A1";
  expect(round().quick10!.key).not.toBe(key);
  expect(round().quick10!.topic).toBe("A1");
});

it("moves the bookmark cursor independently and shares confirmed progress", () => {
  const { session, save, cursor } = fixture();
  const round = bookmarkSession(
    scope,
    practice,
    [first, third],
    session,
    cursor
  );
  expect(round.saved.pid).toBe(third);
  expect(round.save({ pid: first })).toBe(true);
  expect(cursor.save).toHaveBeenCalledWith(first);
  expect(save).not.toHaveBeenCalled();
  const progress = { seen: [first], grades: { [first]: false } };
  expect(round.save(progress)).toBe(true);
  expect(save).toHaveBeenCalledWith(progress);
  save.mockReturnValueOnce(false);
  expect(round.save({ pid: third, ...progress })).toBe(false);
  expect(save).toHaveBeenLastCalledWith(progress);
  expect(cursor.save).toHaveBeenCalledTimes(1);
  cursor.save.mockReturnValueOnce(false);
  expect(round.save({ pid: third })).toBe(false);
  expect(session.saved.pid).toBe(second);
});

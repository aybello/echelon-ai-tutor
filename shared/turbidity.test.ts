import { describe, expect, it } from "vitest";
import {
  initial,
  names,
  passes,
  read,
  status,
  trials,
  update,
  type Session,
  type Tube,
} from "./turbidity";
const select = (s: Session, tube: Tube) => update(s, { type: "choose", tube });
describe("turbidity exercise", () => {
  it("requires a successful check even when a student picks a grab first", () => {
    for (const id of names) {
      const s = initial(id);
      for (const tube of ["sample", "duplicate"] as const) {
        const grab = select(s, tube);
        expect(read(grab)).toBe(grab);
      }
      expect(update(s, { type: "answer", index: 0 })).toBe(s);
      const checked = read(s);
      expect(read(checked)).toBe(checked);
      expect(status(checked).complete).toBe(id === "check");
      if (id === "check") {
        expect(status(checked).failed).toBe(true);
        expect(read(select(checked, "sample")).entries).toEqual(
          checked.entries
        );
      }
    }
  });
  it("accepts both inclusive endpoints in instrument units", () => {
    expect([94, 95, 105, 106].map(passes)).toEqual([false, true, true, false]);
  });
  it.each(names)(
    "keeps the record consistent in both sample orders for %s",
    id => {
      for (const order of [
        ["sample", "duplicate"],
        ["duplicate", "sample"],
      ] as const) {
        let s = read(initial(id));
        for (const tube of order) {
          s = read(select(s, tube));
          if (status(s).canPrepare) {
            expect(read(s)).toBe(s);
            expect(s.entries.some(r => r.issue)).toBe(true);
            expect(status(s).a).toBeUndefined();
            const before = s.entries;
            s = read(update(s, { type: "prepare" }));
            expect(s.entries.slice(0, before.length)).toEqual(before);
            expect(status(s).a?.issue).toBeUndefined();
          }
        }
        expect(status(s).complete).toBe(true);
        expect(read(s)).toBe(s);
        const done = update(s, { type: "answer", index: trials[id].correct });
        expect(done.choice).toBe(trials[id].correct);
        expect(update(done, { type: "start", trial: "spike" })).toEqual(
          initial()
        );
      }
    }
  );
  it("offers a pre-filled comparison only for the initial spike", () => {
    const demo = initial("spike", true);
    expect(demo.entries.map(r => r.value)).toEqual([101, 64]);
    expect(status(demo).complete).toBe(false);
    expect(trials.spike.trends[1][5]).toBe(65);
    expect(initial("pair", true).entries).toEqual([]);
  });
});

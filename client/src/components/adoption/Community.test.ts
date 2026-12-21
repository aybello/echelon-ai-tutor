import { describe, expect, it } from "vitest";
import { getCrewChallenge } from "@shared/crewChallenge";
import { validCompletion } from "../../../../server/studyCrew/weekly";
import { draftMessage } from "./ManagerDraft";

describe("the free weekly crew challenge", () => {
  it("keeps the same ten distinct questions and keys across languages and resets on Monday UTC", () => {
    const monday = Date.UTC(2026, 11, 21);
    for (let w = 0; w < 54; w++) {
      const start = monday + w * 7 * 86400000;
      const set = getCrewChallenge(new Date(start));
      const before = getCrewChallenge(new Date(start - 1));
      const fr = getCrewChallenge(new Date(start+6*86400000), true);
      expect(set).toHaveLength(10);
      expect(new Set(set.map(q=>q.prompt)).size).toBe(10);
      expect(new Set(set.map(q=>q.correctIndex)).size).toBe(4);
      expect(before[0].id).not.toEqual(set[0].id);
      for (const [i,q] of set.entries()) {
        expect(fr[i].id).toBe(q.id);
        expect(fr[i].correctIndex).toBe(q.correctIndex);
        expect(fr[i].prompt).not.toBe(q.prompt);
        expect(new Set(q.options).size).toBe(4);
        expect(new Set(fr[i].options).size).toBe(4);
      }
      expect(validCompletion(fr.map(q=>q.id), fr.map(q=>q.correctIndex),start)).toBe(true);
      const calc = set[2];
      const [flow,minutes] = calc.prompt.match(/\d+/g)!.map(Number);
      expect(calc.options[calc.correctIndex]).toBe(flow * minutes + " gal");
      const tank = set[5];
      const [length,width,drop] = tank.prompt.match(/\d+/g)!.map(Number);
      expect(tank.options[tank.correctIndex]).toBe(length * width * drop + " m³");
      const meter = set[8];
      const [volume,hours] = meter.prompt.match(/\d+/g)!.map(Number);
      expect(meter.options[meter.correctIndex]).toBe(volume / hours + " m³/h");
    }
  });
});

describe("operator-controlled employer messages", () => {
  it.each([true,false])("keeps personal information out of the Teams pitch and the receipt request separate, French = %s", fr => {
    const course = "Personal pass fixture";
    const personal = draftMessage("receipt","echelonpass.com",fr,course);
    expect(personal.body).toContain(course);
    expect(personal.body).not.toMatch(/https:|Teams/);
    const us = draftMessage("teams","www.echelonpass.com",fr,course);
    expect(us.body).toContain("https://echelonpass.com/us/teams");
    expect(us.body).not.toContain(course);
    const ca = draftMessage("teams","untrusted.example.test",fr);
    expect(ca.body).toContain("https://echeloninstitute.ca/teams");
    expect(ca.body).not.toContain("untrusted");
  });
});

import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { ELECTRICIAN_309A } from "@shared/electrician309aBlueprint";
import { ELECTRICIAN_COURSE_KEYS, isElectricianCourse } from "@shared/electricianCourses";
import { municipalMock, municipalSelection } from "@shared/municipalMock";
import { TEXAS_ELECTRICIAN, TEXAS_ELECTRICIAN_AREAS, TEXAS_ELECTRICIAN_MODULE_TARGETS } from "@shared/texasElectricianBlueprint";
import { TEXAS_ELECTRICIAN_SECTIONS } from "./course";
import { TEXAS_ELECTRICIAN_NOTES } from "./notes";
import { TexasElectricianStudyNotes } from "./TexasElectricianStudyNotes";
beforeAll(() => vi.stubGlobal("React", React));

const notes = Object.values(TEXAS_ELECTRICIAN_NOTES);
const html = (area: keyof typeof TEXAS_ELECTRICIAN_NOTES) => renderToStaticMarkup(createElement(TexasElectricianStudyNotes, { area, onPractice: () => undefined }));

describe("Texas electrician study notes", () => {
  it("covers every topic on the outline completely", () => {
    expect(Object.keys(TEXAS_ELECTRICIAN_NOTES)).toEqual(TEXAS_ELECTRICIAN_AREAS.map(area => area.code));
    for (const note of notes) {
      expect(note.summary.length).toBeGreaterThan(80);
      expect(note.keyPoints.length).toBeGreaterThanOrEqual(7);
      expect(note.workedExamples.length).toBeGreaterThanOrEqual(2);
      expect(note.commonMistakes.length).toBeGreaterThanOrEqual(4);
      expect(note.findItFast.length).toBeGreaterThanOrEqual(5);
      expect(note.code2026.length).toBeGreaterThanOrEqual(2);
      expect(note.findItFast.every(item => /\d/.test(item.section))).toBe(true);
    }
  });

  it("adds, subtracts, multiplies and divides correctly in every printed step", () => {
    let checked = 0;
    for (const line of notes.flatMap(note => note.workedExamples).flatMap(example => example.steps)) {
      // Plain sums such as "88 x 1.25 = 110 A" or "3,000 + (5,300 x 0.35) = 4,855 VA".
      for (const match of line.matchAll(/(?<![\w.,])(\(?[\d,.]+(?: VA)?(?: [x/+] \(?[\d,.]+\)?)+\)?(?: [x/+] \(?[\d,.]+\)?)*) = ([\d,]+(?:\.\d+)?)/g)) {
        const expression = match[1].replace(/ VA/g, "").replace(/,/g, "").replace(/x/g, "*");
        const shown = match[2].replace(/,/g, "");
        const exact = new Function(`return ${expression};`)() as number;
        expect(Math.abs(exact - Number(shown)), match[0]).toBeLessThanOrEqual(0.5 * 10 ** -(shown.split(".")[1]?.length ?? 0) + 1e-9);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(40);
  });

  it("shows each topic's share of both exam parts and where to look, without claiming approval", () => {
    for (const area of TEXAS_ELECTRICIAN_AREAS) {
      const page = html(area.code);
      expect(page).toContain(`${area.knowledge} knowledge question`);
      expect(page).toContain("Find it fast in your code book");
      expect(page).toContain("2026 code: watch for these");
      expect(page).toContain("do not reproduce the code book");
      expect(page).not.toMatch(/practise|official|approved|\u2014/i);
    }
    expect(html("controls")).toContain("1 knowledge question and 1 calculation question");
  });
});

describe("Texas electrician course wiring", () => {
  it("lists both electrician courses by their real keys", () => {
    expect(ELECTRICIAN_COURSE_KEYS).toEqual([ELECTRICIAN_309A.courseKey, TEXAS_ELECTRICIAN.courseKey]);
    for (const key of ["oit", "us-texas-class-d-water", "", null, undefined]) expect(isElectricianCourse(key)).toBe(false);
  });

  it("names the ten topics as the questions do", () => {
    expect(TEXAS_ELECTRICIAN_SECTIONS.map(section => section.name)).toEqual(Object.keys(TEXAS_ELECTRICIAN_MODULE_TARGETS));
  });

  it("offers two exam parts and no general form, and refuses a mixed-up link", () => {
    const profile = municipalMock(TEXAS_ELECTRICIAN.courseKey)!;
    expect(profile.choiceRequired).toBe(true);
    expect(profile.choices.map(choice => [choice.grade, choice.label])).toEqual([["TX-NEC", "NEC Knowledge"], ["TX-CALC", "Calculations"]]);
    const select = (query: string) => municipalSelection(TEXAS_ELECTRICIAN.courseKey, new URLSearchParams(query));
    expect(select("")).toBeUndefined();
    expect(select("country=US&state=TX&grade=TX-CALC")).toBe("TX-CALC");
    for (const query of ["grade=TX-MIX", "grade=", "grade=TX-NEC&grade=TX-CALC", "state=CA&grade=TX-NEC", "country=CA&grade=TX-NEC", "province=ON&grade=TX-NEC"]) expect(select(query), query).toBe("invalid");
    // No other course can use these grades.
    expect(municipalSelection("us-texas-class-d-water", new URLSearchParams("grade=TX-NEC"))).not.toBe("TX-NEC");
  });
});

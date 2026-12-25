import { expect, it } from "vitest";
import { getStateByCode, US_STREAMS, usCatalogueCourses } from "@shared/usExamRouting";
import { US_STATE_NAMES } from "@shared/usStateNames";
import { getUsFormulaCategories } from "@shared/usFormulaSheets";
import { matchingFormulaSheets, usLibraryCategories } from "./USFormulaPicker";

it("lists each available sheet for all 200 US state and stream pairs with its course of origin", () => {
  expect(US_STATE_NAMES).toHaveLength(50);
  expect(US_STREAMS).toHaveLength(4);
  for (const { code } of US_STATE_NAMES) for (const { key } of US_STREAMS) {
    const expected = usCatalogueCourses(getStateByCode(code), key)
      .filter(course => course.formulaPath)
      .map(course => course.formulaPath + "?country=US&state=" + code + "&course=" + course.courseKey);
    expect(matchingFormulaSheets(code, key).map(sheet => sheet.href), code + " " + key).toEqual(expected);
  }
  expect(matchingFormulaSheets("ON", "water-treatment")).toEqual([]);
  expect(matchingFormulaSheets("NY", "unknown")).toEqual([]);
});

it("indexes each calculation once across the four study streams", () => {
  const names = usLibraryCategories().flatMap(row => row.formulas.map(f => f.name));
  const expected = new Set(US_STREAMS.flatMap(item =>
    getUsFormulaCategories(item.key).flatMap(row => row.formulas.map(f => f.name))));
  expect(names).toHaveLength(expected.size);
  expect(new Set(names)).toEqual(expected);
});

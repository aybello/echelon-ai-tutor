import { describe, expect, it } from "vitest";
import { getAllCourses, resolveCourseKey } from "@shared/courseRegistry";
import { plantFor, unitIds } from "@shared/processLab";
import { GUIDE_STEPS } from "./guideRegistry";
import {
  guideSteps,
  guideUnit,
  labLink,
  practiceLabLink,
  wastewaterUnit,
} from "./processLabLinks";

function params(link: string | undefined) {
  expect(link?.split("?")[0]).toBe("/process-lab");
  return Object.fromEntries(new URLSearchParams(link?.split("?")[1]));
}

describe("3D lab handoffs", () => {
  it("round-trips every unit with an equivalent guide step", () => {
    expect(unitIds.filter(id => !guideSteps[id])).toEqual(["outfall"]);
    for (const unit of unitIds) {
      expect(params(labLink("", { unit }))).toEqual({
        unit,
        plant: plantFor(unit),
      });
      const pair = guideSteps[unit];
      if (!pair) continue;
      expect(GUIDE_STEPS[pair[0]][pair[1]]).toBeDefined();
      const dedicated = {
        pump: "lift",
        collection: "gravity",
        distribution: "mains",
      } as Record<string, string>;
      expect(guideUnit(...pair)).toBe(dedicated[unit] ?? unit);
    }
    expect(guideUnit("water-distribution", "storage")).toBe("reservoir");
    expect(guideUnit("wastewater-collection", "forcemain")).toBe("force");
    expect(guideUnit("chemical-feed", "chlorine")).toBe("contact");
  });

  it("sends only public US context, the canonical course and the requested view", () => {
    const source =
      "?country=US&state=NY&stream=water-distribution&unit=tower&step=3&session=secret&grade=3A&return=https://invalid.example";
    expect(
      params(labLink(source, { course: "wpi-class1-water", unit: "filters" }))
    ).toEqual({
      country: "US",
      state: "NY",
      stream: "water-treatment",
      course: "wpi-class1-water",
      plant: "water",
      unit: "filters",
    });
    expect(
      params(labLink("state=NH&stream=water-distribution", { us: true }))
    ).toEqual({
      country: "US",
      state: "NH",
      stream: "water-distribution",
      plant: "supply",
    });
    expect(
      params(
        labLink("state=TX&stream=wastewater-collection", {
          course: "us-ww-collection",
          unit: "pump",
        })
      )
    ).toEqual({
      country: "US",
      state: "TX",
      stream: "wastewater-collection",
      course: "us-ww-collection",
      unit: "pump",
      plant: "field",
    });
    expect(
      params(
        labLink("scenarioId=testing&choice=3", {
          unit: "rapid",
          fromCommand: true,
        })
      )
    ).toEqual({
      unit: "rapid",
      plant: "water",
      fromCommand: "1",
    });
  });

  it("ignores ambiguous hints, unauthorized URL fields and foreign context on Ontario courses", () => {
    const source =
      "?country=US&state=CA&state=TX&stream=water-treatment&stream=water-distribution&course=oit&fromCommand=1";
    expect(params(labLink(source, { course: "class1-wastewater" }))).toEqual({
      course: "class1-ww",
      plant: "wastewater",
    });
    expect(params(labLink(source, { course: "unknown" }))).toEqual({
      country: "US",
    });
    expect(labLink("country=CA&country=US&state=CA&course=class1-ww")).toBe(
      "/process-lab"
    );
    expect(
      labLink("return=%2F%2Fexample.org", { course: "electrician-309a" })
    ).toBe("/process-lab");
  });

  it("matches signed wastewater note illustrations, including the collection field models", () => {
    const chapters = ["1", "2", "3", "4", "5", "6", "7"];
    expect(chapters.map(area => wastewaterUnit("treatment", area))).toEqual([
      undefined,
      "screens",
      "aeration",
      "secondary",
      "aeration",
      "digester",
      "primary",
    ]);
    expect(chapters.map(area => wastewaterUnit("collection", area))).toEqual([
      "sources",
      "lateral",
      "gravity",
      "overflow",
      "lift",
      "force",
      "manhole",
    ]);
  });

  it("provides a relevant route for all active water banks and skips trades and unrelated practice", () => {
    for (const course of getAllCourses().filter(c => c.isActive)) {
      const url = practiceLabLink("", course, course.quizPath);
      if (course.track === "construction-electrician")
        expect(url).toBeUndefined();
      else
        expect(params(url)).toMatchObject({
          course: course.courseKey,
          plant: expect.stringMatching(
            /^(water|wastewater|field|sewer|supply)$/
          ),
        });
    }
    for (const path of ["/crew-challenge", "/process-lab", "/unrelated"]) {
      expect(
        practiceLabLink("stream=water-treatment", undefined, path)
      ).toBeUndefined();
    }
    expect(
      practiceLabLink(
        "stream=water-treatment&stream=water-distribution",
        undefined,
        "/us/courses"
      )
    ).toBeUndefined();
    expect(
      params(
        practiceLabLink(
          "state=NY&stream=wastewater-collection",
          undefined,
          "/us/courses",
          "Lift stations"
        )
      )
    ).toEqual({
      country: "US",
      state: "NY",
      stream: "wastewater-collection",
      unit: "lift",
      plant: "sewer",
    });
    expect(
      params(
        practiceLabLink(
          "",
          resolveCourseKey("oit-ww"),
          "/oit-ww",
          "Activated sludge"
        )
      )
    ).toEqual({
      course: "oit-ww",
      unit: "aeration",
      plant: "wastewater",
    });
    expect(
      params(
        practiceLabLink(
          "",
          resolveCourseKey("class1-water"),
          "/class1-water",
          "Filtration and backwash"
        )
      )
    ).toEqual({
      course: "class1-water",
      unit: "filters",
      plant: "water",
    });
  });
});

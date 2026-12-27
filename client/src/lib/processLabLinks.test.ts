import { describe, expect, it } from "vitest";
import { US_STATE_CONFIGS, US_STREAMS, usCatalogueCourses, usCourseHref } from "@shared/usExamRouting";
import { getAllCourses, resolveCourseKey } from "@shared/courseRegistry";
import { plantFor, unitIds } from "@shared/processLab";
import { getPracticeGuidePath } from "./practiceResources";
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

describe("combined water supply feedback", () => {
  it.each(["IL", "KS", "MN"])("keeps the %s guide and lab on the selected stream and topic", code => {
    const key = code.toLowerCase() + "-water-supply";
    const course = resolveCourseKey(key)!;
    const state = `country=US&state=${code}`;
    const distribution = state + "&stream=water-distribution";
    for (const [context, stream, path, label, plant, unit] of [
      [distribution, "water-distribution", "/distribution-guide", "Backflow", "supply", "backflow"],
      [distribution, "water-distribution", "/distribution-guide", "Pressure zones", "supply", "zones"],
      [state, "water-treatment", "/process", "Filtration", "water", "filters"],
      [distribution, "water-distribution", "/distribution-guide", "Filtration", "water", "filters"],
      [state, "water-treatment", "/process", "Backflow", "supply", "backflow"],
    ]) {
      const search = context + "&token=private&grade=invalid&next=%2Faccount";
      const guide = new URL(getPracticeGuidePath(course.quizPath, search)!, "https://example.test");
      const selection = { country: "US", state: code, stream, course: key };
      expect(guide.pathname).toBe(path);
      expect(Object.fromEntries(guide.searchParams)).toEqual(stream === "water-distribution" ? { ...selection, resume: "1" } : selection);
      expect(params(practiceLabLink(search, course, course.quizPath, label))).toEqual({ ...selection, plant, unit });
    }
  });

  it("ignores conflicting filters and unrelated banks", () => {
    const course = resolveCourseKey("ks-water-supply")!;
    const query = "country=US&state=KS&stream=water-distribution";
    for (const search of [query + "&province=ON", query + "&state=IL", query + "&country=CA",
      query + "&stream=water-treatment", "country=US&state=IL&stream=water-distribution"]) {
      expect(getPracticeGuidePath(course.quizPath, search)).toBe("/process");
      expect(params(practiceLabLink(search, course, course.quizPath, "Backflow")).stream).toBe("water-treatment");
    }
    expect(getPracticeGuidePath("/class1-water", query)).toBe("/process");
  });
});

describe("US practice to reading guide", () => {
  it.each([
    ["AK", "wpi-class1-wastewater", "/wastewater"],
    ["AK", "wpi-class4-water-coll", "/collection-guide"],
    ["AK", "wpi-class2-water", "/process"],
    ["TX", "tx-water-b-distribution", "/distribution-guide"],
    ["TX", "tx-wastewater-treatment-c", "/wastewater"],
  ])("carries only the selected %s %s context", (state, key, route) => {
    const course = resolveCourseKey(key)!;
    const href = getPracticeGuidePath(course.quizPath, `country=US&state=${state}&token=ignore&module=old`)!;
    const guide = new URL(href, "https://example.test");
    expect(guide.pathname).toBe(route);
    expect(Object.fromEntries(guide.searchParams)).toEqual({
      course: key, country: "US", state, stream: course.track,
      ...(route.endsWith("-guide") ? { resume: "1" } : {}),
    });
  });

  it("does not guess an ordinary course from conflicting or missing context", () => {
    const path = "/wpi-class1-wastewater";
    const query = "country=US&state=AK";
    for (const search of ["", "country=CA&state=AK", "country=US", "country=US&state=TX",
      query + "&province=BC", query + "&state=AK", query + "&country=US",
      query + "&stream=water-treatment", query + "&course=wpi-class2-wastewater",
      query + "&usProduct=wpi-class2-wastewater", query + "&grade=2A",
      query + "&stream=wastewater-treatment&stream=wastewater-treatment"]) {
      expect(getPracticeGuidePath(path, search)).toBe("/wastewater");
    }
    expect(getPracticeGuidePath("/us/practice/tx-wastewater-treatment-c", query)).toBe("/wastewater");
    expect(getPracticeGuidePath("/class1-ww", query)).toBe("/wastewater");
  });
});

it("round-trips every listed US practice stream through its reading guide", () => {
  const covered = new Set<string>();
  for (const state of Object.values(US_STATE_CONFIGS)) {
    for (const { key: stream } of US_STREAMS) {
      for (const course of usCatalogueCourses(state, stream)) {
        const route = usCourseHref(course, "practice", state.code, stream);
        const label = [state.code, stream, course.courseKey].join(" / ");
        expect(route, label).toBeTruthy();
        const practice = new URL(route!, "https://example.test");
        const guide = getPracticeGuidePath(practice.pathname, practice.search);
        expect(guide, label).toBeTruthy();
        const query = new URL(guide!, practice).searchParams;
        expect(query.get("state"), label).toBe(state.code);
        expect(query.get("course"), label).toBe(course.courseKey);
        expect(query.get("stream"), label).toBe(stream);
        covered.add(state.code);
      }
    }
  }
  expect(covered.size).toBe(50);
});

describe("Canadian practice to reading guide", () => {
  it("retains the exact Canadian course in each supported grade without forwarding personal data", () => {
    const courses = getAllCourses().filter(course => course.isActive
      && (course.examFamily === "ontario" || course.examFamily === "western")
      && course.track !== "construction-electrician" && course.track !== "water-quality");
    const graded = courses.filter(course => course.classLevel > 0 || course.track === "oit");
    expect(graded).toHaveLength(34);
    // Limited System Surface Water has no grade in this picker. Do not substitute OIT.
    expect(getPracticeGuidePath("/limited-surface-water", "", "echeloninstitute.ca")).toBe("/process");
    for (const course of graded) {
      const province = course.examFamily === "western" ? "AB" : "ON";
      const source = "province=" + province + "&token=ignore&email=ignore&next=/admin&module=old";
      const href = getPracticeGuidePath(course.quizPath, source, "www.echeloninstitute.ca")!;
      const stream = course.track === "oit"
        ? course.courseKey === "oit-ww" ? "wastewater-treatment" : "water-treatment" : course.track;
      expect(Object.fromEntries(new URL(href, "https://echeloninstitute.ca").searchParams), course.courseKey).toEqual({
        course: course.courseKey, province, stream,
        ...(stream === "water-distribution" || stream === "wastewater-collection" ? { resume: "1" } : {}),
      });
    }
  });

  it("rejects unrelated, ambiguous or unsupported provincial selections and keeps explicit US study", () => {
    const path = "/wpi-class4-water-coll";
    for (const search of ["country=US", "country=CA&country=US", "country=CA&state=AK",
      "province=BC&province=AB", "province=NS", "province=ON", "province=unknown",
      "course=class3-ww", "course=wpi-class4-water-coll&course=oit", "stream=water-distribution"]) {
      expect(getPracticeGuidePath(path, search, "echeloninstitute.ca")).toBe("/collection-guide");
    }
    expect(getPracticeGuidePath(path, "", "echelonpass.com")).toBe("/collection-guide");
    expect(getPracticeGuidePath(path, "country=US&state=AK", "echeloninstitute.ca")).toContain("country=US&state=AK");
  });
});

it("does not reconstruct a combined quiz return from contradictory hints or another market", () => {
  const key = "us-texas-class-d-water";
  const path = "/" + key;
  for (const query of ["country=CA", "country=US&country=US", "state=IL", "state=TX", "province=ON",
    "stream=water-distribution", "course=il-water-supply", "grade=A", "usProduct=oit"]) {
    expect(getPracticeGuidePath(path, query, "echelonpass.com")).toBe("/process");
  }
  expect(getPracticeGuidePath(path, "", "echeloninstitute.ca")).toBe("/process");
  expect(getPracticeGuidePath(path + "-mock", "", "echelonpass.com")).toBe("/process");
  expect(getPracticeGuidePath("/class1-water", "", "echelonpass.com")).toBe("/process");
});

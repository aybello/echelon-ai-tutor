import { afterEach, describe, expect, it, vi } from "vitest";
import * as courseRegistry from "@shared/courseRegistry";
import { guideNavigation } from "./guideNavigation";
import { labLink } from "./processLabLinks";

function query(href: string) {
  return Object.fromEntries(new URL(href, "https://guide.fixture.invalid").searchParams);
}

afterEach(() => vi.restoreAllMocks());

describe("guide navigation originating course", () => {
  it("carries a US water learner to the turbidity meter and back to the filter", () => {
    const host = "echelonpass.com";
    const context = { country: "US", state: "GA", stream: "water-treatment", course: "us-class1-water" };
    const source = new URLSearchParams({ ...context, unit: "filters", plant: "water", part: "2", tab: "calc", quiz: "1", token: "ignore" });
    const { turbidityLab } = guideNavigation(source.toString(), host);
    expect(turbidityLab.split("?")[0]).toBe("/lab");
    expect(query(turbidityLab)).toEqual({ tab: "turbidity", ...context });
    const search = new URL(turbidityLab, "https://" + host).search;
    const { originCourse, isUS } = guideNavigation(search, host);
    const back = labLink(search, { unit: "filters", course: originCourse?.courseKey, us: isUS });
    expect(back.split("?")[0]).toBe("/process-lab");
    expect(query(back)).toEqual({ ...context, unit: "filters", plant: "water" });
  });

  it("opens the bench without inventing a default course", () => {
    expect(guideNavigation("", "echeloninstitute.ca").turbidityLab).toBe("/lab?tab=turbidity");
  });

  it.each(["class3-water-dist", "qc-opa"])("keeps %s above conflicting US host and regional hints", course => {
    const navigation = guideNavigation(`course=${course}&country=US&state=NY&stream=water-treatment`, "echelonpass.com");
    expect(navigation.originCourse?.courseKey).toBe(course);
    expect(navigation.isUS).toBe(false);
    expect(navigation.state).toBeUndefined();
    expect(query(navigation.link("/process", true, "distribution"))).toEqual({course, resume:"1", step:"distribution"});
    expect(query(navigation.link("/guides"))).toEqual({course});
  });

  it("normalizes a registered alias to its active canonical course", () => {
    const navigation = guideNavigation("course=class1-wastewater&country=US&state=NY", "www.echelonpass.com");
    expect(navigation.originCourse?.courseKey).toBe("class1-ww");
    expect(navigation.isUS).toBe(false);
    expect(query(navigation.link("/wastewater"))).toEqual({course:"class1-ww"});
  });

  it.each([
    ["", "echelonpass.com", {country:"US"}],
    ["state=NY&stream=water-treatment", "www.echelonpass.com", {state:"NY", stream:"water-treatment", country:"US"}],
    ["country=US&state=NY", "echeloninstitute.ca", {state:"NY", country:"US"}],
  ])("retains US defaults and validated NY discovery context (%s, %s)", (search, hostname, expected) => {
    const navigation = guideNavigation(search, hostname);
    expect(navigation.originCourse).toBeUndefined();
    expect(navigation.isUS).toBe(true);
    expect(navigation.state?.code).toBe("state" in expected ? "NY" : undefined);
    expect(query(navigation.link("/process"))).toEqual(expected);
  });

  it("lets an active dedicated US course override the Canadian host", () => {
    const navigation = guideNavigation("course=us-class1-water&state=NY", "echeloninstitute.ca");
    expect(navigation.originCourse?.courseKey).toBe("us-class1-water");
    expect(navigation.isUS).toBe(true);
    expect(query(navigation.link("/process"))).toEqual({course:"us-class1-water", state:"NY", country:"US"});
  });

  it.each([
    "course=not-a-course",
    "course=",
    "course=electrician-309a",
    "course=qc-opa&course=class3-water-dist",
    "course=qc-opa&course=qc-opa",
  ])("ignores invalid, unrelated and ambiguous origin hints (%s)", search => {
    const navigation = guideNavigation(search + "&state=NY", "echelonpass.com");
    expect(navigation.originCourse).toBeUndefined();
    expect(navigation.isUS).toBe(true);
    expect(query(navigation.link("/guides"))).toEqual({state:"NY", country:"US"});
  });

  it("does not preserve or apply an inactive course", () => {
    const resolve = courseRegistry.resolveCourseKey;
    const active = resolve("class3-water-dist")!;
    vi.spyOn(courseRegistry, "resolveCourseKey").mockImplementation(key => key === active.courseKey
      ? {...active, isActive:false} : resolve(key));
    const navigation = guideNavigation("course=class3-water-dist&state=NY", "echelonpass.com");
    expect(navigation.originCourse).toBeUndefined();
    expect(navigation.isUS).toBe(true);
    expect(query(navigation.link("/process"))).toEqual({state:"NY", country:"US"});
  });

  it.each(["course=qc-opa", "country=US&state=NY&stream=water-treatment"])("reconstructs public links without private capabilities or unrequested view fields (%s)", publicContext => {
    const privateQuery = "session=private-session&token=private-token&receipt=private-receipt&proof=private-proof&email=learner%40example.test&question=private-question&answer=private-answer&return=https%3A%2F%2Finvalid.example&resume=1&step=private-step&unit=tower&fromCommand=1";
    const navigation = guideNavigation(`${publicContext}&${privateQuery}`, "echelonpass.com");
    const expected = publicContext.startsWith("course=") ? {course:"qc-opa"} : {country:"US", state:"NY", stream:"water-treatment"};
    expect(query(navigation.link("/guides"))).toEqual(expected);
    for (const tab of ["settling", "residual", "oxygen", "probes", "turbidity"] as const) {
      expect(query(navigation.lab(tab))).toEqual({...expected, tab});
    }
    expect(query(navigation.turbidityLab)).toEqual({...expected, tab:"turbidity"});
    expect(query(navigation.link("/process", true, "disinfection"))).toEqual({...expected, resume:"1", step:"disinfection"});
  });
});

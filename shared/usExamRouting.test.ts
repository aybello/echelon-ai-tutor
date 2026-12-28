import { describe, expect, it, vi } from "vitest";
import { getAllCourses, getCourseByKey } from "./courseRegistry";
import { classifyAppRoute } from "./appRoutes";
import { US_STATE_NAMES } from "./usStateNames";
import { combinedUSWaterPracticeScope, getStateBySlug, getUSProgramCoverage, isSharedProgram, resolveUSProgram, matchedUSCourses, sharedUSCourses, usCatalogueCourses, usCourseHref, type USProgramEvidence, type USStateConfig } from "./usExamRouting";

const program = (overrides: Partial<USProgramEvidence> = {}): USProgramEvidence => ({
  stream: "water-treatment", examSystem: "wpi-standardized", authorityName: "Synthetic authority", authorityUrl: "https://authority.example.test", localLevels: "Local Grade II corresponds to WPI I", verifiedSharedLevels: [1], note: "Synthetic routing fixture", sources: [{url:"https://authority.example.test/exams",title:"Official exam route",evidence:"Standardized exam and local mapping explicitly confirmed"}], ...overrides,
});
const state = (programs: USProgramEvidence[]): USStateConfig => ({ code:"AL",name:"Alabama",slug:"alabama",programs,dedicatedCourseNeeds:[],limits:[] });

describe("source-backed US exam routing", () => {
  it("lists exactly 50 states with valid canonical pages and no unknown slug", () => {
    expect(US_STATE_NAMES).toHaveLength(50);
    expect(new Set(US_STATE_NAMES.map(item => item.code)).size).toBe(50);
    for (const item of US_STATE_NAMES) {
      expect(getStateBySlug(item.slug)?.code).toBe(item.code);
      expect(classifyAppRoute(`/us/states/${item.slug}`).kind).toBe("public");
    }
    expect(getStateBySlug("not-a-state")).toBeUndefined();
    expect(classifyAppRoute("/us/states/not-a-state").kind).toBe("not-found");
  });
  it("uses the existing 16 WPI course identities, never a new US product", () => {
    expect(sharedUSCourses()).toHaveLength(16);
    expect(sharedUSCourses().every(item => getAllCourses().includes(item))).toBe(true);
    for (const course of sharedUSCourses()) {
      expect(usCourseHref(course,"practice")).toBe(`${course.quizPath}?country=US`);
      expect(usCourseHref(course,"mock")).toBe(`${course.mockExamPath}?country=US`);
      expect(usCourseHref(course,"flashcards")).toBe(`${course.flashcardPath}?country=US`);
    }
  });
  it("routes by verified WPI class, not the local grade number", () => {
    // Class 1 water treatment now has a dedicated active US course, so a
    // verified Class 1 finding routes there instead of the shared fallback.
    const matches = matchedUSCourses(state([program()]));
    expect(matches.map(item => item.courseKey)).toEqual(["us-class1-water"]);
  });
  it("keeps shared WPI identities for classes with no dedicated US course", () => {
    // Only Class 1 is dedicated. Class 2 and above must still resolve to the
    // existing shared WPI courses, so no state loses coverage.
    const matches = matchedUSCourses(state([program({ verifiedSharedLevels: [1, 2, 3] })]));
    expect(matches.map(item => item.courseKey)).toEqual([
      "us-class1-water",
      "wpi-class2-water",
      "wpi-class3-water",
    ]);
  });
  it("does not extend a water treatment finding to the other three streams", () => {
    const matches = matchedUSCourses(state([program({verifiedSharedLevels:[1,2]})]));
    expect(matches).toHaveLength(2);
    expect(matches.every(item => item.track === "water-treatment")).toBe(true);
    expect(matchedUSCourses(state([program()]), "wastewater-treatment")).toEqual([]);
  });
  it.each(["wpi-customized","state-specific","wpi-unspecified","association-specific","unverified","not-offered"] as const)("does not route %s as a shared standardized exam", examSystem => {
    expect(matchedUSCourses(state([program({examSystem})]))).toEqual([]);
  });
  it("routes only the verified standardized subset of a mixed program", () => {
    expect(matchedUSCourses(state([program({examSystem:"mixed",verifiedSharedLevels:[2]})])).map(item=>item.classLevel)).toEqual([2]);
    expect(matchedUSCourses(state([program({examSystem:"mixed",verifiedSharedLevels:[]})]))).toEqual([]);
  });
  it("classifies each stream from its source-backed route rather than a statewide coverage claim", () => {
    expect(getUSProgramCoverage(program())).toMatchObject({
      kind: "wpi-direct",
      label: "WPI Direct",
      hasSharedCourse: true,
    });
    expect(getUSProgramCoverage(program({ examSystem: "mixed", verifiedSharedLevels: [2] }))).toMatchObject({
      kind: "state-with-wpi-component",
      label: "State program + WPI component",
      hasSharedCourse: true,
    });
    expect(getUSProgramCoverage(program({ examSystem: "wpi-customized" }))).toMatchObject({
      kind: "state-specific",
      label: "State-specific / no shared course",
      hasSharedCourse: false,
    });
  });
  it.each([
    ["indiana", "wastewater-collection", "class-unconfirmed"],
    ["new-york", "wastewater-treatment", "scope-unconfirmed"],
    ["new-york", "wastewater-collection", "scope-unconfirmed"],
    ["michigan", "wastewater-collection", "exam-not-offered"],
  ] as const)("explains the missing course in %s %s without implying a state-specific exam", (slug, stream, kind) => {
    const state = getStateBySlug(slug)!;
    const record = state.programs.find(p => p.stream === stream)!;
    const coverage = getUSProgramCoverage(record);
    expect(coverage).toMatchObject({ kind, hasSharedCourse: false });
    expect(coverage.label).not.toContain("State-specific");
    expect(usCatalogueCourses(state, stream)).toEqual([]);
  });
  it("does not describe an exam as confirmed without a citation", () => {
    expect(getUSProgramCoverage(program({ sources: [] })).kind).toBe("scope-unconfirmed");
  });
  it("keeps actual local grade differences and specialist exclusions intact", () => {
    const montana = getStateBySlug("montana")!;
    expect(matchedUSCourses(montana,"water-treatment").map(item=>item.classLevel)).toEqual([1,2,3]);
    expect(matchedUSCourses(montana,"wastewater-treatment").map(item=>item.classLevel)).toEqual([2]);
    expect(matchedUSCourses(getStateBySlug("california")!)).toEqual([]);
    expect(matchedUSCourses(getStateBySlug("alaska")!)).toHaveLength(16);
  });
  it("routes the October 2026 state-authority verified Class I markets", () => {
    const twoStreamStates = ["hawaii", "idaho", "maine", "massachusetts", "nevada", "oregon", "rhode-island", "south-dakota", "tennessee"];
    for (const slug of twoStreamStates) {
      const current = getStateBySlug(slug)!;
      expect(matchedUSCourses(current, "water-treatment").map(item => item.courseKey)).toContain("us-class1-water");
      expect(matchedUSCourses(current, "water-distribution").map(item => item.courseKey)).toContain("us-class1-water-dist");
    }
    const maryland = getStateBySlug("maryland")!;
    expect(matchedUSCourses(maryland, "water-treatment")).toEqual([]);
    expect(matchedUSCourses(maryland, "water-distribution").map(item => item.courseKey)).toEqual(["us-class1-water-dist"]);
  });
  it("keeps dedicated, customized and incomplete state routes out of shared WPI claims", () => {
    for (const slug of ["california", "utah", "iowa", "new-hampshire", "new-york", "west-virginia"]) {
      expect(matchedUSCourses(getStateBySlug(slug)!)).toEqual([]);
    }
    const florida = getStateBySlug("florida")!;
    expect(matchedUSCourses(florida).map(course => course.courseKey)).toEqual(["fl-water-distribution-l3", "fl-water-distribution-l2", "fl-water-distribution-l1"]);
    expect(matchedUSCourses(florida, "water-treatment")).toEqual([]);
    expect(matchedUSCourses(florida).every(course => course.examFamily === "us-state")).toBe(true);
    expect(florida.programs.every(program => !getUSProgramCoverage(program).hasSharedCourse)).toBe(true);
    const vermont = getStateBySlug("vermont")!;
    const treatment = vermont.programs.find(p => p.stream === "water-treatment")!;
    expect(getUSProgramCoverage(treatment).kind).toBe("scope-unconfirmed");
    expect(treatment.localLevels).toMatch(/2, 3, 4A, 4B and 4C require an exam/);
    expect(treatment.localLevels).toMatch(/1A and 1B require registration only/);
    expect(matchedUSCourses(vermont, "water-treatment")).toEqual([]);
    expect(matchedUSCourses(vermont, "water-distribution")).toEqual([]);
  });
  it("routes the launched Texas state-specific course without changing shared WPI claims", () => {
    const texasCourse = getCourseByKey("us-texas-class-d-water")!;
    const texasProgram = getStateBySlug("texas")!.programs.find(program => program.stream === "water-treatment")!;
    expect(texasCourse.examFamily).toBe("us-state");
    expect(texasCourse.isActive).toBe(true);
    expect(getUSProgramCoverage(texasProgram).kind).toBe("state-specific");
    expect(matchedUSCourses(getStateBySlug("texas")!).map(item => item.courseKey)).toEqual(["us-texas-class-d-water"]);
    expect(matchedUSCourses(getStateBySlug("texas")!, "water-treatment").map(item => item.courseKey)).toEqual(["us-texas-class-d-water"]);
  });
  it("requires official evidence and a confirmed valid level", () => {
    expect(isSharedProgram(program({sources:[]}))).toBe(false);
    expect(isSharedProgram(program({verifiedSharedLevels:[]}))).toBe(false);
    expect(isSharedProgram(program({verifiedSharedLevels:[0,5,1.5]}))).toBe(false);
    expect(matchedUSCourses(state([program({verifiedSharedLevels:[1,5]})])).map(item=>item.classLevel)).toEqual([1]);
  });
  it("does not route an Ontario course through the US shared catalogue", () => {
    const course = getAllCourses().find(item => item.courseKey === "oit")!;
    expect(usCourseHref(course,"practice")).toBeNull();
  });
});

describe("Combined public water supply practice", () => {
  it.each([
    ["illinois", "il-water-supply"],
    ["kansas", "ks-water-supply"],
    ["minnesota", "mn-water-supply"],
  ])("lists one %s bank in both drinking water streams without adding an exam match", (slug, key) => {
    const current = getStateBySlug(slug)!;
    const listed = (region?: USStateConfig, stream?: string) =>
      usCatalogueCourses(region, stream).filter(course => course.courseKey === key);
    for (const stream of [undefined, "water-treatment", "water-distribution"]) {
      expect(listed(current, stream)).toHaveLength(1);
      expect(listed(undefined, stream)).toHaveLength(1);
      expect(matchedUSCourses(current, stream).some(course => course.courseKey === key)).toBe(false);
    }
    for (const stream of ["wastewater-treatment", "wastewater-collection", "unknown"]) {
      expect(listed(current, stream)).toHaveLength(0);
      expect(listed(undefined, stream)).toHaveLength(0);
    }
    for (const region of US_STATE_NAMES.filter(item => item.slug !== slug)) {
      expect(listed(getStateBySlug(region.slug), "water-distribution")).toHaveLength(0);
    }
  });

  it("keeps the Kansas voluntary distribution exam separate from combined water supply practice", () => {
    expect(combinedUSWaterPracticeScope("ks-water-supply")).toContain("KDHE");
    expect(combinedUSWaterPracticeScope("ks-water-supply")).toContain("KWEA");
    expect(combinedUSWaterPracticeScope("us-texas-class-d-water")).toBeUndefined();
    expect(combinedUSWaterPracticeScope("unknown-water-supply")).toBeUndefined();
  });
});

describe("Missouri's announced January 1, 2027 WPI switch", () => {
  const missouri = getStateBySlug("missouri")!;
  const before = new Date("2026-12-31T23:59:59.999-06:00");
  const after = new Date("2027-01-01T00:00:00-06:00");
  const levels = (stream: string, now: Date) => matchedUSCourses(missouri, stream, now).map(course => `${course.track}:${course.classLevel}`).sort();

  it("links no shared WPI course before the switch", () => {
    for (const stream of ["water-treatment", "water-distribution", "wastewater-treatment"]) {
      expect(matchedUSCourses(missouri, stream, before)).toHaveLength(0);
    }
    const raw = missouri.programs.find(item => item.stream === "water-treatment")!;
    expect(getUSProgramCoverage(raw, before).hasSharedCourse).toBe(false);
  });

  it("links only the crosswalked WPI classes from midnight Central time", () => {
    expect(levels("water-treatment", after)).toEqual(["water-treatment:1", "water-treatment:2", "water-treatment:3", "water-treatment:4"]);
    expect(levels("water-distribution", after)).toEqual(["water-distribution:2", "water-distribution:3", "water-distribution:4"]);
    expect(levels("wastewater-treatment", after)).toEqual(["wastewater-treatment:1", "wastewater-treatment:2", "wastewater-treatment:3", "wastewater-treatment:4"]);
    expect(matchedUSCourses(missouri, "wastewater-collection", after)).toHaveLength(0);
    const raw = missouri.programs.find(item => item.stream === "water-treatment")!;
    expect(getUSProgramCoverage(raw, after)).toMatchObject({ kind: "wpi-direct", hasSharedCourse: true });
  });

  it("enables exactly eleven Missouri practice and mock links while keeping the four independent courses", () => {
    const matched = matchedUSCourses(missouri, undefined, after);
    const independent = ["mo-water-treatment", "mo-water-distribution", "mo-wastewater-treatment", "mo-wastewater-collection"].sort();
    expect(matched).toHaveLength(11);
    expect(usCatalogueCourses(missouri, undefined, before).map(c => c.courseKey).sort()).toEqual(independent);
    expect(usCatalogueCourses(missouri, undefined, after).map(c => c.courseKey).sort())
      .toEqual([...independent, ...matched.map(c => c.courseKey)].sort());
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(before);
      for (const course of matched) {
        expect(usCourseHref(course, "practice", "MO")).toBeNull();
        expect(usCourseHref(course, "mock", "MO")).toBeNull();
      }
      vi.setSystemTime(after);
      for (const course of matched) {
        expect(usCourseHref(course, "practice", "MO")).toBe(course.quizPath + "?country=US&state=MO");
        expect(usCourseHref(course, "mock", "MO")).toBe(course.mockExamPath + "?country=US&state=MO");
      }
      for (const key of ["us-class1-water-dist", "wpi-class1-water", "wpi-class1-water-coll"]) {
        expect(usCourseHref(getCourseByKey(key)!, "mock", "MO")).toBeNull();
      }
    } finally {
      vi.useRealTimers();
    }
  });

  it("ignores a scheduled change with an unreadable date", () => {
    const evidence = program({ examSystem: "unverified", verifiedSharedLevels: [], scheduledChange: { effectiveFrom: "not a date", examSystem: "wpi-standardized", verifiedSharedLevels: [1], note: "x" } });
    expect(isSharedProgram(evidence, after)).toBe(false);
  });
});

describe("December exam format review", () => {
  const date = new Date("2026-12-24T12:00:00Z");
  const find = (slug: string, stream: USProgramEvidence["stream"]) =>
    getStateBySlug(slug)!.programs.find(record => record.stream === stream)!;

  it("keeps the scope of every reviewed stream independent of shared course access", () => {
    const reviewed = US_STATE_NAMES.flatMap(({ slug, code }) => getStateBySlug(slug)!.programs
      .filter(record => record.formatReviewedAt === "2026-12-24")
      .map(record => ({ code, record })));
    expect(reviewed).toHaveLength(73);
    expect(new Set(reviewed.map(({ code }) => code)).size).toBe(38);
    for (const { code, record } of reviewed) {
      const label = code + ":" + record.stream;
      expect(isSharedProgram(record, date), label).toBe(false);
      expect(record.verifiedSharedLevels, label).toEqual([]);
      expect(record.sources.length, label).toBeGreaterThan(0);
      expect(new Set(record.sources.map(source => source.url)).size, label).toBe(record.sources.length);
      for (const source of record.sources) {
        expect(new URL(source.url).protocol, label).toMatch(/^https?:$/);
        expect(source.title.trim() && source.evidence.trim(), label).toBeTruthy();
      }
    }
  });

  it("distinguishes the exam writer, provider and verified class", () => {
    expect(getUSProgramCoverage(find("connecticut", "wastewater-treatment"), date).kind).toBe("class-unconfirmed");
    expect(getUSProgramCoverage(find("rhode-island", "wastewater-collection"), date).kind).toBe("association-specific");
    expect(getUSProgramCoverage(find("rhode-island", "wastewater-treatment"), date).kind).toBe("state-specific");
    expect(getUSProgramCoverage(find("mississippi", "wastewater-collection"), date).label).toContain("version unconfirmed");
  });

  it("respects the Missouri treatment change at midnight Central without changing collection", () => {
    const treatment = find("missouri", "wastewater-treatment");
    const collection = find("missouri", "wastewater-collection");
    const before = new Date("2027-01-01T05:59:59Z");
    const after = new Date("2027-01-01T06:00:00Z");
    expect(isSharedProgram(treatment, before)).toBe(false);
    expect(isSharedProgram(treatment, after)).toBe(true);
    expect(isSharedProgram(collection, after)).toBe(false);
  });
});

describe("follow-up on 41 state exam systems", () => {
  const date = new Date("2026-12-24T12:00:00Z");
  it.each([
    ["new-hampshire", "water-treatment", "mixed", "Grade I-A"],
    ["new-hampshire", "water-distribution", "mixed", "Grade I-A"],
    ["kansas", "water-distribution", "wpi-unspecified", "KWEA"],
    ["kansas", "wastewater-collection", "wpi-unspecified", "KWEA"],
    ["iowa", "wastewater-collection", "wpi-unspecified", "IAWEA"],
    ["arkansas", "wastewater-treatment", "mixed", "recommend"],
    ["virginia", "water-distribution", "no-separate-state-class", "without a separate distribution class"],
    ["virginia", "wastewater-collection", "no-separate-state-class", "without a separate collection class"],
    ["maryland", "wastewater-collection", "state-specific", "test change"],
  ] as const)("does not grant an exam match from limited evidence in %s %s", (slug, stream, system, distinction) => {
    const program = getStateBySlug(slug)!.programs.find(p => p.stream === stream)!;
    expect(program.examSystem).toBe(system);
    expect(program.note).toContain(distinction);
    expect(program.verifiedSharedLevels).toEqual([]);
    expect(isSharedProgram(program, date)).toBe(false);
    expect(getUSProgramCoverage(program, date).hasSharedCourse).toBe(false);
  });
});

describe("Tennessee wastewater treatment evidence", () => {
  it("distinguishes verified grade outlines from the existing study pass and specialty exam", () => {
    const tn = getStateBySlug("tennessee")!;
    const stream = "wastewater-treatment";
    const program = tn.programs.find(p => p.stream === stream)!;
    expect(program.examSystem).toBe("mixed");
    expect(program.note).toContain("100 scored questions and up to 10 unscored");
    expect(program.note).toContain("Biological/Natural Systems has a separate outline");
    for (const [i, grade] of ["I", "II", "III", "IV"].entries()) {
      const guide = program.sources.find(s => s.url.endsWith(`/tdec_ftc_wpi-ntk-ww${i + 1}.pdf`));
      expect(guide?.title).toContain(`Grade ${grade} criteria`);
      expect(guide?.evidence).toContain(`Class ${grade} treatment guide`);
    }
    expect(matchedUSCourses(tn, stream)).toEqual([]);
    expect(usCatalogueCourses(tn, stream)).toEqual([]);
  });
});

describe("State licensing scope and exam providers", () => {
  it.each(["delaware", "hawaii", "montana"])("separates state treatment licensing from collection duties in %s", slug => {
    const state = getStateBySlug(slug)!;
    const collection = state.programs.find(p => p.stream === "wastewater-collection")!;
    const treatment = state.programs.find(p => p.stream === "wastewater-treatment")!;
    expect(getUSProgramCoverage(collection)).toMatchObject({ kind: "no-separate-state-class", hasSharedCourse: false });
    expect(getUSProgramCoverage(treatment).kind).not.toBe("no-separate-state-class");
    expect(matchedUSCourses(state, collection.stream)).toEqual([]);
  });

  it.each(["wastewater-treatment", "wastewater-collection"] as const)("keeps Idaho's dated ABC form separate from a standardized course match for %s", stream => {
    const idaho = getStateBySlug("idaho")!;
    const evidence = idaho.programs.find(p => p.stream === stream)!;
    expect(evidence.examSystem).toBe("wpi-unspecified");
    expect(evidence.note).toContain("2023");
    expect(evidence.note).toContain("ABC Testing");
    expect(getUSProgramCoverage(evidence).hasSharedCourse).toBe(false);
    expect(matchedUSCourses(idaho, stream)).toEqual([]);
  });
});

describe("scope of the 28 December 25 exam reviews", () => {
  const date = new Date("2026-12-25T12:00:00Z");
  const treatment = "wastewater-treatment";
  const collection = "wastewater-collection";
  const cases = [
    [treatment, "state-specific", "CA FL MD MO NJ NC ND OK TX WV"],
    [collection, "state-specific", "MD NJ NC ND OK TX WV"],
    ["water-treatment", "state-specific", "WV"],
    ["water-distribution", "state-specific", "WV"],
    [collection, "association-specific", "AR FL MO WA"],
    [treatment, "mixed", "AR"],
    ["water-treatment", "unverified", "NY"],
    ["water-distribution", "unverified", "NY"],
    [treatment, "unverified", "VT WA"],
  ] as const;
  const reviewed = US_STATE_NAMES.flatMap(({ code, slug }) => getStateBySlug(slug)!.programs
    .filter(p => p.systemReview?.checkedAt === "2026-12-25").map(p => ({ code, p })));

  it("ties all 28 findings to the correct program and primary source without granting shared access", () => {
    expect(reviewed).toHaveLength(28);
    for (const [stream, system, states] of cases) {
      for (const state of states.split(" ")) {
        const id = state + "/" + stream;
        const item = reviewed.find(({ code, p }) => code === state && p.stream === stream);
        expect(item?.p.examSystem, id).toBe(system);
        const p = item!.p;
        const review = p.systemReview!;
        expect(p.sources.some(s => s.url === review.source && s.evidence && s.title), id).toBe(true);
        expect(review.basis.trim(), id).toBeTruthy();
        expect(review.unresolved.trim(), id).toBeTruthy();
        expect(p.verifiedSharedLevels, id).toEqual([]);
        expect(isSharedProgram(p, date), id).toBe(false);
        expect(getUSProgramCoverage(p, date).hasSharedCourse, id).toBe(false);
      }
    }
  });

  it("distinguishes licensing requirements from exam forms for the four open programs", () => {
    const open = reviewed.filter(({ p }) => p.examSystem === "unverified");
    expect(open).toHaveLength(4);
    const find = (state: string, stream: string) =>
      open.find(({ code, p }) => code === state && p.stream === stream)!.p;
    const ny = find("NY", "water-treatment");
    expect(ny.note).toContain("six months");
    expect(ny.note).toContain("Grade D alongside");
    expect(ny.note).not.toContain("70%");
    const distribution = find("NY", "water-distribution");
    expect(distribution.note).toContain("above 1,000");
    expect(distribution.note).toContain("exactly 1,000 can count");
    expect(distribution.systemReview?.unresolved).toContain("whether the same form");
    const vt = find("VT", treatment);
    expect(vt.note).toContain("under oath");
    expect(vt.sources.some(s => s.url.endsWith("/03/005/00123"))).toBe(true);
    expect(vt.sources.some(s => s.url.includes("04-030-012-X"))).toBe(false);
    const wa = find("WA", treatment);
    expect(wa.note).toContain("only for Group I OIT");
    expect(wa.note).toContain("one group above");
    expect(wa.note).toContain("at least 70%");
    for (const { p } of open) {
      const resolved = resolveUSProgram(p, new Date("2027-01-01T06:00:00Z"));
      expect(resolved.examSystem).toBe("unverified");
      expect(resolved.verifiedSharedLevels).toEqual([]);
    }
  });

  it("dates the Washington PSI exam and retake fees and distinguishes conflicting retest rules", () => {
    const wa = getStateBySlug("washington")!.programs.find(p => p.stream === treatment)!;
    expect(wa.note).not.toContain("Budget for a separate exam fee each time");
    expect(wa.note).toContain("PSI sends registration and payment instructions");
    expect(wa.note).toContain("December 28, 2026, PSI listed US$108 for the exam and US$108 for a retake");
    const listings = wa.sources.filter(s => s.url.includes("/abc-waww/test/"));
    expect(listings).toHaveLength(4);
    for (const listing of listings) {
      expect(listing.evidence).toContain("listed exam and retake fees were each US$108");
    }
    expect(wa.note).toContain("test center instructions list 30 days and three attempts per year");
    expect(wa.note).toContain("at least 70%");
    expect(wa.note).toContain("one year to pass");
    expect(wa.note).toContain("retest after 14 days");
    expect(wa.examSystem).toBe("unverified");
    expect(wa.verifiedSharedLevels).toEqual([]);
  });

  it("retires only the superseded Missouri finding when the treatment exam changes", () => {
    const mo = getStateBySlug("missouri")!;
    const before = new Date("2027-01-01T05:59:59Z");
    const after = new Date("2027-01-01T06:00:00Z");
    const wastewater = mo.programs.find(p => p.stream === treatment)!;
    const sewers = mo.programs.find(p => p.stream === collection)!;
    expect(resolveUSProgram(wastewater, before).systemReview?.basis).toContain("through December 2026");
    expect(resolveUSProgram(wastewater, after).systemReview).toBeUndefined();
    expect(resolveUSProgram(wastewater, after).examSystem).toBe("wpi-standardized");
    expect(resolveUSProgram(sewers, after).systemReview?.basis).toContain("MWEA");
  });
});

import { describe, expect, it } from "vitest";
import {
  nationalStudyNotes,
  provinceGuides,
  provinceResearch,
  quebecPlan,
  type ProvinceRule,
} from "./provinces";

function checkSources(item: Pick<ProvinceRule, "checkedOn" | "sources">) {
  expect(item.checkedOn).toBe(provinceResearch.checkedOn);
  expect(item.sources.length).toBeGreaterThan(0);
  for (const source of item.sources) {
    expect(new URL(source).protocol).toBe("https:");
    expect(source).not.toMatch(/sample-questions|\s/i);
  }
}

describe("Power Engineering jurisdiction notes", () => {
  it("attributes every rule and class note to the dated map with a regulator reference", () => {
    expect(provinceResearch.source).toBe("POWER-ENGINEERING-EXAM-MAP");
    expect(provinceResearch.checkedOn).toBe("2027-01-01");
    expect(Object.keys(provinceGuides).sort()).toEqual([
      "AB",
      "BC",
      "MB",
      "NB",
      "NL",
      "NS",
      "NT",
      "NU",
      "ON",
      "PE",
      "QC",
      "SK",
      "YT",
    ]);
    for (const item of Object.values(nationalStudyNotes)) checkSources(item);
    for (const guide of Object.values(provinceGuides)) {
      expect(guide.notice).toContain("Echelon");
      for (const field of [
        "authority",
        "eligibility",
        "booking",
        "fees",
        "rewrite",
        "validity",
        "examDay",
        "law",
      ] as const) {
        expect(guide.rules[field].text.trim()).not.toBe("");
      }
      for (const item of Object.values(guide.rules)) checkSources(item);
      for (const [level, item] of Object.entries(guide.byClass ?? {})) {
        expect(guide.classes).toContain(Number(level));
        checkSources(item);
      }
    }
  });

  it("does not infer a Fifth Class exam from membership or a historical regulation", () => {
    const confirmedFifth = Object.entries(provinceGuides)
      .filter(
        ([, guide]) =>
          guide.examSystem === "SOPEEC" && guide.classes.includes(5)
      )
      .map(([key]) => key);
    expect(confirmedFifth.sort()).toEqual(["AB", "BC", "MB", "SK"]);
    for (const code of ["NB", "NT", "NU", "YT"] as const) {
      expect(provinceGuides[code].examSystem).toBe("confirm");
    }
    expect(provinceGuides.YT.classes).toEqual([]);
    expect(provinceGuides.ON.classes).not.toContain(5);
  });

  it("distinguishes regular rewrites, reinstatement and dated guidance", () => {
    const { ON, BC } = provinceGuides;
    expect(ON.rules.rewrite.text).toMatch(
      /60 days.*regular paper.*reinstatement.*over 12 months has no rewrite/
    );
    expect(BC.rules.rewrite.status).toBe("confirm");
    expect(BC.rules.rewrite.text).toMatch(
      /2022.*30 days.*second or later.*separately.*fourth/
    );
    expect(BC.rules.rewrite.sources[0]).toContain("18_105_2004");
    expect(BC.rules.law.text).toMatch(
      /December 22, 2026.*Fifth Class.*shift.*chief.*11\(1\).*64/
    );
    expect(BC.rules.law.sources[0]).toContain("17_104_2004");
    expect(BC.byClass?.[3]?.text).toMatch(/section 17.*12, 24 or 36/);
    expect(BC.rules.editions?.text).toMatch(/Schedule item 5.*separately/);
    expect(BC.attribution).toContain("King's Printer Licence");
    expect(BC.attribution).toContain(
      "THESE MATERIALS ARE NOT AN OFFICIAL VERSION."
    );
  });

  it("keeps local calculator and extract restrictions separate", () => {
    const { AB, ON, BC, SK, MB } = provinceGuides;
    expect(ON.rules.examDay.text).toMatch(
      /on-screen.*Personal calculators are prohibited/
    );
    expect(ON.rules.examDay.text).toContain("2007 or 2018");
    expect(BC.rules.examDay.text).toMatch(/omits the ASME Extract Supplement/);
    expect(SK.rules.examDay.text).toContain("hard copies with no writing");
    expect(MB.rules.examDay.text).toContain("Fifth Class list omits ASME");
    expect(AB.rules.editions?.text).toContain("B51:19");
    expect(BC.rules.editions?.text).toContain("B51:24");
    expect(ON.rules.editions?.text).toContain("B52-23 Update 1");
    expect(nationalStudyNotes.code.text).not.toMatch(/B5[12][:-]/);
  });

  it("keeps application deadlines distinct from result expiry and work experience", () => {
    const { AB, ON, BC, SK, MB } = provinceGuides;
    expect(AB.rules.validity.text).toContain("date you wrote");
    expect(AB.byClass?.[2]?.text).toContain("half");
    expect(ON.rules.booking.text).toContain("12 months");
    expect(ON.rules.validity.text).toContain("five years");
    expect(BC.rules.validity.text).toContain(
      "creation of the certificate application"
    );
    expect(SK.rules.validity.text).toContain("approved courses");
    expect(MB.rules.validity.status).toBe("confirm");
    expect(SK.rules.eligibility.text).toContain("live in Saskatchewan");
    expect(SK.rules.study?.text).toMatch(/3A-2.*3A-1.*optional/);
  });

  it("distinguishes six written First Class papers and the reported 1B3 timing", () => {
    expect(nationalStudyNotes.written.text).toContain("first five attempts");
    expect(nationalStudyNotes.changes.text).toContain("January 1, 2027");
    for (const code of ["AB", "ON", "BC"] as const) {
      const format = provinceGuides[code].rules.format;
      expect(format?.status).toBe("confirm");
      expect(format?.text).toMatch(/Saskatchewan confirms.*no time.*1B3/);
    }
    expect(provinceGuides.ON.rules.format?.text).toContain("compulsory");
    expect(provinceGuides.SK.rules.format?.status).toBe("mapped");
  });

  it("preserves regional exceptions and warns about unconfirmed rules", () => {
    const { NB, NL, NS, PE, NT, NU, YT } = provinceGuides;
    expect(NB.rules.rewrite.status).toBe("confirm");
    expect(NL.rules.booking.text).toMatch(/30 days.*two weeks/);
    expect(NL.rules.eligibility.text).toContain("live or work");
    expect(NS.rules.eligibility.text).toContain("apprentices are exempt");
    expect(PE.rules.booking.text).toContain("15 days");
    expect(PE.rules.fees.text).toContain("$40");
    expect(NT.rules.rewrite.text).toContain("additional experience");
    expect(NU.rules.format?.status).toBe("confirm");
    expect(NU.rules.study?.status).toBe("practice");
    expect(NU.rules.study?.text).toMatch(
      /70% for First and Second.*65% for Third through Fifth/
    );
    expect(YT.rules.fees.status).toBe("confirm");
    expect(YT.rules.fees.text).not.toContain("$");
  });
});

describe("Projet de formation au Québec", () => {
  it("sépare la qualification québécoise des épreuves nationales", () => {
    const guide = provinceGuides.QC;
    expect(guide.examSystem).toBe("MMF");
    expect(guide.classes).toEqual([1, 2, 3, 4]);
    expect(guide.language).toBe("fr");
    expect(guide.rules.language?.text).toContain(
      "Charte de la langue française"
    );
    expect(guide.rules.experience?.text).toContain("1 500 heures");
    expect(guide.rules.examDay.text).toContain("fournit la calculatrice");
    expect(quebecPlan.langue).toBe("fr");
    expect(quebecPlan.seuilPourCent).toBe(60);
    expect(Object.keys(quebecPlan.classes).length).toBe(4);
  });

  const cases = [
    ["MMF-C4", 1000, [50, 75], 180, [15, 33, 25, 7, 20]],
    ["MMF-C3", 2500, [50, 90], 180, [15, 19, 33, 9, 24]],
    ["MMF-C2", 4500, [80, 100], 210, [7, 32, 29, 8, 24]],
    ["MMF-C1", 7500, [150, 200], 420, [10, 18, 25, 3, 25, 13, 6]],
  ] as const;
  for (const [id, heures, nombre, duree, poids] of cases) {
    it("reprend le format et les pondérations approximatives de " + id, () => {
      const plan = quebecPlan.classes[id];
      checkSources(plan);
      expect(plan.heures).toBe(heures);
      expect(plan.nombre).toEqual(nombre);
      expect(plan.dureeMinutes).toBe(duree);
      expect(plan.dureeApproximative).toBe(id === "MMF-C1");
      expect(plan.parties).toBe(id === "MMF-C1" ? 2 : 1);
      const parts = plan.repartition.map(item => item.pourcentage);
      expect(parts).toEqual(poids);
      expect(parts.reduce((a, b) => a + b, 0)).toBe(100);
      expect(plan.cours?.length ?? null).toBe(
        id === "MMF-C1" ? null : id === "MMF-C4" ? 3 : 5
      );
    });
  }
});

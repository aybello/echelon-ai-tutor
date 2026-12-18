import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { PROVINCES } from "../lib/careerDataProvinces";
import { careerLiveParams, careerParams, careerSelection, preparationOptions, readCareerPreference, saveCareerPreference } from "../lib/careerMap";
import { annualPay, ocwaRates, ontarioHolders, postings, wages } from "../lib/careerWages";
import { formatProductPrice, getActiveIndividualProductByKey } from "@shared/products";

const app = readFileSync(new URL("../App.tsx", import.meta.url), "utf8");
const read = (search: string, stored: string | null = null) =>
  careerSelection(new URLSearchParams(search), stored);
const provinceInputs = PROVINCES.flatMap(province => [province.id, province.id.toUpperCase(), province.name,
  [...province.name].map((letter, index) => index % 2 ? letter.toLowerCase() : letter.toUpperCase()).join("")]
  .map(value => ({ value, id: province.id })));

describe("Career map selection", () => {
  it("prefers the link over storage and validates the track and level against the province", () => {
    expect(read("", "BC").province.id).toBe("bc");
    expect(read("?province=invalid", "Manitoba").province.id).toBe("mb");
    expect(read("?province=invalid&level=invalid&view=invalid", "xx")).toMatchObject({
      province: { id: "on" }, level: { id: "oit" }, view: "ladder",
    });
    const ab = read("?province=AB&level=class1&track=wqa", "on");
    expect(ab.province.id).toBe("ab");
    expect(ab.track).toBe("all");
    expect(ab.level.id).toBe("ss");
    expect(ab.tracks.map(t => t.id)).not.toContain("wqa");
  });

  it("keeps WQA separate from operator progression in every view", () => {
    for (const view of ["ladder", "chart", "timeline"]) {
      const specialist = read(`province=on&track=wqa&view=${view}&level=class4`);
      expect(specialist.level.id).toBe("wqa");
      expect(specialist.operators).toHaveLength(0);
      expect(specialist.levels).toEqual([specialist.specialist]);
      for (const track of ["water", "wastewater"]) {
        const filtered = read(`province=on&track=${track}&view=${view}&level=wqa`);
        expect(filtered.specialist).toBeUndefined();
        expect(filtered.levels).toEqual(filtered.operators);
        expect(filtered.level.id).toBe("oit");
      }
    }
  });

  it("shares only the validated map state", () => {
    const map = read("province=bc&view=timeline&track=wastewater&level=level2&reviewed=1&utm_source=test");
    const params = careerParams(map);
    expect(Object.fromEntries(params)).toEqual({
      province: "bc", track: "wastewater", view: "timeline", level: "level2",
    });
    expect(careerSelection(params, "on")).toEqual(map);
  });

  it("shares annual wages only for the operator salary chart", () => {
    expect(careerParams(read("view=chart&pay=annual")).get("pay")).toBe("annual");
    for (const query of ["view=chart&pay=invalid", "view=chart&pay=annual&level=wqa", "view=ladder&pay=annual"]) {
      expect(careerParams(read(query)).has("pay")).toBe(false);
    }
  });

  it("uses the certification experience thresholds rather than adding years across steps", () => {
    for (const province of PROVINCES) {
      const levels = read("province=" + province.id).operators;
      expect(levels.slice(1).map(l => l.experience[0])).toEqual([
        "1 year", "3 years", "4 years", province.id === "ab" ? "5 years" : "4 years",
      ]);
      expect(province.certificationUrl).toMatch(/^https:\/\//);
    }
  });
});

describe("Career map saved province provenance", () => {
  const key = "echelon_province";
  afterEach(() => vi.unstubAllGlobals());

  function storage(preference: string | null) {
    const values = new Map<string, string>();
    if (preference !== null) values.set(key, preference);
    const store = {
      getItem: vi.fn((name: string) => values.get(name) ?? null),
      setItem: vi.fn((name: string, value: string) => { values.set(name, value); }),
    };
    vi.stubGlobal("localStorage", store);
    return store;
  }

  it("keeps ns on bare /career through two reloads and an away/back remount", () => {
    const store = storage("ns");
    let query = new URLSearchParams();
    for (const visit of ["initial", "reload 1", "reload 2", "away/back"]) {
      const map = careerSelection(query, readCareerPreference(key));
      expect(map.province.id, visit).toBe("on");
      expect(map.keepPreference, visit).toBe(true);
      query = careerLiveParams(map);
      saveCareerPreference(key, map);
      expect(query.has("province"), visit).toBe(false);
      expect(store.getItem(key), visit).toBe("ns");
      // A copied link may explicitly share Ontario without changing this visit.
      expect(careerParams(map).get("province"), visit).toBe("on");
    }
    expect(store.setItem).not.toHaveBeenCalled();
  });

  it("keeps non-province choices implicit, then persists a deliberate supported selection", () => {
    const store = storage("ns");
    let map = read("view=chart&track=water&level=class2&pay=annual", "ns");
    let query = careerLiveParams(map);
    expect(Object.fromEntries(query)).toEqual({ track: "water", level: "class2", view: "chart", pay: "annual" });
    saveCareerPreference(key, map);
    expect(store.getItem(key)).toBe("ns");
    query.set("province", "bc");
    map = careerSelection(query, readCareerPreference(key));
    expect(map.keepPreference).toBe(false);
    query = careerLiveParams(map);
    saveCareerPreference(key, map);
    for (const visit of ["reload 1", "reload 2", "away/back"]) {
      map = careerSelection(query, readCareerPreference(key));
      query = careerLiveParams(map);
      saveCareerPreference(key, map);
      expect(query.get("province"), visit).toBe("bc");
      expect(store.getItem(key), visit).toBe("bc");
    }
  });

  it.each(provinceInputs)("saves valid explicit province $value using the selection resolver", ({ value, id }) => {
    const store = storage("ns");
    const map = read(new URLSearchParams({ province: value }).toString(), readCareerPreference(key));
    expect(map.province.id).toBe(id);
    expect(map.keepPreference).toBe(false);
    expect(careerLiveParams(map).get("province")).toBe(id);
    saveCareerPreference(key, map);
    expect(store.getItem(key)).toBe(id);
  });

  it.each(["", "invalid", "ns", "Nova Scotia", "bc<script>"])("does not turn invalid explicit province %s into a stored fallback", value => {
    const store = storage("ns");
    const map = read(new URLSearchParams({ province: value }).toString(), readCareerPreference(key));
    expect(map.province.id).toBe("on");
    expect(map.keepPreference).toBe(true);
    expect(careerLiveParams(map).has("province")).toBe(false);
    saveCareerPreference(key, map);
    expect(store.getItem(key)).toBe("ns");
    expect(store.setItem).not.toHaveBeenCalled();
  });

  it.each(provinceInputs)("recognizes the supported saved preference $value", ({ value, id }) => {
    const store = storage(value);
    const map = read("province=invalid", readCareerPreference(key));
    expect(map.province.id).toBe(id);
    expect(map.keepPreference).toBe(false);
    saveCareerPreference(key, map);
    expect(store.getItem(key)).toBe(id);
  });

  it("keeps the URL usable when localStorage access itself is blocked", () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    Object.defineProperty(globalThis, "localStorage", { configurable: true, get() { throw new Error("Storage blocked"); } });
    try {
      expect(readCareerPreference(key)).toBeNull();
      const map = read("province=BrItIsH%20CoLuMbIa&view=chart&level=level2&pay=annual", readCareerPreference(key));
      expect(map.province.id).toBe("bc");
      expect(careerLiveParams(map).get("pay")).toBe("annual");
      expect(() => saveCareerPreference(key, map)).not.toThrow();
    } finally {
      if (original) Object.defineProperty(globalThis, "localStorage", original);
      else Reflect.deleteProperty(globalThis, "localStorage");
    }
  });

  it("catches individual localStorage read and write failures", () => {
    const store = { getItem: vi.fn(() => { throw new Error("Read blocked"); }), setItem: vi.fn(() => { throw new Error("Write blocked"); }) };
    vi.stubGlobal("localStorage", store);
    expect(readCareerPreference(key)).toBeNull();
    expect(() => saveCareerPreference(key, read("province=bc"))).not.toThrow();
    expect(store.setItem).toHaveBeenCalledWith(key, "bc");
  });
});

describe("Published career map figures", () => {
  it("keeps hourly Job Bank estimates distinct from employer bands", () => {
    expect(wages.on).toMatchObject({ low: 30, median: 39.60, high: 53 });
    expect(wages.nat.median).toBe(38.25);
    expect(annualPay(wages.on.median)).toBe(82368);
    expect(ocwaRates.class3).toEqual([30.67, 38.04]);
    expect(ocwaRates.class4).toEqual(ocwaRates.class3);
    expect(ocwaRates.wqa).toBeUndefined();
  });

  it("has ordered ranges for all published regions and sourced employer examples", () => {
    expect(PROVINCES.map(p => wages[p.id].median)).toEqual([39.6, 36.8, 41, 31.67, 31.55]);
    expect(PROVINCES.map(p => wages[p.id].regions.length)).toEqual([11, 7, 7, 5, 1]);
    for (const { id } of PROVINCES) {
      const market = wages[id];
      for (const row of [market, ...market.regions]) {
        expect(row.low).toBeGreaterThan(0);
        expect(row.median).toBeGreaterThanOrEqual(row.low);
        expect(row.high).toBeGreaterThanOrEqual(row.median);
      }
      expect(postings[id].length).toBeGreaterThan(0);
      for (const posting of postings[id]) expect(posting.url).toMatch(/^https:\/\//);
    }
  });

  it("uses deduplicated totals for overlapping Ontario credentials", () => {
    expect(ontarioHolders("all", "total")).toBe(10644);
    expect(ontarioHolders("all", "wqa")).toBe(576);
    expect(ontarioHolders("wqa", "wqa")).toBe(576);
    expect(ontarioHolders("all", "class4")).toBe(1246);
    expect(ontarioHolders("water", "class4")).toBe(713);
    expect(ontarioHolders("wastewater", "class4")).toBe(660);
  });
});

describe.each(PROVINCES)("Exam preparation in $name", province => {
  it("uses the correct treatment, distribution and collection paths and catalogue prices", () => {
    const ontario = province.id === "on";
    const { operators } = read(`province=${province.id}`);
    expect(operators).toHaveLength(5);
    for (const [index, level] of operators.entries()) {
      const water = preparationOptions(province, level, "water");
      const wastewater = preparationOptions(province, level, "wastewater");
      const all = preparationOptions(province, level, "all");
      expect(all).toEqual([...water, ...wastewater]);
      const base = ontario ? `class${index}` : `wpi-class${index}`;
      const suffix = `?province=${province.id}`;
      const waterRoutes = index ? [`/${base}-water`, `/${base}-water-dist`] : ontario ? ["/quiz"] : [];
      const wastewaterRoutes = index ? (ontario
        ? [`/${base}-ww`, `/${base}-wastewater-coll`]
        : [`/${base}-wastewater`, `/${base}-water-coll`]) : ontario ? ["/oit-ww"] : [];
      expect(water.map(c => c.href)).toEqual(waterRoutes.map(path => path + suffix));
      expect(wastewater.map(c => c.href)).toEqual(wastewaterRoutes.map(path => path + suffix));
      for (const { href, price } of all) {
        const route = href.split("?")[0];
        expect(app).toContain(`path={"${route}"}`);
        const key = route === "/quiz" ? "oit" : route.slice(1);
        expect(price).toBe(formatProductPrice(getActiveIndividualProductByKey(key)!));
      }
    }
  });
});

it("opens only WQA practice for Ontario analysts", () => {
  const { province, level } = read("track=wqa");
  expect(preparationOptions(province, level, "all")).toEqual([
    { href: "/wqa?province=on", label: "WQA", price: "CA$149" },
  ]);
});

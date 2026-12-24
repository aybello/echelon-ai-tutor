import { describe, expect, it } from "vitest";
import { getCourseSeoContent } from "./courseSeoContent";
import { COURSE_SEO_PAGES } from "./seoCatalog";
import { US_STATE_COURSE_EXAMPLES } from "./usStateCourseExamples";

describe("public course study examples", () => {
  it("gives every published course its own focus, worked example and FAQ", () => {
    const seen = new Set<string>();
    for (const { courseKey } of COURSE_SEO_PAGES) {
      const example = getCourseSeoContent(courseKey);
      expect(example, courseKey).toBeDefined();
      expect(example!.question, courseKey).toMatch(/\?$/);
      expect(example!.faqQuestion, courseKey).toMatch(/\?$/);
      for (const text of Object.values(example!)) {
        expect(text.trim(), courseKey).not.toBe("");
        expect(seen.has(text), courseKey).toBe(false);
        seen.add(text);
      }
    }
  });

  it("does not infer an example for an unlisted course or inherited key", () => {
    for (const key of ["future-course", "constructor", "__proto__"]) {
      expect(getCourseSeoContent(key)).toBeUndefined();
    }
  });

  it("keeps the public collection keys distinct from wastewater treatment", () => {
    for (const level of [1, 2, 3, 4]) {
      const collection = getCourseSeoContent(`wpi-class${level}-water-coll`);
      expect(collection?.focus).toMatch(/sewer|pump/i);
    }
  });

  // Cross-check sample calculations across the different unit systems.
  it.each([
    ["class1-ww", ((240 - 90) / 240) * 100 + "%"],
    ["class2-ww", (8000 * 125 - 4000 * 200) / 1000 + " kg/day"],
    ["class3-ww", 1200 - 1080 + " kg/day"],
    ["class4-ww", "$" + (6 / 0.2 - 6 / 0.25) * 60],
    ["class3-water", (300 * 20 + 100 * 60) / (300 + 100) + " mg/L"],
    ["class2-wastewater-coll", (10 * 0.6 * 1000) / (5 * 60) + 5 + " L/s"],
    ["wpi-class3-wastewater", 0.1 * 900 + 0.9 * 100 + " mg/L"],
    ["wpi-class4-water-dist", 2 / 0.25 + " hours"],
    ["us-class1-water", (500 * 16 * 60) / 1000000 + " MGD"],
    ["us-class1-water-dist", Math.round(115.5 / 2.31) + " psi"],
    [
      "us-texas-class-d-water",
      (180000 - (75000 - 60000)).toLocaleString("en-US") + " gallons",
    ],
  ])("shows the calculated result for %s", (key, result) => {
    expect(getCourseSeoContent(key)?.explanation).toContain(result);
  });

  // Every calculated answer on a US state course page, worked out again.
  it.each<[string, string]>([
  ["ca-water-treatment-t1", (10/(0.6*8.34)).toFixed(1)+" mg/L"],
  ["ca-water-treatment-t2", 1.5*40+" mg-min/L"],
  ["ca-water-treatment-t3", (1.95/2*100).toFixed(1)+"%"],
  ["ca-water-treatment-t4", (62+78+90+70)/4+" µg/L"],
  ["ca-water-treatment-t5", 30/6+" minutes"],
  ["ca-water-distribution-d2", Math.round(138.6/2.31)+" psi"],
  ["ca-water-distribution-d3", 1320*90/3960+" horsepower"],
  ["ca-water-distribution-d4", (500-445)/500*100+"%"],
  ["ca-water-distribution-d5", 320/4+" years"],
  ["ca-wastewater-treatment-i", 125000*24/1000000+" hours"],
  ["ca-wastewater-treatment-iv", 48000/4000+" days"],
  ["ca-wastewater-treatment-v", 75000/5000+" cubic feet per pound"],
  ["ca-wastewater-collection-csm2", (25*48).toLocaleString("en-US")+" gallons"],
  ["ca-wastewater-collection-csm3", 14400/36+" feet per crew-hour"],
  ["ca-wastewater-collection-csm4", (882000-840000)/840000*100+"%"],
  ["fl-water-treatment-c", (240-90)/240*100+"%"],
  ["fl-water-treatment-d", (2.5/(0.1*8.34)).toFixed(1)+" mg/L"],
  ["fl-water-treatment-b", 1200/(20*15)+" gpm per square foot"],
  ["fl-water-treatment-a", (60000/3).toLocaleString("en-US")+" gallons"],
  ["fl-water-distribution-l2", 12/3+" ft per 1,000 ft"],
  ["fl-water-distribution-l1", 480/6+" years"],
  ["fl-wastewater-treatment-d", 6-1+" mg/L"],
  ["fl-wastewater-treatment-c", 60000/(720000/24)+" hours"],
  ["fl-wastewater-treatment-b", (220-11)/220*100+"%"],
  ["fl-wastewater-treatment-a", 60000/5000+" days"],
  ["tx-water-c", 432000/720+" gpm"],
  ["tx-water-b", (2400000-1500*1440).toLocaleString("en-US")+" gallons"],
  ["tx-water-a", 2*1200-2050+" gpm less"],
  ["ky-water-treatment-surface", Math.round(22*1.5*8.34)+" lb/day"],
  ["ky-water-treatment-groundwater", 300/(87-62)+" gpm per foot"],
  ["tx-water-c-groundwater", 500/40+" gpm per foot"],
  ["tx-water-c-surface", 900/(20*15)+" gpm per square foot"],
  ["tx-water-b-groundwater", 25/(10*0.125)+" gallons"],
  ["tx-water-b-surface", 1.5*40+" mg·min/L"],
  ["pa-water-treatment", (4000*12).toLocaleString("en-US")+" gallons"],
  ["wi-water-treatment", 1440000/(80*25)+" gpd per square foot"],
  ["ut-water-treatment", Math.round(20*0.6*8.34)+" lb/day"],
  ["de-water-treatment", (30*1440/1000/3.785).toFixed(1)+" gallons"],
  ["ne-water-treatment", (14+2)/2+" mg/L"],
  ["nm-water-treatment", (Math.round(0.785*900*16*7.48/100)*100).toLocaleString("en-US")+" gallons"],
  ["oh-water-treatment", Math.round(1200/(2*8.34))+" mg/L"],
  ["nc-water-treatment", Math.round((2-0.1)/2*100)+"%"],
  ["abc-water-treatment", 250000/1250+" minutes"],
  ["il-water-supply", (700*120/3960).toFixed(1)+" hp"],
  ["mi-water-treatment", (150/18).toFixed(1)+" days"],
  ["ny-water-treatment", (0.5*4*8.34).toFixed(1)+" lb"],
  ["in-water-treatment", (40*20000/16).toLocaleString("en-US")+" gallons"],
  ["mn-water-supply", (450*600).toLocaleString("en-US")+" gallons"],
  ["ok-water-treatment", Math.round(5*3*8.34)+" lb/day"],
  ["la-water-treatment", (2.6-0.4).toFixed(1)+" mg/L"],
  ["nd-water-treatment", 2.5/5*1440+" lb/day"],
  ["ks-water-supply", (40*30*2*7.48).toLocaleString("en-US")+" gallons"],
  ["wv-water-treatment", (50-4)/50*100+"%"],
  ["co-water-treatment", 30*0.5+" mg/L"],
  ["ia-water-treatment", 120/300*100+"%"],
  ["ms-water-treatment", Math.round(45/(0.9*8.34))+" mg/L"],
  ["mo-water-treatment", 8500/340+" days"],
  ["vt-water-treatment", 60/1500+" gpm per square foot"],
  ["fl-water-distribution-l3", (Math.round(0.785*(8/12)**2*1000*7.48/10)*10).toLocaleString("en-US")+" gallons"],
  ["pa-class-e-water-distribution", (100*0.433).toFixed(1)+" psi"],
  ["ca-water-distribution-d1", (4548700-4512300).toLocaleString("en-US")+" gallons"],
  ["ut-water-distribution-d1", Math.round(60/2.31)+" psi"],
  ["la-water-distribution", (50*0.005*8.34).toFixed(1)+" lb"],
  ["ne-water-operator-grade-iv", 60000/250+" minutes"],
  ["nd-water-distribution", Math.round(0.785*2.5*448.8)+" gpm"],
  ["nm-water-distribution-ds1", (900000-810000)/900000*100+"%"],
  ["tx-water-c-distribution", 1440/1440+" gpm"],
  ["tx-water-b-distribution", (1000*150/(3960*0.75)).toFixed(1)+" hp"],
  ["wi-water-distribution", 62-48+" psi"],
  ["ky-water-distribution", (Math.round(0.785*1600*8*7.48/100)*100).toLocaleString("en-US")+" gallons"],
  ["de-water-distribution", (Math.round(0.785*0.25*2000*7.48/10)*10).toLocaleString("en-US")+" gallons"],
  ["oh-water-distribution", (Math.round(0.785*144*80/10)*10).toLocaleString("en-US")+" lb"],
  ["nc-water-distribution", Math.round((2.4-0.6)/2.4*100)+"%"],
  ["mi-water-distribution", ((800+650)*360).toLocaleString("en-US")+" gallons"],
  ["ny-water-distribution", Math.round(15*60/7.48)+" cubic feet"],
  ["in-water-distribution", ((75-35)*2.31).toFixed(1)+" feet"],
  ["ok-water-distribution", 3*6*90/27+" cubic yards"],
  ["wv-water-distribution", Math.round(231/2.31)+" psi"],
  ["co-water-distribution", 400000/200000+" times"],
  ["ia-water-distribution", (750*20).toLocaleString("en-US")+" gallons"],
  ["ms-water-distribution", 90/15+" minutes"],
  ["mo-water-distribution", 180000/(600-225)+" minutes"],
  ["vt-water-distribution", (200/448.8/(0.785*(4/12)**2)).toFixed(1)+" feet per second"],
  ["pa-wastewater-treatment-part1-general", (Math.round(210*1.2*8.34/10)*10).toLocaleString("en-US")+" lb/day"],
  ["tx-wastewater-d", (200-10)/200*100+"%"],
  ["tx-wastewater-treatment-c", (2400*0.5*8.34).toLocaleString("en-US")+" lb"],
  ["tx-wastewater-b", 3000/12000+"."],
  ["tx-wastewater-a", Math.round(400*4.57).toLocaleString("en-US")+" lb"],
  ["de-wastewater-treatment", Math.round(1000000/(0.785*2500)/10)*10+" gpd per square foot"],
  ["wi-wastewater-general", (48*100/1000).toFixed(1)+" liters"],
  ["ca-wastewater-treatment", Math.round(0.9/3*100)+"%"],
  ["nm-wastewater-treatment", (5*4*325851/1e6).toFixed(1)+" million gallons"],
  ["fl-wastewater-treatment", 8-1.5+" mg/L"],
  ["ne-wastewater-treatment", 150/6+" lb per acre per day"],
  ["ky-wastewater-treatment", Math.round(270/2.7)+" mL per gram"],
  ["ut-wastewater-treatment", ((28-0.7)/28*100).toFixed(1)+"%"],
  ["oh-wastewater-treatment", 100000/5000+" days"],
  ["nc-wastewater-treatment", 18000/1500+" days"],
  ["abc-wastewater-treatment", 0.5/2*24+" hours"],
  ["il-wastewater-treatment", Math.round(1130000/(0.785*3600))+" gpd per square foot"],
  ["mi-wastewater-treatment", Math.round(40*1.5*8.34)+" lb/day"],
  ["in-wastewater-treatment", (Math.round(120*60*8.34*0.02/100)*100).toLocaleString("en-US")+" lb"],
  ["mn-wastewater-treatment", (2400000/8).toLocaleString("en-US")+" gallons a day"],
  ["ok-wastewater-treatment", 3/(2*1.5)+" foot per second"],
  ["la-wastewater-treatment", 4.5/1.5+" times"],
  ["nd-wastewater-treatment", (8*1.5*325851/1e6).toFixed(1)+" million gallons"],
  ["ks-wastewater-treatment", (300*960).toLocaleString("en-US")+" cubic feet"],
  ["wv-wastewater-treatment", 40000/40000*24+" hours"],
  ["ri-wastewater-treatment", Math.round(5*6*8.34)+" lb/day"],
  ["ar-wastewater-treatment", (12+18+9+13)/4+" mg/L"],
  ["co-wastewater-treatment", (1600000/160).toLocaleString("en-US")+" gpd per foot"],
  ["ia-wastewater-treatment", Math.round(2000*0.7).toLocaleString("en-US")+" lb"],
  ["ms-wastewater-treatment", 25000/1000+" minutes"],
  ["mo-wastewater-treatment", Math.round(100*25*8/12).toLocaleString("en-US")+" cubic feet"],
  ["vt-wastewater-treatment", Math.round(0.6/0.8*100)+"%"],
  ["pa-wastewater-collection-e4", 2/400*100+"%"],
  ["ca-wastewater-collection-csm1", 1800/6+" feet an hour"],
  ["nm-cs1-wastewater-collection", Math.round(0.785*36*2*7.48/5)+" gpm"],
  ["newea-collection-grade-1", Math.round(0.785*(8/12)**2*300*7.48)+" gallons"],
  ["tx-wastewater-collection-i", (0.4*6.5).toFixed(1)+" feet"],
  ["tx-wastewater-collection-ii", 1200/4+100+" gpm"],
  ["tx-wastewater-collection-iii", "$"+(168/350).toFixed(2)],
  ["wi-wastewater-ss-basic", (40*1440).toLocaleString("en-US")+" gallons"],
  ["ky-wastewater-collection", 900/150+" minutes"],
  ["ut-wastewater-collection", 26400/5280+" miles"],
  ["oh-wastewater-collection", (Math.PI/4/2*2).toFixed(2)+" cubic feet per second"],
  ["nc-wastewater-collection", (50*45).toLocaleString("en-US")+" gallons"],
  ["abc-wastewater-collection", 6/1.5+" defects"],
  ["il-wastewater-collection", Math.round((4.2-3)/3*100)+"%"],
  ["mn-wastewater-collection", Math.round((0.85-0.5)*1e6).toLocaleString("en-US")+" gallons"],
  ["ok-wastewater-collection", 1500/60+" minutes"],
  ["la-wastewater-collection", (350*8).toLocaleString("en-US")+" gallons"],
  ["nd-wastewater-collection", (45000/3).toLocaleString("en-US")+" feet"],
  ["co-wastewater-collection", Math.round((5214.6-5211.4)/320*100)+"%"],
  ["ia-wastewater-collection", (240-204)/240*100+"%"],
  ["ms-wastewater-collection", 1800/120+" minutes"],
  ["mo-wastewater-collection", "$"+(28*240).toLocaleString("en-US")],
  ["vt-wastewater-collection", (220/30).toFixed(1)+" hours"],
  ])("shows the calculated result for the state course %s", (key, result) => {
    expect(getCourseSeoContent(key)?.explanation).toContain(result);
  });

  it("lists examples only for state courses that have a page", () => {
    const pages = new Set(COURSE_SEO_PAGES.map(page => page.courseKey));
    expect(Object.keys(US_STATE_COURSE_EXAMPLES).filter(key => !pages.has(key))).toEqual([]);
  });
});

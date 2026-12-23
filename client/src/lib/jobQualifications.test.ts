import { describe, expect, it } from "vitest";
import { jobsProvince, pendingQualifications, postingRequirements, qualificationPath } from "./jobQualifications";

const first = (text: string) => postingRequirements(text).items[0];

describe("vacancy qualification comparison", () => {
  it("separates hard requirements, preferred assets, missing evidence and conditional wording", () => {
    const {items} = postingRequirements("Mandatory qualifications\n• Grade 12 diploma\n• Class II Wastewater Treatment certificate\nPreferred qualifications\nTwo years of experience\nClass I Water Distribution certificate required within six months.");
    expect(items.map(item => item.priority)).toEqual(["required","required","preferred","confirm"]);
    expect(pendingQualifications(items, {0:"yes",1:"no",2:"no",3:"yes"})).toEqual({required:[1],preferred:[2],confirm:[3]});
    expect(pendingQualifications(items, {}).confirm).toEqual([0,1,2,3]);
    expect(postingRequirements(null).items).toEqual([]);
    expect(first("Diplôme collégial exigé.").priority).toEqual("required");
  });
  it.each([
    ["ON","Class II Wastewater Treatment certificate required.","class2-ww","wastewater","class2"],
    ["AB","Level III Water Treatment certification preferred.","wpi-class3-water","water","level3"],
    ["BC","Must have Level I Water Distribution certification.","wpi-class1-water-dist","water","level1"],
    ["MB","Class 2 Waste Water Collection certificate required.","wpi-class2-water-coll","wastewater","class2"],
    ["SK","Class IV Wastewater Treatment licence required.","wpi-class4-wastewater","wastewater","class4"],
    ["ON","Water Quality Analyst certificate mandatory.","wqa","wqa","wqa"],
    ["ON","Wastewater Treatment OIT required.","oit-ww","wastewater","oit"],
  ])("links the actual %s region, level and stream for %s",(province,text,key,track,level) => {
    const match = qualificationPath(first(text),province);
    expect(match?.course?.key).toBe(key);
    expect(match?.course?.href).toContain("province=" + province);
    expect(match?.map).toBe("/career?province=" + province.toLowerCase() + "&track=" + track + "&level=" + level);
  });
  it.each([
    "Class II Water Treatment certificate preferred or equivalent.",
    "Class I or II Wastewater Treatment licence required.",
    "No Class I Wastewater Treatment licence required.",
    "Class II Water Treatment certificate required within six months.",
    "Water Treatment and Distribution Class I certificate required.",
    "Class II Water Treatment plant experience mandatory.",
    "Class I driver's licence required for water treatment duties.",
    "Class III water treatment certification preferred and Class I required.",
    "Class II Wastewater Treatment certificate.",
  ])("does not guess a study path for %s",text => {
    expect(qualificationPath(first(text),"ON")).toBeNull();
  });
  it("withholds a course on a conflicting authority and links French descriptions to the correct stream", () => {
    expect(qualificationPath(first("Level II Water Treatment EOCP certificate required."),"AB")).toBeNull();
    expect(qualificationPath(first("Ontario Class IV Water Treatment certificate mandatory."),"BC")).toBeNull();
    expect(qualificationPath(first("Certificat de classe II en traitement des eaux usées exigé."),"ON")?.course?.key).toBe("class2-ww");
  });
  it("preserves regional job links and never substitutes Ontario for missing, restricted or unsupported paths", () => {
    const item = first("Class IV Wastewater Collection certificate required.");
    expect(qualificationPath(item,"other")).toBeNull();
    expect(qualificationPath(item,null)).toBeNull();
    expect(qualificationPath(item,"NS")).toBeNull();
    expect(jobsProvince("?province=bc")).toBe("BC");
    expect(jobsProvince("?province=BC&province=ON")).toBeNull();
    expect(jobsProvince("?province=NY")).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { resolveStudyNotesTopics as resolve, withClass4CollectionNotes } from "./studyNotesTopics";

describe("WPI wastewater study suggestions", () => {
  it.each([
    [1, "Primary & Secondary Treatment"],
    [2, "Secondary Treatment Processes"],
    [3, "Advanced Biological Treatment"],
    [4, "Advanced Process Control & Optimization"],
  ] as const)("recognizes both process labels in treatment class %i", (grade, topic) => {
    const key = `wpi-class${grade}-wastewater`;
    for (const label of ["Treatment Process", "Treatment Process Evaluation & Adjustment"]) {
      expect(resolve(key, label, ["Other", topic]).initialTopic).toBe(topic);
    }
  });

  it.each([
    [1, "Collection System Components"],
    [2, "Hydraulics & Flow Analysis"],
    [3, "System Hydraulic Modelling"],
    [4, "Emerging Technologies & Innovation"],
  ] as const)("recognizes both monitoring labels in collection class %i", (grade, topic) => {
    const key = `wpi-class${grade}-water-coll`;
    for (const label of ["Collection System Monitoring & Evaluation", "Collection System Monitoring, Evaluation & Adjustment"]) {
      expect(resolve(key, label, ["Other", topic]).initialTopic).toBe(topic);
    }
  });

  it("keeps exact matches, offers multiple relevant choices and ignores unknown keys", () => {
    const key = "wpi-class2-water-coll";
    const label = "Safety & Regulations";
    const topics = ["Hydraulics & Flow Analysis", "Regulatory Compliance & Reporting"];
    expect(resolve(key, label, [...topics, label]).initialTopic).toBe(label);
    expect(resolve(key, label, ["Other", ...topics])).toEqual({
      initialTopic: null, recommendedTopics: topics, topics: [...topics, "Other"],
    });
    expect(resolve("wpi-class2-wastewater", label, topics).recommendedTopics).toEqual([]);
    expect(resolve(key, "constructor", topics).recommendedTopics).toEqual([]);
  });

  it("supplies one checked Class IV lift station example for either module spelling", () => {
    expect(withClass4CollectionNotes(null)).toBeUndefined();
    const notes = withClass4CollectionNotes({})!;
    const labels = ["Lift Station Operation & Maintenance", "Lift Station Operation and Maintenance"];
    expect(Object.keys(notes)).toEqual([labels[0]]);
    const note = notes[labels[0]];
    const output = 2400 / 4 + 180;
    expect(note.keyPoints[1].body).toContain(`${output} US gal/min`);
    expect(note.keyPoints[2].body).toContain((output * 4).toLocaleString("en-US"));
    for (const label of labels) {
      expect(resolve("wpi-class4-water-coll", label, Object.keys(notes)).initialTopic).toBe(labels[0]);
      const bank = { [label]: { ...note, title: "Bank revision" } };
      expect(withClass4CollectionNotes(bank)).toBe(bank);
    }
  });
});

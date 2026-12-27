import { nyExamProfile, nyWaterGrade, nyWaterGrades, type NYTrack } from "./nyExamPrep";

export const nyStreams = ["wastewater-treatment", "wastewater-collection", "water-treatment", "water-distribution"] as const;
export type NYStream = typeof nyStreams[number];
export type NYFamily = NYTrack | "treatment" | "distribution";
export type NYSelection = { stream: NYStream; family: NYFamily; grade: string; id: string };
export const nyStreamTitles = {
  "wastewater-treatment": "Wastewater treatment",
  "wastewater-collection": "Wastewater collection",
  "water-treatment": "Drinking water treatment",
  "water-distribution": "Water distribution",
};

export const nyGradePaths = nyStreams.flatMap((stream): NYSelection[] => {
  const water = stream === "water-treatment" || stream === "water-distribution";
  const grades = water ? nyWaterGrades[stream] : stream === "wastewater-treatment"
    ? ["1", "2", "3", "4", "1A", "2A", "3A", "4A"] : ["1", "2", "3", "4"];
  return grades.map(grade => {
    const family = stream === "water-treatment" ? "treatment" : stream === "water-distribution"
      ? "distribution" : nyExamProfile(stream, grade)!.track;
    return { stream, family, grade, id: "ny-" + stream + "-" + grade.toLowerCase() };
  });
});

export function nySelection(stream: string | null, requested: string | null) {
  if (!stream) return;
  const grade = nyWaterGrade(stream, requested) ?? nyExamProfile(stream, requested)?.grade;
  return nyGradePaths.find(p => p.stream === stream && p.grade === grade);
}

export function nyPracticeQuery(query: URLSearchParams) {
  const mode = query.get("practice");
  if (!["state", "stream", "grade", "practice"].every(k => query.getAll(k).length === 1)
    || query.get("state") !== "NY" || (mode !== "sample" && mode !== "course")
    || ["province", "lesson", "usProduct", "editionGrade"].some(k => query.has(k))
    || (query.has("country") && (query.get("country") !== "US" || query.getAll("country").length !== 1))) return;
  const selection = nySelection(query.get("stream"), query.get("grade"));
  if (selection) return { selection, sample: mode === "sample" };
}

export function nyPracticeHref({ stream, grade }: NYSelection, mode: "course" | "sample" | "guide") {
  const prefix = "/us/courses?state=NY&stream=" + stream + "&grade=" + grade;
  return prefix + (mode === "guide" ? "#free-study" : "&practice=" + mode);
}

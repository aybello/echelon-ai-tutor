// TCEQ's CBT instructions describe multiple-response prompts. Which exams
// include them, and their weighting and frequency, are not specified.
export const texasInstructions = "https://www.tceq.texas.gov/downloads/licensing/occupational/exams/spanish-instructions-for-taking-a-cbt-exam.pdf";
export const texasCourses = [
  "us-texas-class-d-water", "tx-water-a", "tx-water-b", "tx-water-c",
  ...["b", "c"].flatMap(level => ["surface", "groundwater", "distribution"].map(area => "tx-water-" + level + "-" + area)),
  "tx-wastewater-d", "tx-wastewater-treatment-c", "tx-wastewater-b", "tx-wastewater-a",
  "tx-wastewater-collection-i", "tx-wastewater-collection-ii", "tx-wastewater-collection-iii",
];
export const texasReserved = (key: string, id: number) => texasCourses.includes(key) && id >= 89001 && id <= 89999;

// One existing response slot represents a subset. The first four indices keep
// their original single-option meaning. Null alone means no boxes are checked.
// Never reorder these indices. Signed drafts and completed reviews use them.
export const answerMasks = [1, 2, 4, 8, 3, 5, 6, 9, 10, 12, 7, 11, 13, 14, 15] as const;
export const maxAnswerIndex = answerMasks.length - 1;
export function answerIndex(mask: number) {
  const index = answerMasks.findIndex(m => m === mask);
  if (index < 0) throw new Error("Invalid multiple response");
  return index;
}
export function toggleTexasAnswer(index: number | null, position: number) {
  const mask = (index == null ? 0 : answerMasks[index]) ^ (1 << position);
  return mask === 0 ? null : answerIndex(mask);
}
export function texasAnswers(choices: string[]) {
  if (choices.length !== 4 || new Set(choices).size !== 4) throw new Error("Expected four different choices");
  return answerMasks.map(mask => choices.filter((_, pos) => mask & (1 << pos)).join(" • "));
}

// Existing receipts store response labels as well as the four original
// choices. Present only the choices to a reviewer or the AI tutor.
export function texasResponseList(options: string[]) {
  if (options.length !== answerMasks.length) return false;
  const first = options.slice(0, 4);
  return new Set(first).size === 4 && texasAnswers(first).every((text, i) => options[i] === text);
}

// These municipal courses each have one short form. The existing ungraded
// course link keeps the full-length form and any attempt already in progress.
export const municipalGrades = ["D", "I-SP"] as const;
export type MunicipalGrade = typeof municipalGrades[number];

export function municipalMock(courseKey: string) {
  switch (courseKey) {
    case "fl-wastewater-treatment":
      return {
        code: "FL", state: "Florida", grade: "D", label: "Class D",
        standard: "Classes A, B and C", hours: 2,
        description: "Practise disinfection, equipment operation, safety and Florida rules for domestic wastewater treatment.",
      } as const;
    case "in-wastewater-treatment":
      return {
        code: "IN", state: "Indiana", grade: "I-SP", label: "Class I-SP",
        standard: "Classes I–IV", hours: 3,
        description: "Practise stabilization pond operations, sampling, maintenance, safety and calculations for the municipal I-SP exam.",
      } as const;
  }
}

// A grade is only meaningful on its own course. Never reinterpret a stale or
// ambiguous selection as a different grade when returning from sign-in.
export function municipalSelection(courseKey: string, query: URLSearchParams) {
  const profile = municipalMock(courseKey);
  if (!profile || !query.has("grade")) return;
  if (query.getAll("grade").length !== 1 || query.get("grade") !== profile.grade
      || query.has("province") || query.getAll("state").length > 1
      || (query.has("state") && query.get("state") !== profile.code)
      || query.getAll("country").length > 1 || (query.has("country") && query.get("country") !== "US")) {
    return "invalid";
  }
  return profile.grade;
}

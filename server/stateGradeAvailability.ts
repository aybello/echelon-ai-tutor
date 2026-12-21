import type { IssuedMockQuestion, MockManifest } from "./mockExamSession";
import { isCurrentMiSupplement } from "./miMockSupplement";
import { isCurrentNcSupplement } from "./ncMockSupplement";

// Undefined leaves the existing live database visibility check in charge.
// Reserved numbers on a grade form must match the reviewed server bank even
// if a database row is later added with the same number.
export function supplementalReviewStatus(
  form: Pick<MockManifest, "courseKey" | "municipalGrade">,
  row: IssuedMockQuestion,
): boolean | undefined {
  if (!form.municipalGrade) return;
  if (form.courseKey === "nc-water-treatment" && row.questionNum >= 50001 && row.questionNum <= 59999)
    return isCurrentNcSupplement(row);
  if (form.courseKey === "mi-wastewater-treatment" && row.questionNum >= 60001 && row.questionNum <= 60999)
    return isCurrentMiSupplement(row);
}

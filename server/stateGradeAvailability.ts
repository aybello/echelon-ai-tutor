import type { IssuedMockQuestion, MockManifest } from "./mockExamSession";
import { isCurrentIndianaSupplement } from "./indianaMockSupplement";
import { isCurrentMiSupplement } from "./miMockSupplement";
import { isCurrentNcSupplement } from "./ncMockSupplement";
import { isStateMockReserve } from "./stateMockReserve";
import { isCurrentWs3Supplement } from "./ws3Pool";
import { isCurrentCaliforniaSupplement } from "./californiaGradePool";

// Undefined leaves the existing live database visibility check in charge.
// Reserved numbers on a grade form must match the reviewed server bank even
// if a database row is later added with the same number.
export function supplementalReviewStatus(
  form: Pick<MockManifest, "courseKey" | "municipalGrade">,
  row: IssuedMockQuestion,
): boolean | undefined {
  if (!form.municipalGrade || !isStateMockReserve(form.courseKey, row.questionNum)) return;
  if (form.courseKey === "in-wastewater-treatment")
    return form.municipalGrade.startsWith("IN-") && isCurrentIndianaSupplement(row);
  if (form.courseKey === "ca-wastewater-treatment-i")
    return form.municipalGrade === "I" && row.options.length === 2 && isCurrentCaliforniaSupplement(row);
  if (form.courseKey === "ca-wastewater-treatment") return isCurrentCaliforniaSupplement(row);
  if (form.courseKey === "nm-water-treatment") return isCurrentWs3Supplement(row);
  return form.courseKey === "nc-water-treatment" ? isCurrentNcSupplement(row) : isCurrentMiSupplement(row);
}

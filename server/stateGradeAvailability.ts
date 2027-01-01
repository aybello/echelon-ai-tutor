import { currentTexasResponse } from "./texasMixedMock";
import { texasReserved } from "../shared/texasPractice";
import { isCurrentUtahSupplement } from "./dedicatedWaterUtah";
import type { IssuedMockQuestion, MockManifest } from "./mockExamSession";
import { isCurrentIndianaSupplement } from "./indianaMockSupplement";
import { isCurrentMiSupplement } from "./miMockSupplement";
import { isCurrentNcSupplement } from "./ncMockSupplement";
import { isCurrentIllinois } from "./illinoisMock";
import { isCurrentStatement, isCurrentTechnicianItem } from "./stateMixedMock";
import { isStateMockReserve } from "./stateMockReserve";
import { isCurrentWs3Supplement } from "./ws3Pool";
import { isCurrentCaliforniaSupplement } from "./californiaGradePool";
import { isElectricianCourse } from "../shared/electricianCourses";
import type { ReservedMockPool } from "./electricianMock";

// Undefined leaves the existing live database visibility check in charge.
// Reserved numbers on a grade form must match the reviewed server bank even
// if a database row is later added with the same number.
export function supplementalReviewStatus(
  form: Pick<MockManifest, "courseKey" | "municipalGrade">,
  row: IssuedMockQuestion,
  /** The loaded pool of an electrician course. No other form needs it. */
  electricianPool?: ReservedMockPool | null,
): boolean | undefined {
  if (!isStateMockReserve(form.courseKey, row.questionNum)) return;
  if (form.courseKey === "de-wastewater-treatment") return isCurrentStatement(row, form.municipalGrade);
  if (form.courseKey === "ok-water-distribution" || form.courseKey === "ok-wastewater-collection")
    return isCurrentTechnicianItem(row);
  if (texasReserved(form.courseKey, row.questionNum))
    return form.municipalGrade === "TX-MIX" && currentTexasResponse(form.courseKey, row);
  // Every question of an electrician mock is reserved.
  if (isElectricianCourse(form.courseKey)) return electricianPool?.bank.isCurrent(row) ?? false;
  if (!form.municipalGrade) return;
  if (form.courseKey === "il-wastewater-treatment") return form.municipalGrade.startsWith("IL-") && isCurrentIllinois(row);
  if (form.courseKey === "in-wastewater-treatment")
    return form.municipalGrade.startsWith("IN-") && isCurrentIndianaSupplement(row);
  if (form.courseKey === "ca-wastewater-treatment-i")
    return form.municipalGrade === "I" && row.options.length === 2 && isCurrentCaliforniaSupplement(row);
  if (form.courseKey === "ca-wastewater-treatment") return isCurrentCaliforniaSupplement(row);
  if (form.courseKey === "ut-water-treatment")
    return form.municipalGrade.startsWith("UT-T") && isCurrentUtahSupplement(row);
  if (form.courseKey === "nm-water-treatment") return isCurrentWs3Supplement(row);
  return form.courseKey === "nc-water-treatment" ? isCurrentNcSupplement(row) : isCurrentMiSupplement(row);
}

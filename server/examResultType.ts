// exam_results.examType is VARCHAR(32). Both PA exam flows use the same
// storage code. Course and bank keys, signed sessions and attempts stay full.
const paPartOne = "pa-wastewater-treatment-part1-general";

export function resultExamType(examType: string) {
  return examType === paPartOne ? "pa-ww-part1" : examType;
}

// Only use this after checking the owner and the full bank key. Older MySQL
// sessions could have stored the original value or truncated it at 32.
export function matchesResultExamType(stored: string, issued: string) {
  return stored === issued || (issued === paPartOne &&
    (stored === resultExamType(issued) || stored === paPartOne.slice(0, 32)));
}

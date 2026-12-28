import { QUEBEC_PRACTICE_BANKS } from "./quebecBanks";
import { QUEBEC_WASTEWATER_BANKS, quebecWastewaterBank } from "./quebecWastewater";
import { RELEASED_QC_WASTEWATER } from "./quebecWastewaterRelease";

// This list has no effect on prices, checkout, imports or individual access.
// The public drinking-water product catalogue has its own separate list.
export const QUEBEC_STUDY_BANKS = Object.freeze([
  ...QUEBEC_PRACTICE_BANKS,
  ...QUEBEC_WASTEWATER_BANKS.filter(bank => RELEASED_QC_WASTEWATER.includes(bank.courseKey)),
]);
export type QuebecStudyKey = typeof QUEBEC_STUDY_BANKS[number]["courseKey"];
export function quebecStudyBank(key: string) {
  return QUEBEC_STUDY_BANKS.find(bank => bank.courseKey === key);
}

// Both the canonical key and the storage key must stay dark, even if a
// preparation job has already written metadata for a future release.
export function isHeldQuebecBank(key: string) {
  const bank = quebecWastewaterBank(key);
  return !!bank && !quebecStudyBank(bank.courseKey);
}

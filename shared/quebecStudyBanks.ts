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

// Used only to deny data, never to register access or enable a course.
export const HELD_QC_WASTEWATER_KEYS = Object.freeze(QUEBEC_WASTEWATER_BANKS
  .filter(bank => !quebecStudyBank(bank.courseKey))
  .flatMap(bank => [bank.courseKey, bank.bankKey]));

// Both the canonical key and the storage key must stay dark, even if a
// preparation job has already written metadata for a future release.
export function isHeldQuebecBank(key: string | null | undefined) {
  // Database collations may equate case, accents and trailing spaces even
  // when the stored spelling differs. This normalization only denies held
  // banks; it must not make aliases valid study or purchase keys.
  const normalized = key?.trim().normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
  const bank = quebecWastewaterBank(normalized);
  return !!bank && !quebecStudyBank(bank.courseKey);
}

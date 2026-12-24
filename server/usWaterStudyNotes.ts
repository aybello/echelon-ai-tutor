import chapters from "../content/us-practice-250/water-overviews.json";

/** Only supply missing topic notes for the three original US water banks.
 * A later publisher's chapter takes precedence in its entirety. */
export function waterStudyNotes(bank: string, stored: unknown) {
  if (!Object.hasOwn(chapters, bank)) return stored;
  if (stored != null && (typeof stored !== "object" || Array.isArray(stored))) return stored;
  return { ...chapters[bank as keyof typeof chapters], ...stored };
}

/** The reserved 309A mock questions and the written 309A flashcards. See privateCourseContent.ts. */
import release from "../content/electrician-309a/release.json";
import { privateCourseContent, privateReleaseKey, type PrivateSet, type StoredRow } from "./privateCourseContent";

export const ELECTRICIAN_309A_RELEASE = release;
/** Keep these in step with scripts/electrician-309a-release.mjs, which writes the rows. */
export const electrician309aPrivateReleaseKey = privateReleaseKey;
export const STORED = {
  mock: { bankKey: "electrician-309a-mock", first: 90_001 },
  cards: { bankKey: "electrician-309a-cards", first: 1 },
} as const;
export type Electrician309aPrivateSet = PrivateSet;
export type Electrician309aStoredRow = StoredRow;

const content = privateCourseContent({ label: "309A", release, stored: STORED });
export const openElectrician309aRows = content.openRows;
export const electrician309aPrivateSource = content.source;

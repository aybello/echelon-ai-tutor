/**
 * Timed mock-exam screen strings.
 *
 * English values must be exactly what the screen rendered before the catalogue
 * existed, so an English learner sees no change. French is Quebec operator
 * French, matching the question banks and the ministry's guides, never a
 * word-for-word translation of the English.
 */
import type { Phrase } from "./types";

export const MOCK_EXAM_STRINGS = {
} as const satisfies Record<string, Phrase>;

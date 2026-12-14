/**
 * Quiz mode bar strings.
 *
 * English values must be exactly what the screen rendered before the catalogue
 * existed, so an English learner sees no change. French is Quebec operator
 * French, matching the question banks and the ministry's guides, never a
 * word-for-word translation of the English.
 */
import type { Phrase } from "./types";

export const MODE_BAR_STRINGS = {
  // Mode cards
  "mode.standard": { en: "Standard", fr: "Pratique standard" },
  "mode.standardDesc": {
    en: "Full question bank, randomised",
    fr: "Banque de questions complète, en ordre aléatoire",
  },
  "mode.quick10": { en: "Quick 10", fr: "Rapide 10" },
  "mode.quick10Desc": {
    en: "10 questions, fast session",
    fr: "10 questions, séance rapide",
  },
  "mode.quick10Badge": { en: "10 Qs", fr: "10 Q" },
  "mode.retryMistakes": { en: "Retry Mistakes", fr: "Reprendre les erreurs" },
  // The singular and plural forms are separate phrases: the English suffix "s"
  // is not a translatable unit, and French agreement differs from English.
  "mode.retryCountOne": {
    en: "{count} question to retry",
    fr: "{count} question à reprendre",
  },
  "mode.retryCountMany": {
    en: "{count} questions to retry",
    fr: "{count} questions à reprendre",
  },
  "mode.noMistakes": { en: "No mistakes yet", fr: "Aucune erreur pour l'instant" },

  // Settings button (its label and its tooltip are the same phrase)
  "mode.quizSettings": { en: "Quiz Settings", fr: "Paramètres du quiz" },

  // Attempt save status, shown to the learner while an answer is written back
  "mode.savingAnswer": {
    en: "Saving answer…",
    fr: "Enregistrement de la réponse…",
  },
  "mode.savingAnswerNoStorage": {
    en: "Saving answer; browser recovery storage is unavailable.",
    fr: "Enregistrement de la réponse; le stockage de récupération du navigateur est indisponible.",
  },
  "mode.answerSaved": {
    en: "Answer saved to your course history.",
    fr: "Réponse enregistrée dans l'historique de votre cours.",
  },
  "mode.answerSavedPendingNotCleared": {
    en: "Answer saved, but the local pending record could not be cleared. Dismiss the local warning only.",
    fr: "Réponse enregistrée, mais l'enregistrement local en attente n'a pas pu être effacé. Ne fermez que l'avertissement local.",
  },
  "mode.saveNotConfirmedRetained": {
    en: "Save not confirmed. The original answer is retained locally for explicit retry.",
    fr: "Enregistrement non confirmé. La réponse d'origine est conservée localement en vue d'une reprise explicite.",
  },
  "mode.saveNotConfirmedNoStorage": {
    en: "Save not confirmed, and browser recovery storage is unavailable. Keep this page open.",
    fr: "Enregistrement non confirmé, et le stockage de récupération du navigateur est indisponible. Gardez cette page ouverte.",
  },
  "mode.saveNotConfirmedScore": {
    en: "Answer save not confirmed. Local session score may differ from saved progress.",
    fr: "Enregistrement de la réponse non confirmé. Le pointage local de la séance peut différer de la progression enregistrée.",
  },
  "mode.saveNotConfirmedNoRetryRetained": {
    en: "Save not confirmed. The original attempt is retained locally; no automatic retry was made.",
    fr: "Enregistrement non confirmé. La tentative d'origine est conservée localement; aucune reprise automatique n'a été effectuée.",
  },
  "mode.saveNotConfirmedNoRetry": {
    en: "Answer save not confirmed. No automatic retry was made.",
    fr: "Enregistrement de la réponse non confirmé. Aucune reprise automatique n'a été effectuée.",
  },
} as const satisfies Record<string, Phrase>;

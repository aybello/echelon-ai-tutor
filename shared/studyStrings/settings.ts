/**
 * Quiz settings drawer strings.
 *
 * English values must be exactly what the screen rendered before the catalogue
 * existed, so an English learner sees no change. French is Quebec operator
 * French, matching the question banks and the ministry's guides, never a
 * word-for-word translation of the English.
 */
import type { Phrase } from "./types";

export const SETTINGS_STRINGS = {
  // Header
  "settings.heading": { en: "Quiz Settings", fr: "Paramètres du questionnaire" },
  "settings.subheading": {
    en: "Customise your study session",
    fr: "Personnalisez votre séance d'étude",
  },
  "settings.close": {
    en: "Close Quiz Settings",
    fr: "Fermer les paramètres du questionnaire",
  },

  // Session size
  "settings.sessionSize": { en: "Session Size", fr: "Taille de la séance" },
  "settings.sessionAvailable": {
    en: "{selected} of {total} available",
    fr: "{selected} sur {total} offertes",
  },
  "settings.sessionSizeOption": { en: "{size} Qs", fr: "{size} questions" },
  "settings.sessionLockedTitle": {
    en: "Subscribe to unlock sessions longer than 15 questions",
    fr: "Abonnez-vous pour débloquer les séances de plus de 15 questions",
  },
  "settings.sessionLockedNote": {
    en: "🔒 Sessions longer than 15 questions require a subscription",
    fr: "🔒 Les séances de plus de 15 questions exigent un abonnement",
  },

  // Difficulty filter
  "settings.difficulty": { en: "Difficulty Filter", fr: "Filtre de difficulté" },
  "settings.difficultyAll": { en: "All Levels", fr: "Tous les niveaux" },
  "settings.difficultyEasy": { en: "Easy", fr: "Facile" },
  "settings.difficultyMedium": { en: "Medium", fr: "Moyen" },
  "settings.difficultyHard": { en: "Hard", fr: "Difficile" },

  // Timed mode
  "settings.timedMode": { en: "Timed Mode", fr: "Mode chronométré" },
  "settings.secondsPerQuestion": { en: "Seconds per question", fr: "Secondes par question" },
  "settings.timedSecondsOption": { en: "{secs}s", fr: "{secs} sec" },
  "settings.timerNote": {
    en: "⏱ A countdown timer will appear on each question",
    fr: "⏱ Un compte à rebours s'affichera à chaque question",
  },
  "settings.untimedNote": {
    en: "Practice at your own pace — no time pressure",
    fr: "Pratiquez à votre rythme — aucune contrainte de temps",
  },

  // Footer
  "settings.cancel": { en: "Cancel", fr: "Annuler" },
  "settings.apply": { en: "Apply Settings →", fr: "Appliquer les paramètres →" },
} as const satisfies Record<string, Phrase>;

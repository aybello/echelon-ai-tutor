/**
 * Practice-quiz screen strings.
 *
 * English values are exactly what the screen rendered before the catalogue
 * existed, so an English learner sees no change. French is Quebec operator
 * French, matching the banks and the ministry guides, not a translation.
 */
import type { Phrase } from "./types";

export const QUIZ_STRINGS = {
  // Answering
  "quiz.chooseAnswer": { en: "Choose an answer", fr: "Choisissez une réponse" },
  "quiz.confirmAnswer": { en: "Confirm Answer", fr: "Confirmer la réponse" },
  "quiz.next": { en: "Next", fr: "Suivante" },
  "quiz.previous": { en: "Previous", fr: "Précédente" },
  "quiz.finish": { en: "Finish", fr: "Terminer" },
  "quiz.correct": { en: "Correct", fr: "Bonne réponse" },
  "quiz.incorrect": { en: "Incorrect", fr: "Mauvaise réponse" },
  "quiz.questionCounter": { en: "Question {current} of {total}", fr: "Question {current} sur {total}" },

  // Study aids
  "quiz.readTopicNotes": { en: "Read topic notes", fr: "Lire les notes du sujet" },
  "quiz.askTutor": { en: "Ask the Tutor about this question", fr: "Poser une question au tuteur" },
  "quiz.explanation": { en: "Explanation", fr: "Explication" },
  "quiz.workedSolution": { en: "Worked solution", fr: "Solution détaillée" },

  // Bookmarks
  "bookmark.added": { en: "🔖 Bookmarked", fr: "🔖 Mise en signet" },
  "bookmark.removed": { en: "Bookmark removed", fr: "Signet retiré" },
  "bookmark.unavailable": { en: "Bookmark unavailable", fr: "Signet indisponible" },
  "bookmark.loading": { en: "Loading bookmark…", fr: "Chargement du signet…" },
  "bookmark.saveFailed": {
    en: "Could not save bookmark — please try again.",
    fr: "Impossible d'enregistrer le signet. Veuillez réessayer.",
  },

  // Free preview
  "preview.label": { en: "Free preview", fr: "Aperçu gratuit" },
  "preview.used": {
    en: "{used} of {limit} questions used",
    fr: "Questions utilisées : {used} sur {limit}",
  },

  "preview.unlock": { en: "Unlock all questions", fr: "Débloquer toutes les questions" },
  "bookmark.action": { en: "📑 Bookmark", fr: "📑 Mettre en signet" },
  "guide.process": { en: "Explore the process guide", fr: "Consulter le guide du procédé" },
  "guide.processLab": { en: "Explore the 3D process lab", fr: "Explorer le laboratoire 3D (en anglais)" },
  "guide.equipment": { en: "Explore equipment", fr: "Explorer les équipements" },
  // Timer
  "timer.timeUp": { en: "⏱️ Time's up!", fr: "⏱️ Temps écoulé!" },
  "timer.timeUpDetail": {
    en: "Your selected answer was submitted, or the unanswered question counted as incorrect locally.",
    fr: "Votre réponse a été soumise, ou la question sans réponse a été comptée comme erronée localement.",
  },

  // Empty and error states
  "calc.none": {
    en: "No calculation questions available for this course yet.",
    fr: "Aucune question de calcul n'est encore offerte pour ce cours.",
  },
  "course.notFound": { en: "Course not found", fr: "Cours introuvable" },
  "loading": { en: "Loading…", fr: "Chargement…" },
} as const satisfies Record<string, Phrase>;

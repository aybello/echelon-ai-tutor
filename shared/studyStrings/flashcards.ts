/**
 * Flashcard screen strings.
 *
 * English values must be exactly what the screen rendered before the catalogue
 * existed, so an English learner sees no change. French is Quebec operator
 * French, matching the question banks and the ministry's guides, never a
 * word-for-word translation of the English.
 */
import type { Phrase } from "./types";

export const FLASHCARD_STRINGS = {
  // Header and deck summary
  "flash.back": { en: "Back", fr: "Retour" },
  "flash.title": { en: "Flashcards: {examName}", fr: "Cartes éclair : {examName}" },
  "flash.cardCount": { en: "{count} cards", fr: "{count} cartes" },
  "flash.cardCountMissedOnly": {
    en: "{count} cards (missed only)",
    fr: "{count} cartes (manquées seulement)",
  },
  /** Follows the coloured "got it" count, which stays outside the phrase. */
  "flash.masterySummary": {
    en: "got it · {stillLearning} still learning",
    fr: "maîtrisées · {stillLearning} à revoir",
  },
  "flash.savedBadge": { en: "· saved", fr: "· enregistrée" },

  // Secondary controls
  "flash.options": { en: "Flashcard options", fr: "Options des cartes éclair" },
  "flash.allModulesShort": { en: "All modules", fr: "Tous les modules" },
  "flash.reviewingStillLearning": {
    en: "Reviewing still-learning cards",
    fr: "Révision des cartes à revoir",
  },
  "flash.studyDeck": { en: "Study deck", fr: "Paquet d'étude" },
  "flash.reviewStillLearning": {
    en: "Review {count} still-learning",
    fr: "Revoir {count} cartes non maîtrisées",
  },
  "flash.shuffle": { en: "Shuffle", fr: "Brasser" },
  "flash.filterByModule": {
    en: "Filter flashcards by module",
    fr: "Filtrer les cartes éclair par module",
  },
  "flash.allModules": { en: "All Modules", fr: "Tous les modules" },

  // Progress
  "flash.cardCounter": { en: "Card {current} of {total}", fr: "Carte {current} sur {total}" },
  "flash.percentComplete": { en: "{percent}% complete", fr: "{percent}% terminé" },

  // The card itself
  "flash.tapToReveal": {
    en: "Tap card to reveal answer",
    fr: "Touchez la carte pour voir la réponse",
  },
  "flash.revealAnswer": { en: "Reveal answer", fr: "Afficher la réponse" },
  "flash.hideAnswer": { en: "Hide answer", fr: "Masquer la réponse" },
  "flash.tapToFlip": { en: "Tap to flip", fr: "Touchez pour retourner" },
  "flash.tapToFlipBack": { en: "Tap to flip back", fr: "Touchez pour revenir au recto" },
  "flash.correctAnswer": { en: "Correct Answer", fr: "Bonne réponse" },
  "flash.keyTakeaway": { en: "Key takeaway:", fr: "À retenir :" },
  "flash.noCards": { en: "No cards in this filter.", fr: "Aucune carte dans ce filtre." },

  // Mastery decisions
  "flash.stillLearning": { en: "Still Learning", fr: "À revoir" },
  "flash.gotIt": { en: "Got It!", fr: "Maîtrisée!" },

  // Saving progress
  "flash.saveWaiting": {
    en: "Flashcard changes are waiting to save.",
    fr: "Les changements aux cartes sont en attente d'enregistrement.",
  },
  "flash.checkingIdentity": {
    en: "Checking which flashcard deck to open…",
    fr: "Vérification du jeu de cartes à ouvrir…",
  },
  "flash.identityFailed": {
    en: "We couldn’t verify your flashcard deck. Try again.",
    fr: "Impossible de vérifier votre jeu de cartes. Réessayez.",
  },
  "flash.retry": { en: "Retry", fr: "Réessayer" },
  "flash.retrySaving": { en: "Retry saving", fr: "Réessayer l'enregistrement" },
  "flash.progressSaved": {
    en: "✓ Progress saved for {email}",
    fr: "✓ Progression enregistrée pour {email}",
  },
  "flash.savingProgress": { en: "Saving progress…", fr: "Enregistrement de la progression…" },
  "flash.progressNotSaved": {
    en: "Progress is not yet saved. Keep this page open and retry.",
    fr: "La progression n'est pas encore enregistrée. Gardez cette page ouverte et réessayez.",
  },

  // Session complete
  "flash.sessionComplete": { en: "Session Complete!", fr: "Séance terminée!" },
  "flash.reviewedAll": {
    en: "You reviewed all {total} cards",
    fr: "Vous avez revu les {total} cartes",
  },
  "flash.known": { en: "Known", fr: "Maîtrisées" },
  "flash.reviewAgain": { en: "Review Again", fr: "À revoir" },
  "flash.reviewMissed": {
    en: "Review {count} Missed Cards",
    fr: "Revoir les {count} cartes manquées",
  },
  "flash.studyDeckAgain": { en: "Study This Deck Again", fr: "Étudier ce paquet de nouveau" },
  "flash.backTo": { en: "Back to {examName}", fr: "Retour à {examName}" },

  // Free-preview gate
  "flash.previewedFree": {
    en: "You've previewed {limit} free cards!",
    fr: "Vous avez consulté {limit} cartes gratuites!",
  },
  /** Split around the bolded course name, which sits between the two halves. */
  "flash.paywallLead": { en: "Unlock the full", fr: "Débloquez tout le paquet de cartes éclair" },
  "flash.paywallRest": {
    en: "flashcard deck — {count}+ concept flashcards with module filters and saved progress.",
    fr: "— {count}+ cartes conceptuelles avec filtres par module et progression enregistrée.",
  },
  "flash.getFullAccess": { en: "Get Full Access →", fr: "Obtenir l'accès complet →" },
  "flash.tryMoreFree": {
    en: "🔄 Try {limit} More Free Cards",
    fr: "🔄 Essayer {limit} autres cartes gratuites",
  },
  "flash.viewAllCourses": {
    en: "📋 View All Courses & Pricing",
    fr: "📋 Voir tous les cours et les tarifs",
  },

  // Navigation
  "flash.prev": { en: "Prev", fr: "Préc." },
  "flash.next": { en: "Next", fr: "Suivante" },
  "flash.showQuestion": { en: "Show Question", fr: "Afficher la question" },
  "flash.showAnswer": { en: "Show Answer", fr: "Afficher la réponse" },
} as const satisfies Record<string, Phrase>;

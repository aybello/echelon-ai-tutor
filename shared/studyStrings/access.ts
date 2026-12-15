/**
 * Purchase gate and access strings.
 *
 * English values must be exactly what the screen rendered before the catalogue
 * existed, so an English learner sees no change. French is Quebec operator
 * French, matching the question banks and the ministry's guides, never a
 * word-for-word translation of the English.
 *
 * Commercial wording is load-bearing: what the pass includes, how long it
 * lasts, how many preview questions are free and the price all come from the
 * offer and the catalogue below. Changing any of them here changes what we
 * sell, so the French says the same thing as the English and nothing more.
 * Prices stay in Canadian dollars in both locales.
 */
import type { Phrase } from "./types";

export const ACCESS_STRINGS = {
  // Preview completion
  "access.previewComplete": {
    en: "You've finished your {count} free {previewName}!",
    fr: "Vous avez terminé vos {count} {previewName} gratuites!",
  },
  "access.questionsAnswered": {
    en: "✓ {count} questions answered",
    fr: "✓ {count} questions répondues",
  },

  // Preview diagnostic
  "access.previewResult": { en: "YOUR PREVIEW RESULT", fr: "VOTRE RÉSULTAT D'APERÇU" },
  "access.correctRatio": { en: "{correct}/{total} correct", fr: "{correct}/{total} bonnes réponses" },
  "access.topicsToStrengthen": { en: "Topics to strengthen", fr: "Sujets à renforcer" },
  "access.diagnosticDisclaimer": {
    en: "This preview is a study diagnostic, not a prediction of your official exam result.",
    fr: "Cet aperçu est un diagnostic d'étude, et non une prédiction de votre résultat à l'examen officiel.",
  },

  // Offer
  "access.unlockFullAccess": { en: "UNLOCK FULL ACCESS", fr: "DÉBLOQUER L'ACCÈS COMPLET" },
  "access.openingCheckout": { en: "Opening checkout…", fr: "Ouverture du paiement…" },
  "access.continueWithPass": {
    en: "Continue with 12-Month Exam Pass - {price} →",
    fr: "Continuer avec le forfait d'examen de 12 mois - {price} →",
  },
  "access.paymentTerms": {
    en: "One-time payment · 12 months of access from successful payment · No subscription",
    fr: "Paiement unique · 12 mois d'accès à compter du paiement réussi · Aucun abonnement",
  },
  "access.checkoutFailed": {
    en: "We could not start checkout. Please try again.",
    fr: "Impossible d'ouvrir le paiement. Veuillez réessayer.",
  },

  // Study-plan capture
  "access.planPrompt": {
    en: "Not ready today? Get your free study plan",
    fr: "Pas prêt aujourd'hui? Obtenez votre plan d'étude gratuit",
  },
  "access.planExplainer": {
    en: "We will email the topics to focus on first, based on the questions you just answered.",
    fr: "Nous vous enverrons par courriel les sujets à travailler en premier, d'après les questions auxquelles vous venez de répondre.",
  },
  // example.com is reserved by RFC 2606 and can never be registered; exemple.com
  // is a real domain, so only the local part is translated.
  "access.planEmailPlaceholder": { en: "you@example.com", fr: "vous@example.com" },
  "access.planPhonePlaceholder": {
    en: "Phone (optional, for exam reminders)",
    fr: "Téléphone (facultatif, pour les rappels d'examen)",
  },
  "access.planPhoneLabel": { en: "Phone number, optional", fr: "Numéro de téléphone, facultatif" },
  "access.planSending": { en: "Sending…", fr: "Envoi…" },
  "access.planSend": { en: "Send it", fr: "Envoyer" },
  "access.planOnItsWay": {
    en: "Your study plan is on its way",
    fr: "Votre plan d'étude est en route",
  },
  "access.planCheckInbox": {
    en: "Check your inbox for the topics to focus on first.",
    fr: "Consultez votre boîte de réception pour les sujets à travailler en premier.",
  },
  "access.planSendFailed": {
    en: "We could not send your plan. Please try again.",
    fr: "Impossible d'envoyer votre plan d'étude. Veuillez réessayer.",
  },
  "access.planEmailInvalid": {
    en: "Please enter a valid email address.",
    fr: "Veuillez saisir une adresse courriel valide.",
  },

  // Ways out of the gate
  "access.closeGate": { en: "Close preview gate", fr: "Fermer l'aperçu gratuit" },
  "access.tryAnotherFree": {
    en: "🔄 Try Another {count} Free Questions",
    fr: "🔄 Essayer {count} autres questions gratuites",
  },
  "access.viewAllCourses": {
    en: "📋 View All Courses & Pricing",
    fr: "📋 Voir tous les cours et les tarifs",
  },
  "access.backToHomepage": { en: "← Back to Homepage", fr: "← Retour à l'accueil" },
  "access.restoreAccess": {
    en: "🎫 Already purchased? Restore access →",
    fr: "🎫 Déjà acheté? Restaurer l'accès →",
  },

  // Error state
  "access.checkoutUnavailable": {
    en: "Checkout is temporarily unavailable for this course. Please choose the exact Exam Pass from the pricing page or contact support.",
    fr: "Le paiement est temporairement indisponible pour ce cours. Veuillez choisir le forfait d'examen exact à partir de la page des tarifs ou communiquer avec le soutien.",
  },
  "access.viewExamPasses": { en: "View Exam Passes →", fr: "Voir les forfaits d'examen →" },
} as const satisfies Record<string, Phrase>;

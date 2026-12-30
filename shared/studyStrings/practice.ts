/**
 * Practice-screen strings that sit around the question itself: the session
 * header, options, side panel, save notices, empty states, confidence toggle,
 * error report and study notes.
 *
 * English values are exactly what the screen rendered before, so an English
 * learner sees no change. French is Quebec French.
 */
import type { Phrase } from "./types";

export const PRACTICE_STRINGS = {
  // Session header
  "practice.questionNumber": { en: "Question {current}", fr: "Question nº {current}" },
  "practice.answerLetter": { en: "Correct answer · {letter}", fr: "Bonne réponse · {letter}" },
  "practice.yourChoice": { en: "You chose “{answer}”", fr: "Votre choix · « {answer} »" },
  "practice.completedScore": { en: "{correct} of {total} correct", fr: "{correct} bonnes réponses sur {total}" },
  "practice.unanswered": { en: "Unanswered · {count}", fr: "Sans réponse · {count}" },
  "practice.missedCount": { en: "Missed or unanswered · {count}", fr: "Erreurs ou sans réponse · {count}" },
  "practice.focusOn": { en: "Review next", fr: "À revoir" },
  "practice.feedback": { en: "Share feedback", fr: "Donner mon avis" },
  "practice.playGames": { en: "🎮 Play games", fr: "🎮 Jouer aux jeux" },
  "practice.sessionAria": { en: "Practice session", fr: "Séance de pratique" },
  "practice.statCorrect": { en: "correct", fr: "bonnes réponses" },
  "practice.statAccuracy": { en: "accuracy", fr: "de réussite" },
  "practice.progressAria": { en: "Session progress", fr: "Progression de la séance" },
  "practice.quickLinksAria": { en: "Quick ways to practise", fr: "Façons rapides de pratiquer" },
  "practice.quick10": { en: "⚡ Quick 10", fr: "⚡ 10 rapides" },
  "practice.retryMistakeOne": { en: "🔁 Retry {count} mistake", fr: "🔁 Reprendre {count} erreur" },
  "practice.retryMistakeMany": { en: "🔁 Retry {count} mistakes", fr: "🔁 Reprendre {count} erreurs" },
  // The count stops at 50, so from there it is a minimum, not a total.
  "practice.retryMistakeAtLeast": { en: "🔁 Retry mistakes ({count} or more)", fr: "🔁 Reprendre les erreurs ({count} ou plus)" },
  "practice.contentAria": { en: "Practice question and explanation", fr: "Question de pratique et explication" },
  "practice.loadingNext": { en: "Loading your next question…", fr: "Chargement de la prochaine question…" },
  "practice.confidencePrompt": { en: "Optional: how sure are you?", fr: "Facultatif : êtes-vous sûr de votre réponse?" },
  "practice.backToPrevious": { en: "← Back to previous answer", fr: "← Revenir à la réponse précédente" },
  "practice.nextQuestion": { en: "Next Question →", fr: "Question suivante →" },
  "practice.showSteps": { en: "Show worked solution", fr: "Afficher la solution détaillée" },
  "practice.hideSteps": { en: "Hide worked solution", fr: "Masquer la solution détaillée" },
  "practice.formulaSheet": { en: "📐 View formula sheet ↗", fr: "📐 Voir la feuille de formules ↗" },
  "practice.reportError": { en: "Report an error with this question", fr: "Signaler une erreur dans cette question" },
  "practice.feedbackCorrect": { en: "✓ Correct!", fr: "✓ Bonne réponse!" },
  "practice.feedbackIncorrect": { en: "✗ Incorrect", fr: "✗ Mauvaise réponse" },
  "practice.difficulty.easy": { en: "easy", fr: "facile" },
  "practice.difficulty.medium": { en: "medium", fr: "moyenne" },
  "practice.difficulty.hard": { en: "hard", fr: "difficile" },

  // End of session
  "practice.sessionComplete": { en: "Session Complete!", fr: "Séance terminée!" },
  "practice.shareGoogle": { en: "Share your experience on Google", fr: "Partagez votre expérience sur Google" },
  "practice.newSession": { en: "🔄 New Session", fr: "🔄 Nouvelle séance" },
  "practice.mockExam": { en: "📝 Mock Exam", fr: "📝 Examen blanc" },

  // Study notes
  "notes.title": { en: "📖 Study Notes", fr: "📖 Notes d'étude" },
  "notes.subtitle": { en: "Select a note topic to read its overview", fr: "Choisissez un sujet pour en lire l'aperçu" },
  "notes.none": {
    en: "Study notes are not available yet. Return to practice and try again shortly.",
    fr: "Les notes d'étude ne sont pas encore offertes. Retournez à la pratique et réessayez sous peu.",
  },
  "notes.noMatch": {
    en: "No direct notes match this practice topic. Choose any available note topic below.",
    fr: "Aucune note ne correspond directement à ce sujet. Choisissez un des sujets offerts ci-dessous.",
  },
  "notes.related": {
    en: "Related notes for {module}: choose a topic below.",
    fr: "Notes liées à {module} : choisissez un sujet ci-dessous.",
  },
  "notes.choose": {
    en: "Choose a note topic. You can switch topics at any time.",
    fr: "Choisissez un sujet. Vous pouvez changer de sujet en tout temps.",
  },
  "notes.topicsAria": { en: "Note topics", fr: "Sujets des notes" },
  "notes.relatedBadge": { en: "Related to practice topic", fr: "Lié au sujet de pratique" },

  // Practice options
  "options.title": { en: "Practice options", fr: "Options de pratique" },
  "options.allModules": { en: "All modules", fr: "Tous les modules" },
  "options.calcOnly": { en: "Calculations only", fr: "Calculs seulement" },

  // Session side panel
  "rail.title": { en: "This session", fr: "Cette séance" },
  "rail.empty": {
    en: "Answer a question and your topics will show up here.",
    fr: "Répondez à une question et vos sujets s'afficheront ici.",
  },
  "rail.barAria": { en: "{pct}% correct in {module}", fr: "{pct} % de bonnes réponses en {module}" },
  "rail.missedOne": {
    en: "{count} missed question waiting for a retry. Use Retry Mistakes in Practice options.",
    fr: "{count} question manquée à reprendre. Utilisez Reprendre les erreurs dans les options de pratique.",
  },
  "rail.missedMany": {
    en: "{count} missed questions waiting for a retry. Use Retry Mistakes in Practice options.",
    fr: "{count} questions manquées à reprendre. Utilisez Reprendre les erreurs dans les options de pratique.",
  },
  "rail.missedAtLeast": {
    en: "{count} or more missed questions waiting for a retry. Use Retry Mistakes in Practice options.",
    fr: "{count} questions manquées ou plus à reprendre. Utilisez Reprendre les erreurs dans les options de pratique.",
  },

  // Save notices
  // Guest answers are scored but never stored, so nothing can move to an account later.
  "save.guest": {
    en: "You are not signed in, so your answers are not saved. Sign in to save your future answers.",
    fr: "Vous n’êtes pas connecté : vos réponses ne sont pas enregistrées. Connectez-vous pour enregistrer vos prochaines réponses.",
  },
  "save.checking": {
    en: "Checking your account. Answers are not being saved yet.",
    fr: "Vérification de votre compte. Les réponses ne sont pas encore enregistrées.",
  },
  "save.storageNoRetry": {
    en: "Browser recovery storage is unavailable. No retry was sent.",
    fr: "Le stockage de récupération du navigateur est indisponible. Aucune nouvelle tentative n'a été envoyée.",
  },
  "save.dismissed": {
    en: "Local pending warning dismissed only. This did not save an answer or delete any server history.",
    fr: "Avertissement local retiré seulement. Aucune réponse n'a été enregistrée et aucun historique n'a été supprimé.",
  },
  "save.dismissFailed": {
    en: "Browser storage could not dismiss this local warning.",
    fr: "Le stockage du navigateur n'a pas pu retirer cet avertissement local.",
  },
  "save.storageUnavailable": {
    en: "Browser recovery storage is unavailable. Pending answers cannot be recovered here.",
    fr: "Le stockage de récupération du navigateur est indisponible. Les réponses en attente ne peuvent pas être récupérées ici.",
  },
  "save.noDurable": {
    en: "This answer has no durable recovery record; a later answer being saved does not confirm this one.",
    fr: "Cette réponse n'a pas de copie de récupération durable; l'enregistrement d'une réponse suivante ne confirme pas celle-ci.",
  },
  "save.pendingOne": {
    en: "{count} answer save awaiting confirmation, retained on this browser. Local score is not proof of saved progress. Nothing is retried automatically; the server rechecks your account, access and original receipt.",
    fr: "{count} réponse en attente de confirmation, conservée dans ce navigateur. Le résultat local ne prouve pas que vos progrès sont enregistrés. Rien n'est renvoyé automatiquement; le serveur revérifie votre compte, votre accès et l'accusé de réception d'origine.",
  },
  "save.pendingMany": {
    en: "{count} answer saves awaiting confirmation, retained on this browser. Local score is not proof of saved progress. Nothing is retried automatically; the server rechecks your account, access and original receipt.",
    fr: "{count} réponses en attente de confirmation, conservées dans ce navigateur. Le résultat local ne prouve pas que vos progrès sont enregistrés. Rien n'est renvoyé automatiquement; le serveur revérifie votre compte, votre accès et l'accusé de réception d'origine.",
  },
  "save.canResend": {
    en: "The original answer can be sent again with the same retry ID.",
    fr: "La réponse d'origine peut être renvoyée avec le même identifiant.",
  },
  "save.retry": { en: "Retry pending answer", fr: "Renvoyer la réponse en attente" },
  "save.dismiss": {
    en: "Dismiss local warning only (does not save)",
    fr: "Retirer l'avertissement local seulement (n'enregistre rien)",
  },

  // Loading, error and empty selection
  "status.loading": { en: "Loading practice questions…", fr: "Chargement des questions de pratique…" },
  "status.error": {
    en: "Questions could not be loaded. Please try again.",
    fr: "Les questions n'ont pas pu être chargées. Veuillez réessayer.",
  },
  "status.empty": {
    en: "No questions are available for this practice selection.",
    fr: "Aucune question n'est offerte pour cette sélection.",
  },
  "status.retry": { en: "Retry loading questions", fr: "Recharger les questions" },
  "status.answersRemainOne": {
    en: "Your {count} answer remains in this session.",
    fr: "Votre réponse ({count}) reste dans cette séance.",
  },
  "status.answersRemainMany": {
    en: "Your {count} answers remain in this session.",
    fr: "Vos {count} réponses restent dans cette séance.",
  },
  "status.chooseAnother": {
    en: "Choose another module or adjust your practice mode and difficulty below.",
    fr: "Choisissez un autre module ou ajustez le mode de pratique et la difficulté ci-dessous.",
  },
  "status.chooseAnotherCalc": {
    en: "Choose another module, turn off Calc Only, or adjust your practice mode and difficulty below.",
    fr: "Choisissez un autre module, désactivez Calculs seulement, ou ajustez le mode de pratique et la difficulté ci-dessous.",
  },
  "status.restartKeeps": { en: "Restarting keeps your current filters.", fr: "Recommencer conserve vos filtres actuels." },
  "status.restart": { en: "Restart this selection", fr: "Recommencer cette sélection" },
  "status.selectedModule": { en: "Selected module: {module}", fr: "Module choisi : {module}" },
  "status.filterAria": { en: "Filter questions by module", fr: "Filtrer les questions par module" },
  "status.calcOnly": { en: "Calc Only", fr: "Calculs seulement" },
  "status.calcOff": { en: "Turn off Calc Only", fr: "Désactiver Calculs seulement" },
  "status.settingsAria": { en: "Practice mode and settings", fr: "Mode de pratique et paramètres" },

  // Confidence toggle
  "confidence.label": { en: "Confidence (optional):", fr: "Confiance (facultatif) :" },
  "confidence.notSure": { en: "🤔 Not Sure", fr: "🤔 Pas sûr" },
  "confidence.sure": { en: "✓ Sure", fr: "✓ Sûr" },

  // Error report
  "report.type.wrong_answer": { en: "Wrong correct answer marked", fr: "La mauvaise réponse est indiquée comme bonne" },
  "report.type.wrong_calculation": { en: "Calculation error in explanation", fr: "Erreur de calcul dans l'explication" },
  "report.type.unclear_question": { en: "Question is unclear or ambiguous", fr: "La question est floue ou ambiguë" },
  "report.type.other": { en: "Other issue", fr: "Autre problème" },
  "report.failed": { en: "Failed to submit — please try again.", fr: "L'envoi a échoué. Veuillez réessayer." },
  "report.selectType": { en: "Please select an issue type.", fr: "Veuillez choisir un type de problème." },
  "report.thanks": { en: "Thanks for the report!", fr: "Merci pour le signalement!" },
  "report.thanksDetail": {
    en: "We'll review Q{id} and fix any errors. Your feedback helps keep the question bank accurate.",
    fr: "Nous allons vérifier la Q{id} et corriger toute erreur. Vos commentaires gardent la banque de questions exacte.",
  },
  "report.close": { en: "Close", fr: "Fermer" },
  "report.title": { en: "🚩 Report a Question Error", fr: "🚩 Signaler une erreur" },
  "report.issue": { en: "What's the issue?", fr: "Quel est le problème?" },
  "report.details": { en: "Additional details", fr: "Détails supplémentaires" },
  "report.optional": { en: "(optional)", fr: "(facultatif)" },
  "report.placeholder": {
    en: "e.g. The correct answer should be 1000 L/s because Q = V × A = 2 × 0.5 = 1 m³/s...",
    fr: "p. ex. La bonne réponse devrait être 1 000 L/s, car Q = V × A = 2 × 0,5 = 1 m³/s...",
  },
  "report.cancel": { en: "Cancel", fr: "Annuler" },
  "report.submitting": { en: "Submitting…", fr: "Envoi…" },
  "report.submit": { en: "Submit Report", fr: "Envoyer le signalement" },
} as const satisfies Record<string, Phrase>;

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
  // ── Inline Tutor shown beside a reviewed answer ────────────────────────────
  "mock.tutor.ask": { en: "Ask AI Tutor", fr: "Demander au tuteur IA" },
  "mock.tutor.close": { en: "Close AI Tutor", fr: "Fermer le tuteur IA" },
  "mock.tutor.label": { en: "AI TUTOR", fr: "TUTEUR IA" },
  "mock.tutor.closeButton": { en: "Close ×", fr: "Fermer ×" },
  "mock.tutor.thinking": { en: "Thinking…", fr: "Réflexion en cours…" },
  "mock.tutor.you": { en: "You:", fr: "Vous :" },
  "mock.tutor.placeholder": {
    en: "Ask a follow-up question…",
    fr: "Posez une question complémentaire…",
  },
  "mock.tutor.send": { en: "Send", fr: "Envoyer" },
  // Sent on first open and shown in the transcript as the learner's own turn.
  "mock.tutor.autoExplain": {
    en: "Explain why the correct answer is right and what I got wrong.",
    fr: "Expliquez pourquoi la bonne réponse est la bonne et où je me suis trompé.",
  },

  // ── Page metadata ─────────────────────────────────────────────────────────
  "mock.meta.description": {
    en: "{title} — {questions} questions, {hours}-hour timer, {percent}% pass threshold.",
    fr: "{title} — {questions} questions, chronomètre de {hours} heures, note de passage de {percent} %.",
  },

  // ── Stream select and intro ───────────────────────────────────────────────
  "mock.intro.summary": {
    en: "{questions} questions · {hours}-hour timer · {percent}% to pass",
    fr: "{questions} questions · chronomètre de {hours} heures · note de passage de {percent} %",
  },
  "mock.intro.chooseStream": {
    en: "Choose your stream to begin",
    fr: "Choisissez votre filière pour commencer",
  },
  "mock.intro.backTo": { en: "« Back to {label}", fr: "« Retour à {label}" },
  "mock.intro.yourProvince": { en: "YOUR PROVINCE", fr: "VOTRE PROVINCE" },
  "mock.intro.provinceNotice": {
    en: "📌 The question bank is currently optimised for Ontario. Province-specific content for {province} is coming soon.",
    fr: "📌 La banque de questions est actuellement optimisée pour l'Ontario. Le contenu propre à {province} arrivera bientôt.",
  },
  "mock.intro.statQuestions": { en: "Questions", fr: "Nombre de questions" },
  "mock.intro.statQuestionsValue": { en: "{count} MCQ", fr: "{count} à choix multiple" },
  "mock.intro.statTimeLimit": { en: "Time Limit", fr: "Durée allouée" },
  "mock.intro.statHour": { en: "{count} Hour", fr: "{count} heure" },
  "mock.intro.statHours": { en: "{count} Hours", fr: "{count} heures" },
  "mock.intro.statPassMark": { en: "Pass Mark", fr: "Note de passage" },
  "mock.intro.statModules": { en: "Modules", fr: "Domaines" },
  "mock.intro.statModulesValue": { en: "{count} Topics", fr: "{count} domaines" },
  "mock.intro.distribution": { en: "EXAM DISTRIBUTION", fr: "RÉPARTITION DE L'EXAMEN" },
  "mock.intro.preparing": { en: "Preparing exam…", fr: "Préparation de l'examen…" },
  "mock.intro.start": { en: "🚀 Start Exam", fr: "🚀 Commencer l'examen" },
  "mock.intro.startFailed": {
    en: "Could not start the exam. Please try again.",
    fr: "Impossible de démarrer l'examen. Veuillez réessayer.",
  },

  // ── Restored sessions ─────────────────────────────────────────────────────
  "mock.recovery.interrupted": {
    en: "We couldn't check the saved exam in this tab. The saved answers are unchanged and the original timer keeps running.",
    fr: "Impossible de vérifier l’examen enregistré dans cet onglet. Les réponses sont conservées et le chronomètre continue de tourner.",
  },
  "mock.recovery.retry": { en: "Retry recovery", fr: "Réessayer la récupération" },
  "mock.recovery.replace": {
    en: "Opening another exam may replace the answers saved in this tab. Continue?",
    fr: "Ouvrir un autre examen risque de remplacer les réponses enregistrées dans cet onglet. Continuer?",
  },
  "mock.recovery.legacy": {
    en: "Your previous answers are available for review. Start a new exam to save a new result.",
    fr: "Vos réponses précédentes peuvent être consultées. Commencez un nouvel examen pour enregistrer un nouveau résultat.",
  },
  "mock.recovery.restored": {
    en: "Your exam has been restored.",
    fr: "Votre examen a été rétabli.",
  },

  // ── Saving the result ─────────────────────────────────────────────────────
  "mock.save.saving": {
    en: "Saving your exam result…",
    fr: "Enregistrement de votre résultat d'examen…",
  },
  "mock.save.saved": { en: "Exam result saved.", fr: "Résultat d'examen enregistré." },
  "mock.save.previewComplete": {
    en: "Preview complete. Full mock exams are saved with an active course pass.",
    fr: "Aperçu terminé. Les examens de simulation complets sont enregistrés avec un accès actif au cours.",
  },
  "mock.save.guest": {
    en: "Your result is shown below. Sign in before your next exam to save results to your history.",
    fr: "Votre résultat s'affiche ci-dessous. Connectez-vous avant votre prochain examen pour enregistrer vos résultats dans votre historique.",
  },
  "mock.save.failed": {
    en: "Your result could not be saved.",
    fr: "Votre résultat n'a pas pu être enregistré.",
  },
  "mock.save.answersKept": {
    en: "Your answers are kept in this tab.",
    fr: "Vos réponses sont conservées dans cet onglet.",
  },
  "mock.save.retry": { en: "Retry saving result", fr: "Réessayer l'enregistrement du résultat" },

  // ── Supplemental activity recording ───────────────────────────────────────
  "mock.activity.resultsError": {
    en: "Some learning activity has not saved. Your exam result is separate.",
    fr: "Une partie de l'activité d'apprentissage n'a pas été enregistrée. Votre résultat d'examen est distinct.",
  },
  "mock.activity.activeError": {
    en: "Some learning activity has not saved. You can keep answering.",
    fr: "Une partie de l'activité d'apprentissage n'a pas été enregistrée. Vous pouvez continuer à répondre.",
  },
  "mock.activity.retry": {
    en: "Retry activity save",
    fr: "Réessayer l'enregistrement de l'activité",
  },

  // ── Results ───────────────────────────────────────────────────────────────
  "mock.results.unavailable": {
    en: "{count} question(s) became unavailable during your exam and counted as incorrect. The full {total}-question denominator is retained. Answer explanations below reflect the questions when your exam started.",
    fr: "{count} question(s) sont devenues indisponibles pendant votre examen et ont été comptées comme erronées. Le dénominateur complet de {total} questions est conservé. Les explications ci-dessous correspondent aux questions telles qu'elles étaient au début de votre examen.",
  },
  "mock.results.previewComplete": { en: "PREVIEW COMPLETE", fr: "APERÇU TERMINÉ" },
  "mock.results.passed": { en: "PASSED", fr: "RÉUSSI" },
  "mock.results.notYet": { en: "NOT YET", fr: "PAS ENCORE" },
  "mock.results.scoreSummary": {
    en: "{correct} / {total} scored questions correct · {detail}",
    fr: "{correct} / {total} questions notées réussies · {detail}",
  },
  "mock.results.previewDetail": {
    en: "Practice preview — not a full mock result",
    fr: "Aperçu d'entraînement — ce n'est pas un résultat d'examen complet",
  },
  "mock.results.passedDetail": {
    en: "You met the {percent}% pass threshold",
    fr: "Vous avez atteint la note de passage de {percent} %",
  },
  "mock.results.requiredDetail": {
    en: "{percent}% required to pass",
    fr: "Note de passage de {percent} % exigée",
  },
  "mock.results.unscoredExcluded": {
    en: "{count} unscored practice items are excluded from your result and readiness history.",
    fr: "{count} questions d'entraînement non notées sont exclues de votre résultat et de votre historique de préparation.",
  },
  "mock.results.retake": { en: "🔄 Retake Exam", fr: "🔄 Reprendre l'examen" },
  "mock.results.hideAnswers": { en: "Hide Answers", fr: "Masquer les réponses" },
  "mock.results.reviewAnswers": { en: "Review Answers", fr: "Revoir les réponses" },
  "mock.results.practiceMode": { en: "📝 Practice Mode", fr: "📝 Mode entraînement" },
  "mock.results.moduleBreakdown": {
    en: "📊 Module Breakdown (Weakest First)",
    fr: "📊 Résultats par domaine (les plus faibles d'abord)",
  },
  "mock.results.statCorrect": { en: "Correct", fr: "Réussies" },
  "mock.results.statIncorrect": { en: "Incorrect", fr: "Erronées" },
  "mock.results.statSkipped": { en: "Skipped", fr: "Omises" },
  "mock.results.statFlagged": { en: "Flagged", fr: "Marquées" },

  // ── Answer review ─────────────────────────────────────────────────────────
  "mock.review.heading": { en: "Question Review", fr: "Révision des questions" },
  "mock.review.unscoredItem": {
    en: "Unscored practice item — excluded from your score and readiness.",
    fr: "Question d'entraînement non notée — exclue de votre note et de votre état de préparation.",
  },
  "mock.review.unavailable": {
    en: "Answer review is unavailable because this question changed after your exam was finalized.",
    fr: "La révision des réponses n'est pas offerte parce que cette question a changé après la finalisation de votre examen.",
  },
  "mock.review.yourAnswer": { en: "Your answer:", fr: "Votre réponse :" },
  "mock.review.showExplanation": { en: "Show explanation", fr: "Afficher l'explication" },

  // ── Waiting for the server score ──────────────────────────────────────────
  "mock.finalizing.heading": { en: "Finalizing your result", fr: "Finalisation de votre résultat" },
  "mock.finalizing.answersRemain": {
    en: "Your answers remain in this tab.",
    fr: "Vos réponses demeurent dans cet onglet.",
  },
  "mock.finalizing.confirmNewExam": {
    en: "Start a new exam? Your current answers will be replaced only after a new exam starts.",
    fr: "Commencer un nouvel examen? Vos réponses actuelles ne seront remplacées qu'au démarrage du nouvel examen.",
  },
  "mock.finalizing.starting": { en: "Starting...", fr: "Démarrage..." },
  "mock.finalizing.startNew": { en: "Start a new exam", fr: "Commencer un nouvel examen" },
  "mock.finalizing.scoring": {
    en: "The server is scoring your complete signed exam. Answer keys are revealed only after scoring finishes.",
    fr: "Le serveur corrige votre examen signé au complet. Le corrigé n'est dévoilé qu'une fois la correction terminée.",
  },

  // ── Active exam ───────────────────────────────────────────────────────────
  "mock.active.confirmLeave": {
    en: "Leave this exam? Your progress is kept in this tab, and the exam timer will keep running.",
    fr: "Quitter cet examen? Votre progression est conservée dans cet onglet et le chronomètre continue de s'écouler.",
  },
  "mock.active.exit": { en: "← Exit", fr: "← Quitter" },
  "mock.active.answeredFlagged": {
    en: "{answered} answered · {flagged} flagged",
    fr: "{answered} répondues · {flagged} marquées",
  },
  "mock.active.confirmSubmit": {
    en: "Submit exam? You have answered {answered}/{total} questions.",
    fr: "Soumettre l'examen? Vous avez répondu à {answered}/{total} questions.",
  },
  "mock.active.submit": { en: "Submit ✓", fr: "Soumettre ✓" },
  "mock.active.answeredOfTotal": {
    en: "{answered} / {total} answered",
    fr: "{answered} / {total} répondues",
  },
  "mock.active.flaggedCount": { en: "🚩 {count} flagged", fr: "🚩 {count} marquées" },
  "mock.active.questionOfTotal": { en: "Q{current} of {total}", fr: "Q{current} sur {total}" },
  "mock.active.prev": { en: "« Prev", fr: "« Préc." },
  "mock.active.flagged": { en: "Flagged for review", fr: "Marquée pour révision" },
  "mock.active.flag": { en: "Flag for review", fr: "Marquer pour révision" },
  "mock.active.reportTitle": { en: "Report an error", fr: "Signaler une erreur" },
  "mock.active.report": { en: "Report question", fr: "Signaler la question" },
  "mock.active.submitExam": { en: "Submit Exam ✓", fr: "Soumettre l'examen ✓" },
  "mock.active.next": { en: "Next →", fr: "Suivante →" },

  // ── Question navigator ────────────────────────────────────────────────────
  "mock.nav.questionFlaggedAnswered": {
    en: "Question {number}, flagged, answered",
    fr: "Question {number}, marquée, répondue",
  },
  "mock.nav.questionFlaggedUnanswered": {
    en: "Question {number}, flagged, unanswered",
    fr: "Question {number}, marquée, sans réponse",
  },
  "mock.nav.questionAnswered": {
    en: "Question {number}, answered",
    fr: "Question {number}, répondue",
  },
  "mock.nav.questionUnanswered": {
    en: "Question {number}, unanswered",
    fr: "Question {number}, sans réponse",
  },
  "mock.nav.summary": {
    en: "Questions · {answered} of {total} answered",
    fr: "Questions · {answered} réponses sur {total}",
  },
  "mock.nav.legendAnswered": { en: "Answered", fr: "Répondues" },
  "mock.nav.legendFlagged": { en: "Flagged", fr: "Marquées" },
  "mock.nav.legendUnanswered": { en: "Unanswered", fr: "Sans réponse" },

  // ── Free-preview checkout gate ────────────────────────────────────────────
  "mock.gate.previewName": {
    en: "mock-exam questions",
    fr: "questions de l'examen de simulation",
  },
} as const satisfies Record<string, Phrase>;

/**
 * AI Tutor drawer strings.
 *
 * English values must be exactly what the screen rendered before the catalogue
 * existed, so an English learner sees no change. French is Quebec operator
 * French, matching the question banks and the ministry's guides, never a
 * word-for-word translation of the English.
 *
 * Only the drawer's own chrome lives here. The tutor's answers are written by
 * the server, which already answers a Quebec course in French, so nothing the
 * model produces is translated on the client.
 */
import type { Phrase } from "./types";

export const TUTOR_STRINGS = {
  // Header
  "tutor.panelLabel": { en: "AI Tutor", fr: "Tuteur IA" },
  "tutor.title": { en: "Echelon AI Tutor", fr: "Tuteur IA Echelon" },
  "tutor.subtitle": { en: "Always here to help", fr: "Toujours là pour vous aider" },
  "tutor.patternTitle": { en: "Pattern Analysis Mode", fr: "Mode analyse des tendances" },
  "tutor.patternSubtitle": {
    en: "Diagnosing your learning gap",
    fr: "Diagnostic de votre lacune d'apprentissage",
  },
  "tutor.patternBanner": {
    en: "🎯 I'm analysing your mistake patterns to find the root cause — not just the symptoms.",
    fr: "🎯 J'analyse vos erreurs récurrentes pour en trouver la cause profonde, pas seulement les symptômes.",
  },
  "tutor.closeLabel": { en: "Close AI Tutor", fr: "Fermer le tuteur IA" },
  "tutor.close": { en: "Close ×", fr: "Fermer ×" },

  "tutor.saveFailed": {
    en: "Your tutor session summary wasn’t saved.",
    fr: "Le résumé de votre séance de tutorat n’a pas été enregistré.",
  },
  "tutor.retrySave": { en: "Retry save", fr: "Réessayer" },
  "tutor.checkIdentity": { en: "Checking your tutor session…", fr: "Vérification de votre séance de tutorat…" },
  "tutor.identityError": {
    en: "We couldn’t verify your tutor session.",
    fr: "Impossible de vérifier votre séance de tutorat.",
  },

  // Context strip
  "tutor.currentQuestion": { en: "CURRENT QUESTION", fr: "QUESTION EN COURS" },
  "tutor.calcHint": {
    en: "Ask for a full solution to see the formula, units, substitution and a final check.",
    fr: "Demandez la solution complète pour voir la formule, les unités, la substitution et la vérification finale.",
  },

  // Transcript
  "tutor.conversationLabel": { en: "Tutor conversation", fr: "Conversation avec le tuteur" },
  "tutor.unlockFullAccess": { en: "Unlock full access", fr: "Débloquer l'accès complet" },
  "tutor.retry": { en: "🔄 Retry", fr: "🔄 Réessayer" },

  // Quick prompts
  "tutor.quickPromptsHeading": { en: "QUICK PROMPTS", fr: "QUESTIONS RAPIDES" },
  "tutor.quick.thoughtProcess": {
    en: "My thought process for these questions",
    fr: "Mon raisonnement pour ces questions",
  },
  "tutor.quick.missingConcept": {
    en: "What concept am I missing?",
    fr: "Quelle notion m'échappe?",
  },
  "tutor.quick.simplestExplanation": {
    en: "Give me the simplest explanation",
    fr: "Donnez-moi l'explication la plus simple",
  },
  "tutor.quick.workedExample": {
    en: "Show me a worked example from scratch",
    fr: "Montrez-moi un exemple résolu à partir de zéro",
  },
  "tutor.quick.fullCalculation": {
    en: "Show the full calculation: Given, Formula and why, Substitute, Answer and Check",
    fr: "Montrez le calcul complet : données, formule et justification, substitution, réponse et vérification",
  },
  "tutor.quick.whyWrong": {
    en: "Why exactly was I wrong?",
    fr: "Pourquoi exactement ai-je eu tort?",
  },
  "tutor.quick.similarQuestion": {
    en: "Give me a similar question",
    fr: "Donnez-moi une question semblable",
  },
  "tutor.quick.onTheJob": {
    en: "How does this apply on the job?",
    fr: "Comment cela s'applique-t-il sur le terrain?",
  },

  // Composer
  "tutor.askLabel": { en: "Ask the AI Tutor", fr: "Poser une question au tuteur IA" },
  "tutor.askPlaceholder": { en: "Ask anything...", fr: "Posez votre question..." },
  "tutor.send": { en: "Send", fr: "Envoyer" },

  // Opening turn. Written on the client from the learner's own attempt, so it
  // is drawer wording rather than model output and belongs in the catalogue.
  "tutor.intro.pattern": {
    en: "I've noticed you're getting {percent}% of **{module}** questions wrong — that's {wrong} out of {total}.\n\nThis tells me there's likely a core concept that isn't clicking yet, not just exam nerves. Let me figure out exactly where the confusion is.\n\nCan you tell me: when you see a **{module}** question, what's your thought process? Walk me through how you approach it.",
    fr: "J'ai remarqué que vous vous trompez dans {percent} % des questions sur **{module}**, soit {wrong} sur {total}.\n\nCela indique qu'une notion de base ne passe pas encore, et pas seulement le stress de l'examen. Voyons exactement où se situe la confusion.\n\nDites-moi : devant une question sur **{module}**, quel est votre raisonnement? Expliquez-moi votre démarche.",
  },
  "tutor.intro.generic": {
    en: "Hi! I'm your Echelon AI Tutor. I'm here to help you understand any topic. What would you like to work on?",
    fr: "Bonjour! Je suis votre tuteur IA Echelon. Je suis là pour vous aider à comprendre n'importe quel sujet. Sur quoi voulez-vous travailler?",
  },
  "tutor.intro.correct": {
    en: "✓ Correct! You selected **{selected}**.\n\nWould you like me to explain *why* this is right in more depth, or show you the step-by-step working so you can apply the same logic to harder questions?",
    fr: "✓ Bonne réponse! Vous avez choisi **{selected}**.\n\nVoulez-vous que j'explique plus en détail *pourquoi* c'est exact, ou que je vous montre la démarche étape par étape pour appliquer la même logique à des questions plus difficiles?",
  },
  "tutor.intro.incorrect": {
    en: "Let's work through this together.\n\nYou selected **{selected}** — {reason}\n\nThe correct answer is **{correct}**.\n\nWould you like me to walk through the solution step by step, or would you like me to explain the underlying concept first?",
    fr: "Reprenons cela ensemble.\n\nVous avez choisi **{selected}** — {reason}\n\nLa bonne réponse est **{correct}**.\n\nVoulez-vous que je présente la solution étape par étape, ou que j'explique d'abord la notion de base?",
  },
  "tutor.intro.electrician309a": {
    en: "Hi! I'm your Echelon AI Tutor, here to help you study for the Red Seal Construction Electrician exam.\n\nI can explain electrical concepts, walk through calculations, interpret the course diagrams, and help you understand *why* an answer is right or wrong.\n\nWhat would you like to work on?",
    fr: "Bonjour! Je suis votre tuteur IA Echelon, ici pour vous aider à préparer l'examen d'électricien en construction du Sceau rouge.\n\nJe peux expliquer les notions d'électricité, détailler les calculs, interpréter les schémas du cours et vous aider à comprendre *pourquoi* une réponse est bonne ou mauvaise.\n\nSur quoi voulez-vous travailler?",
  },
  "tutor.intro.texasElectrician": {
    en: "Hi! I'm your Echelon AI Tutor, here to help you study for the Texas Journeyman Electrician exam.\n\nI can explain electrical concepts, walk through calculations, help you find rules in your own 2026 code book, and show you *why* an answer is right or wrong.\n\nWhat would you like to work on?",
    fr: "Bonjour! Je suis votre tuteur IA Echelon, ici pour vous aider à préparer l'examen d'électricien compagnon du Texas.\n\nJe peux expliquer les notions d'électricité, détailler les calculs, vous aider à trouver les règles dans votre propre code de 2026 et vous montrer *pourquoi* une réponse est bonne ou mauvaise.\n\nSur quoi voulez-vous travailler?",
  },
  "tutor.intro.operator": {
    en: "Hi! I'm your Echelon AI Tutor. I'm here to help you master your {region} water and wastewater operator certification exam.\n\nI can explain concepts, walk through calculations step by step, and help you understand *why* answers are right or wrong.\n\nWhat would you like to work on?",
    fr: "Bonjour! Je suis votre tuteur IA Echelon. Je suis là pour vous aider à réussir votre examen de certification d'opérateur en eau potable et en eaux usées {region}.\n\nJe peux expliquer les notions, détailler les calculs étape par étape et vous aider à comprendre *pourquoi* une réponse est bonne ou mauvaise.\n\nSur quoi voulez-vous travailler?",
  },
  "tutor.region.us": { en: "US", fr: "des États-Unis" },
  "tutor.region.canadian": { en: "Canadian", fr: "du Canada" },

  // Fallbacks for a question whose options or wrong-answer note are missing.
  "tutor.fallback.yourSelection": { en: "your selection", fr: "votre choix" },
  "tutor.fallback.correctOption": { en: "the correct option", fr: "la bonne option" },
  "tutor.fallback.notQuiteRight": {
    en: "that's not quite right.",
    fr: "ce n'est pas tout à fait exact.",
  },
} as const satisfies Record<string, Phrase>;

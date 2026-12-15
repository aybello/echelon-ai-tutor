export interface PreviewDiagnostic {
  score: number;
  correct: number;
  total: number;
  label: "Strong start" | "Promising start" | "Focus areas identified" | "Très bon début" | "Début prometteur" | "Points à renforcer";
  weakTopics: string[];
  recommendation: string;
}

export function buildPreviewDiagnostic(
  history: Array<{ module?: string; correct?: boolean }>,
  questionsAnswered: number,
  locale: string = "en",
): PreviewDiagnostic {
  const completed = history.filter(entry => typeof entry.correct === "boolean");
  const total = completed.length || questionsAnswered;
  const correct = completed.filter(entry => entry.correct === true).length;
  const score = total > 0 ? Math.round((correct / total) * 100) : 0;
  const modules = new Map<string, { correct: number; total: number }>();

  for (const entry of completed) {
    const module = entry.module?.trim() || (locale === "fr" ? "Notions générales" : "General concepts");
    const current = modules.get(module) ?? { correct: 0, total: 0 };
    current.total += 1;
    if (entry.correct) current.correct += 1;
    modules.set(module, current);
  }

  const weakTopics = Array.from(modules.entries())
    .filter(([, value]) => value.correct < value.total)
    .sort(([, a], [, b]) =>
      (a.correct / a.total) - (b.correct / b.total) || b.total - a.total,
    )
    .slice(0, 3)
    .map(([module]) => module);

  const label = score >= 80
    ? "Strong start"
    : score >= 60
      ? "Promising start"
      : "Focus areas identified";
  const focus = weakTopics[0];
  const recommendation = focus
    ? `Start with ${focus}, then use targeted practice to strengthen the other missed topics.`
    : "Continue with mixed-topic practice and a timed mock exam to test consistency.";

  const translatedLabel = score >= 80 ? "Très bon début" : score >= 60 ? "Début prometteur" : "Points à renforcer";
  const translatedRecommendation = focus
    ? `Commencez par ${focus}, puis renforcez les autres notions manquées avec une pratique ciblée.`
    : "Poursuivez avec des questions variées et un examen de simulation chronométré pour vérifier votre régularité.";
  return { score, correct, total, label: locale === "fr" ? translatedLabel : label, weakTopics, recommendation: locale === "fr" ? translatedRecommendation : recommendation };
}

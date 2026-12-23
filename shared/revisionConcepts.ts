/** Specific phrases only. Question matching is shared by the worked example,
 * the mastery label and the SQL draw. Preserve the bank topic as a second
 * boundary, particularly for prompts outside these supported calculations. */
export const revisionConcepts = [
  { id: "overflow", en: "Surface overflow rate", fr: "Charge hydraulique superficielle", terms: ["surface overflow rate", "surface loading rate", "charge hydraulique superficielle", "taux de débordement superficiel"] },
  { id: "weir", en: "Weir loading", fr: "Charge au déversoir", terms: ["weir loading", "weir overflow rate", "charge au déversoir"] },
  { id: "detention", en: "Detention time", fr: "Temps de séjour", terms: ["detention time", "hydraulic retention time", "temps de séjour", "temps de rétention hydraulique"] },
  { id: "removal", en: "Removal efficiency", fr: "Rendement d’élimination", terms: ["removal efficiency", "percent removal", "percentage removal", "rendement d’élimination", "pourcentage d'élimination"] },
  { id: "velocity", en: "Pipe velocity", fr: "Vitesse en conduite", terms: ["pipe velocity", "velocity in a pipe", "velocity in the pipe", "vitesse dans la conduite", "vitesse dans une conduite"] },
  { id: "chlorine", en: "Chlorine demand", fr: "Demande en chlore", terms: ["chlorine demand", "demande en chlore"] },
  { id: "filtration", en: "Filtration rate", fr: "Vitesse de filtration", terms: ["filtration rate", "filter loading rate", "vitesse de filtration", "taux de filtration"] },
  { id: "svi", en: "Sludge volume index", fr: "Indice de boue", terms: ["sludge volume index", "calculate the svi", "indice de boue", "indice de mohlman"] },
] as const;
export type RevisionConcept = typeof revisionConcepts[number]["id"] | "topic";
export function revisionConcept(prompt: string) {
  const normalized = prompt.toLowerCase();
  return revisionConcepts.find(concept => concept.terms.some(term => normalized.includes(term)));
}

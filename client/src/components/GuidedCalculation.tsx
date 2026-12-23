import { useState } from "react";
import type { RevisionConcept } from "@shared/revisionConcepts";
import { revisionConcepts } from "@shared/revisionConcepts";
import { useStudyLocale } from "@/lib/studyLocale";

type Example = {
  prompt: [string, string];
  hint: [string, string];
  equation: string;
  unit: string;
  result: number;
};

// Intentionally independent of the issued question. These ungraded values
// illustrate the relationship, never the answer to a live assessment.
export const examples: Record<Exclude<RevisionConcept, "topic">, Example> = {
  overflow: {
    prompt: ["A clarifier treats 2,400 m³/d. Its surface is 120 m² and it is 3 m deep. Find the surface overflow rate.", "Un décanteur traite 2 400 m³/j. Sa surface mesure 120 m² et sa profondeur 3 m. Calculez la charge hydraulique superficielle."],
    hint: ["Divide flow by surface area. Depth affects volume but does not enter this rate.", "Divisez le débit par la surface. La profondeur influe sur le volume, mais elle n’intervient pas dans ce calcul."],
    equation: "2 400 ÷ 120 = 20", unit: "m³/(m²·d)", result: 20,
  },
  weir: {
    prompt: ["A basin sends 3,600 m³/d over a 30 m weir. Find the weir loading.", "Un bassin rejette 3 600 m³/j sur un déversoir de 30 m. Calculez la charge au déversoir."],
    hint: ["Divide the daily flow by the active weir length.", "Divisez le débit journalier par la longueur utile du déversoir."],
    equation: "3 600 ÷ 30 = 120", unit: "m³/(m·d)", result: 120,
  },
  detention: {
    prompt: ["Water flows through a 300 m³ basin at 50 m³/h. Find the theoretical detention time.", "L’eau traverse un bassin de 300 m³ à 50 m³/h. Calculez le temps de séjour théorique."],
    hint: ["Divide working volume by flow. The volume units cancel.", "Divisez le volume utile par le débit. Les unités de volume s’annulent."],
    equation: "300 ÷ 50 = 6", unit: "h", result: 6,
  },
  removal: {
    prompt: ["At equal inlet and outlet flows, suspended solids fall from 200 to 30 mg/L. What percentage was removed?", "À débits égaux, les matières en suspension passent de 200 à 30 mg/L. Quel pourcentage a été éliminé?"],
    hint: ["Divide the drop in concentration by the inlet concentration, then multiply by 100.", "Divisez la baisse de concentration par la concentration à l’entrée et multipliez par 100."],
    equation: "(200 − 30) ÷ 200 × 100 = 85", unit: "%", result: 85,
  },
  velocity: {
    prompt: ["A full pipe carries 0.3 m³/s through a cross-section of 0.15 m². Find the mean velocity.", "Une conduite pleine transporte 0,3 m³/s dans une section de 0,15 m². Calculez la vitesse moyenne."],
    hint: ["Divide flow by the cross-sectional area perpendicular to the flow.", "Divisez le débit par l’aire de la section transversale."],
    equation: "0.3 ÷ 0.15 = 2", unit: "m/s", result: 2,
  },
  chlorine: {
    prompt: ["A sample initially without chlorine receives 3 mg/L. The total residual after contact is 1 mg/L. Find the demand.", "Un échantillon initialement sans chlore reçoit 3 mg/L. Le résiduel total après contact vaut 1 mg/L. Calculez la demande."],
    hint: ["Subtract the measured total residual from the applied dose.", "Soustrayez le résiduel total mesuré de la dose appliquée."],
    equation: "3 − 1 = 2", unit: "mg/L", result: 2,
  },
  filtration: {
    prompt: ["Two 20 m² filters share 200 m³/h equally. Find the filtration rate.", "Deux filtres de 20 m² se partagent également 200 m³/h. Calculez la vitesse de filtration."],
    hint: ["Divide total flow by the sum of the active filter areas.", "Divisez le débit total par la somme des surfaces filtrantes en service."],
    equation: "200 ÷ (2 × 20) = 5", unit: "m/h", result: 5,
  },
  svi: {
    prompt: ["After 30 minutes the settled volume is 300 mL/L. Mixed liquor suspended solids are 3,000 mg/L. Find the sludge volume index.", "Après 30 minutes, le volume décanté est de 300 mL/L. Les matières en suspension de la liqueur mixte sont à 3 000 mg/L. Calculez l’indice de boue."],
    hint: ["Convert mixed liquor suspended solids to g/L, then divide the settled volume per litre by that concentration.", "Convertissez la concentration des matières en suspension en g/L, puis divisez le volume décanté par litre par cette concentration."],
    equation: "300 ÷ (3 000 ÷ 1 000) = 100", unit: "mL/g", result: 100,
  },
};

export default function GuidedCalculation({ concept }: { concept: typeof revisionConcepts[number] }) {
  const locale = useStudyLocale();
  const i = locale === "fr" ? 1 : 0;
  const [entry, setEntry] = useState("");
  const [checked, setChecked] = useState(false);
  const example = examples[concept.id];
  const correct = Number(entry.trim().replace(",", ".")) === example.result;
  return <details className="my-3 rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-slate-900">
    <summary className="cursor-pointer font-bold">{i ? "Exemple guidé" : "Guided example"} · {concept[locale]}</summary>
    <p className="mt-3">{example.prompt[i]}</p>
    <p className="my-2 text-blue-900">{example.hint[i]}</p>
    <form className="flex flex-wrap items-end gap-2" onSubmit={e => { e.preventDefault(); setChecked(true); }}>
      <label className="grid gap-2 font-semibold">
        {i ? "Votre résultat" : "Your result"} ({example.unit})
        <input className="min-h-11 w-32 rounded-lg border border-blue-300 bg-white px-3 text-slate-900"
          inputMode="decimal" maxLength={20} value={entry} onChange={e => { setEntry(e.target.value); setChecked(false); }} />
      </label>
      <button type="submit" disabled={!entry.trim()} className="min-h-11 rounded-lg bg-blue-800 px-4 font-semibold text-white disabled:opacity-60">{i ? "Vérifier" : "Check"}</button>
    </form>
    <div role="status" className="mt-2 font-semibold">{checked && (correct
      ? (i ? "Exact. " : "Correct. ") + example.equation + " " + example.unit
      : (i ? "Reprenez les unités ou affichez la solution." : "Check your units or reveal the solution."))}</div>
    <details><summary className="cursor-pointer py-2 text-blue-900 underline">{i ? "Afficher le calcul" : "Show calculation"}</summary>
      {example.equation} {example.unit}
    </details>
    <small>{i ? "Cet exercice ne change pas votre note." : "This example does not affect your score."}</small>
  </details>;
}

/**
 * French display text for labels that come from shared pricing and course
 * tables (regions, streams, course names, volume bands). The shared tables
 * stay in English because the server, receipts and analytics use them; the
 * page shows the French wording when the site language is French.
 */
import { currentSiteLanguage } from "@/lib/siteLanguage";

const EXACT: Record<string, string> = {
  "Ontario (MOECP / OWWCO)": "Ontario (MEPP / OWWCO)",
  "Western Canada (WPI)": "Ouest canadien (WPI)",
  "Nova Scotia (NSECC)": "Nouvelle-Écosse (NSECC)",
  "United States": "États-Unis",
  "All Streams": "Tous les volets",
  "Water Distribution and Supply": "Distribution et approvisionnement en eau",
  "Water distribution and supply, entry level through Class 4": "Distribution et approvisionnement en eau, du niveau d'entrée à la classe 4",
  "Water distribution, Class I through Class III": "Distribution de l'eau, classes I à III",
  "Wastewater collection, Class I through Class III": "Collecte des eaux usées, classes I à III",
  "All four streams, every Nova Scotia certified level": "Les quatre volets, tous les niveaux certifiés en Nouvelle-Écosse",
  "Water treatment, entry level through Class 4": "Traitement de l'eau potable, du niveau d'entrée à la classe 4",
  "Wastewater treatment, entry level through Class 4": "Traitement des eaux usées, du niveau d'entrée à la classe 4",
  "Water distribution, entry level through Class 4": "Distribution de l'eau, du niveau d'entrée à la classe 4",
  "Wastewater collection, entry level through Class 4": "Collecte des eaux usées, du niveau d'entrée à la classe 4",
  "All four streams, every released level": "Les quatre volets, tous les niveaux offerts",
  "OIT Water": "OIT eau potable",
  "OIT Wastewater": "OIT eaux usées",
  "Water Quality Analyst": "Analyste de la qualité de l'eau",
};

// Longest first so "Water Distribution and Supply" wins over "Water Distribution".
const STREAMS: Array<[string, string]> = [
  ["Water Distribution and Supply", "Distribution et approvisionnement en eau"],
  ["Wastewater Treatment", "Traitement des eaux usées"],
  ["Wastewater Collection", "Collecte des eaux usées"],
  ["Water Distribution", "Distribution de l'eau"],
  ["Water Treatment", "Traitement de l'eau potable"],
];

/** The French form of a shared English label, or the label itself in English. */
export function frLabel(english: string): string {
  if (currentSiteLanguage() !== "fr") return english;
  return frenchLabel(english);
}

/** Exposed for tests: always returns the French form. */
export function frenchLabel(english: string): string {
  if (EXACT[english]) return EXACT[english];
  const band = /^(\d+)(?:-(\d+)|\+) licences$/.exec(english);
  if (band) return band[2] ? `${band[1]} à ${band[2]} licences` : `${band[1]} licences et plus`;
  const course = /^(WPI )?Class (\d) (.+)$/.exec(english);
  if (course) {
    const stream = STREAMS.find(([en]) => en === course[3]);
    if (stream) return `${course[1] ?? ""}Classe ${course[2]} - ${stream[1]}`;
  }
  const stream = STREAMS.find(([en]) => en === english);
  return stream ? stream[1] : english;
}

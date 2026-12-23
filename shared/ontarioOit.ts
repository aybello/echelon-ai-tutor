// Practice settings belong to Echelon. Ontario's official modular exam has a separate format.
export const OIT_MOCK = {
  oit: { count: 100, duration: 3 * 3600 },
  "oit-ww": { count: 50, duration: 3600 },
} as const;

export function oitMockDescription(key: keyof typeof OIT_MOCK, language: "en" | "fr" = "en") {
  const { count, duration } = OIT_MOCK[key];
  const hours = duration / 3600;
  if (language === "fr") {
    return `Examen blanc en ${key === "oit" ? "eau potable" : "eaux usées"} de ${count} questions en ${hours} heure${hours === 1 ? "" : "s"}`;
  }
  return `${key === "oit" ? "Water" : "Wastewater"} mock: ${count} questions · ${hours} hour${hours === 1 ? "" : "s"}`;
}

export const OWWCO_OIT_URL = "https://owwco.ca/operators/#gettingcertificate";
export const OIT_FORMAT = {
  en: {
    question: "How do Echelon’s OIT mock exams compare with Ontario’s exam?",
    official: "Ontario’s official OIT exam lasts three hours. It includes 40 general questions and one to four modules of your choice covering water treatment, water distribution and supply, wastewater treatment or wastewater collection. OWWCO reports one mark for the whole exam.",
  },
  fr: {
    question: "En quoi les examens blancs d’Echelon diffèrent-ils de l’examen ontarien d’exploitant en formation?",
    official: "L’examen officiel de l’Ontario dure trois heures. Il comprend 40 questions générales et un à quatre modules au choix sur le traitement de l’eau, la distribution et l’approvisionnement en eau, le traitement des eaux usées ou la collecte des eaux usées. L’OWWCO attribue une seule note pour l’ensemble de l’examen.",
  },
} as const;

export function oitPracticeSummary(language: "en" | "fr" = "en") {
  const intro = language === "fr" ? "Echelon propose deux formats de pratique." : "Echelon offers two practice formats.";
  return `${intro} ${oitMockDescription("oit", language)}. ${oitMockDescription("oit-ww", language)}.`;
}

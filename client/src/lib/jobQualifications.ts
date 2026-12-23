import { courseProvinceHref } from "@shared/funnelNavigation";
import { NOVA_SCOTIA_EXAM_GUIDANCE_URL } from "@shared/novaScotiaPreparation";
import { getActiveIndividualProductByKey } from "@shared/products";
import { PROVINCES } from "./careerDataProvinces";
import { getFinderCourses } from "./courseFinder";

type Priority = "required" | "preferred" | "confirm";
type Kind = "certificate" | "experience" | "education";
type Requirement = { text: string; priority: Priority; kind: Kind };
export type Answer = "yes" | "no" | "check";

const required = /\b(?:required|mandatory|must|shall|minimum|essential|obligatoire|exig[eé]|requis)/i;
const preferred = /\b(?:preferred|preferable|desir(?:ed|able)|asset|advantage|ideally|atout|souhait[eé]|pr[eé]f[eé]r[eé])/i;
const conditional = /\b(?:not|no|without|unless|either|or|equivalent|may|eligible|eligibility|within|willing|obtain|after hiring|after hire|upon hiring|ability to|towards?|working on|conditional|optional|if|ou|pas|aucun|délai|équivalent)\b|\//i;
const streamPatterns = [
  ["wastewater-treatment", /\b(?:waste[ -]?water treatment|sewage treatment|traitement des eaux us[eé]es)\b/i],
  ["wastewater-collection", /\b(?:waste[ -]?water collection|sewage collection|collecte des eaux us[eé]es)\b/i],
  ["water-treatment", /\b(?:drinking )?water treatment\b|\btraitement de l['’]eau potable\b/i],
  ["water-distribution", /\b(?:drinking )?water distribution\b|\bdistribution (?:et approvisionnement )?de l['’]eau potable\b/i],
  ["water-quality", /\b(?:water quality analyst|WQA|analyste de la qualit[eé] de l['’]eau)\b/i],
] as const;
const trainee = /\b(?:oit|operator[ -]in[ -]training|op[eé]rateur en formation)\b/i;
const classLevel = /\b(?:class(?:e)?|level|niveau)\s*[-:]?\s*(iv|iii|ii|i|[1-4])\b/gi;
const credential = /\b(?:certificat(?:e|ion|s)?|licen[cs]e|licen[cs]ed|certified|permis|accr[eé]ditation)\b/i;

export function postingProvince(value?: string | null) {
  const region = value?.trim().toUpperCase();
  const province = PROVINCES.find(place => place.abbr === region);
  if (province) return { code: province.abbr, id: province.id, authority: province.certificationUrl, levels: province.levels };
  if (region === "NS") return { code: "NS", id: "ns", authority: NOVA_SCOTIA_EXAM_GUIDANCE_URL, levels: [] };
  return null;
}

// Suggestions always carry the actual source text. No licence level is
// inferred from a job title, employer, facility class or years of experience.
export function postingRequirements(description: string | null) {
  const found: Requirement[] = [];
  const seen = new Set<string>();
  let heading: Priority | undefined;
  const content = (description ?? "").slice(0, 16000);
  for (const part of content.split(/[\r\n•●▪;]+|(?<=[.!?])\s+/)) {
    const text = part.replace(/^\s*[-*–—]\s*/, "").trim();
    if (!text || seen.has(text)) continue;
    if (/^(?:required qualifications|requirements|mandatory qualifications|exigences|qualifications requises)\s*:?$/i.test(text)) { heading = "required"; continue; }
    if (/^(?:preferred qualifications|assets|qualifications souhaitées|atouts)\s*:?$/i.test(text)) { heading = "preferred"; continue; }
    if (text.endsWith(":") || /^(?:responsibilities|duties|benefits|qualifications|how to apply)$/i.test(text)) {
      heading = undefined;
      continue;
    }
    const education = /\b(?:grade 12|high school|secondary school|degree|dipl[oô]m[ae]|university|college|secondaire|baccalaur[eé]at)\b/i.test(text);
    const experience = /\b(?:exp[eé]rience|(?:one|two|three|four|five|six|\d+)\s+(?:years?|months?|années?|ans|mois))\b/i.test(text);
    const certificate = trainee.test(text) || streamPatterns[4][1].test(text) || !!text.match(classLevel)
      || (credential.test(text) && /\b(?:operator|water|wastewater|eau|eaux)\b/i.test(text));
    if (!(education || experience || certificate)) continue;
    const mandatory = required.test(text), ideal = preferred.test(text);
    const priority = text.length > 340 || conditional.test(text) || (mandatory && ideal)
      ? "confirm" : mandatory ? "required" : ideal ? "preferred" : heading ?? "confirm";
    seen.add(text);
    found.push({ text, priority, kind: certificate ? "certificate" : education ? "education" : "experience" });
  }
  return {items: found.slice(0, 12), truncated: found.length > 12 || (description?.length ?? 0) > content.length};
}

export function qualificationPath(item: Requirement, region: string | null) {
  const province = postingProvince(region);
  if (!province || item.kind !== "certificate" || item.priority === "confirm") return null;
  const text = item.text.replace(/waste[ -]water/gi,"wastewater");
  if (/\b(?:driver|driving|vehicle|permis de conduire|plant|facility|station|usine|systems?|experience|expérience|grade 12|diploma|class [a-hj-z])\b/i.test(text)) return null;
  // Never silently use the local program when another jurisdiction is named.
  const jurisdictions = PROVINCES.filter(place => text.toLowerCase().includes(place.name.toLowerCase()));
  if (jurisdictions.some(place => place.id !== province.id) ||
    (/\b(?:OWWCO|MECP)\b/i.test(text) && province.id !== "on") ||
    (/\bEOCP\b/i.test(text) && province.id !== "bc")) return null;
  if (/\b(?:qu[eé]bec|new brunswick|newfoundland|labrador|prince edward island)\b/i.test(text) ||
    (/\bnova scotia\b/i.test(text) && province.id !== "ns")) return null;
  const programs = streamPatterns.filter(([,pattern]) => pattern.test(text));
  if (programs.length !== 1) return null;
  const [stream] = programs[0];
  const levels = Array.from(text.matchAll(classLevel));
  const wqa = stream === "water-quality", oit = trainee.test(text);
  if (levels.length + Number(oit) + Number(wqa) !== 1 || (!oit && !wqa && !credential.test(text))) return null;
  if (/\b(?:treatment|collection|distribution)\s+and\s+(?:treatment|collection|distribution)\b/i.test(text)) return null;
  const code = levels[0]?.[1].toUpperCase();
  const grade = code ? (Number(code) || ["","I","II","III","IV"].indexOf(code)) : 0;
  const track = wqa ? "wqa" : stream.startsWith("wastewater") ? "wastewater" : "water";
  const level = province.levels.find(option => option.tracks.includes(track) &&
    (oit ? option.id === "oit" : wqa ? option.id === "wqa" : [`class${grade}`, `level${grade}`].includes(option.id)));
  const courses = getFinderCourses(province.id,stream).filter(course =>
    (wqa ? course.courseKey === "wqa" : course.classLevel === grade && (oit ? course.track === "oit" : course.track === stream))
      && getActiveIndividualProductByKey(course.courseKey));
  const course = courses.length === 1 ? courses[0] : undefined;
  const map = level ? "/career?" + new URLSearchParams({province:province.id,track,level:level.id}) : null;
  if (!map && !course) return null;
  return {map, course:course ? {
    title: course.displayName, key:course.courseKey,
    href:courseProvinceHref(course.quizPath,course.courseKey,province.code),
  } : null};
}

export function pendingQualifications(items: Requirement[], answers: Record<number, Answer>) {
  const required: number[] = [], preferred: number[] = [], confirm: number[] = [];
  items.forEach(({priority}, index) => {
    const answer = answers[index];
    if (priority === "confirm" || !answer || answer === "check") confirm.push(index);
    else if (answer === "no") (priority === "required" ? required : preferred).push(index);
  });
  return {required, preferred, confirm};
}

export function jobsProvince(search: string) {
  const picks = new URLSearchParams(search).getAll("province");
  if (picks.length !== 1) return null;
  return PROVINCES.find(p => p.abbr === picks[0].toUpperCase())?.abbr ?? null;
}

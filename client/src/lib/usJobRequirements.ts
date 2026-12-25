import { usStateIdentity } from "@shared/usStateNames";
import { US_STREAMS } from "@shared/usExamRouting";

export type Timing = "now" | "preferred" | "later" | "confirm";
export type USRequirement = { text: string; timing: Timing };
export const excerptLimit = 16_000;
const resultLimit = 12;

const credential = /\b(?:certificat(?:ion|e)s?|certified|licen[cs](?:es?|ed|ing)|endorsements?|CDL|OIT|operator[ -]in[ -]training|T[1-5]|D[1-5])\b/i;
const background = /\b(?:high school|GED|diploma|degree|credits?|college|education|experience|training hours|apprenticeship|(?:one|two|three|four|five|\d+)\+? years? (?:in|operating|working))\b/i;
const mandatory = /\b(?:required|mandatory|shall|must|minimum|requires?)\b/i;
const preferred = /\b(?:prefer(?:red|able)?|desir(?:ed|able)|ideally|a plus|an asset)\b/i;
const afterHire = /\b(?:(?:after|following|from|(?:days?|weeks?|months?|years?) of) (?:the |your )?(?:date of )?(?:hire|hiring|employment|appointment|start date|employment start date)|post[- ]hire)\b/i;
const atHire = /\b(?:(?:at|upon|by|before|prior to) (?:the )?(?:time of |date of )?(?:applying|application|hire|hiring|employment|appointment|start date)|on (?:day one|the first day)|to apply|required now)\b/i;
const possession = /\bmust (?:already |currently )?(?:hold|have|possess|be licensed|be certified)\b/i;
const acquisition = /\b(?:obtain(?:ed|ing)?|acquired?|earn(?:ed)?|completed?|secured?|achieved?|attain(?:ed)?|received?)\b/i;
const ambiguous = /\b(?:not|no|without|unless|either|or|equivalen(?:t|cy)|if|except|waiv\w*|instead|optional|in lieu|eligib\w*|conditional|alternative|may be)\b|\//i;

// Keep the original wording. In particular a deadline with no stated starting
// point, a choice of credentials or a mixed sentence needs human confirmation.
function timingFor(text: string, heading?: Timing): Timing {
  const ideal = preferred.test(text);
  const must = mandatory.test(text);
  const later = afterHire.test(text) || heading === "later";
  const now = atHire.test(text) || heading === "now";
  if (text.length > 400 || ambiguous.test(text) || (ideal && must)) return "confirm";
  if (later) {
    if (ideal || heading === "preferred" || now || /\b(?:already|currently|renew\w*|maintain)\b/i.test(text)) return "confirm";
    return credential.test(text) && (acquisition.test(text) || must || heading === "later") ? "later" : "confirm";
  }
  if (/\b(?:within|during|after|deadline|probation\w*|months? from)\b/i.test(text)) return "confirm";
  if (ideal) return "preferred";
  if (heading === "preferred") return must ? "confirm" : "preferred";
  if (now && (must || heading === "now")) return "now";
  // An unspecified "required" may be required by a later date.
  return possession.test(text) && !acquisition.test(text) ? "now" : "confirm";
}

/** Local-only reading aid for a qualifications excerpt, never an eligibility decision. */
export function usJobRequirements(excerpt: string) {
  const items: USRequirement[] = [];
  if (excerpt.length > excerptLimit) return { items, truncated: true };
  const seen = new Set<string>();
  let heading: Timing | undefined;
  for (const raw of excerpt.split(/[\r\n•●▪;]+|(?<=[.!?])\s+/)) {
    const text = raw.replace(/^\s*[-*–—]\s*/, "").trim();
    if (!text) continue;
    if (/^(?:required (?:at|upon) hire|required (?:to apply|at application)|at (?:hire|application)|required now)\s*:?$/i.test(text)) {
      heading = "now";
      continue;
    }
    if (/^(?:preferred|desired)(?: qualifications| credentials| requirements)?\s*:?$/i.test(text)) {
      heading = "preferred";
      continue;
    }
    if (/^(?:(?:required|to obtain) )?after hire\s*:?$/i.test(text)) {
      heading = "later";
      continue;
    }
    if (text.endsWith(":") || /^(?:responsibilities|duties|benefits|(?:minimum |required )?qualifications|requirements|how to apply)$/i.test(text)) {
      heading = undefined;
      continue;
    }
    if (!credential.test(text) && !background.test(text)) continue;
    const timing = timingFor(text, heading);
    const key = timing + " " + text.toLowerCase();
    if (seen.has(key)) continue;
    if (items.length === resultLimit) return { items, truncated: true };
    seen.add(key);
    items.push({ text, timing });
  }
  return { items, truncated: false };
}

// Build the reference from public location and stream fields alone. Pasted
// text, job titles and grade numbers cannot select a license or paid course.
export function usJobExamReference(stateCode?: string, streamKey?: string | null) {
  const state = usStateIdentity(stateCode);
  const stream = US_STREAMS.find(item => item.key === streamKey);
  const path = state ? "/us/states/" + state.slug : "/us/states";
  return {
    href: path + (stream ? "?stream=" + stream.key : "") + (state ? "#exam-details" : ""),
    state: state?.name, stream: stream?.label,
  };
}

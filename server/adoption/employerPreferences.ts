import { createHash } from "node:crypto";
import { z } from "zod";
import { employerRegions } from "../../shared/employerRegions";

const digest = (value: string) => createHash("sha256").update(value).digest("hex");

// Pseudonymous identifier for a normalized verified email. Never return it via tRPC.
export const accountKey = (email: string) => digest("employer:v1:" + email);
// An editor opened before a cookie switch must never save answers for the new user.
// This is a stale-page check only. Authentication is entirely server-side.
export const editorKey = (key: string) => digest("employer-editor:" + key);

const employer = z.string().max(240).transform(name => name.normalize("NFKC").trim().replace(/ +/g, " "))
  .pipe(z.string().min(2).max(120)
    .regex(/^[\p{L}\p{M}\p{N} &().,'’/\-]+$/u)
    .regex(/\p{L}/u)
    .refine(value => !/www\.|\w+\.(?:ca|com|org|gov|us|net)\b|(?:\d[ .()-]*){7}/i.test(value)));

export const preferenceInput = z.union([
  z.object({
    situation: z.literal("employed"), consent: z.literal(true), employer,
    region: z.string().refine(code => employerRegions.has(code)),
    teamsInterest: z.boolean(), ambassador: z.boolean(),
  }).strict(),
  z.object({
    situation: z.enum(["student", "seeking", "independent"]), consent: z.literal(true), ambassador: z.boolean(),
  }).strict(),
  z.object({ situation: z.literal("skip"), ambassador: z.boolean() }).strict(),
]);

// Only collapse formatting differences. Keep distinct branches, jurisdictions,
// legal suffixes, accents and numbers separate rather than guessing an affiliation.
function normalizedEmployer(name: string) {
  return name.normalize("NFKC").toLowerCase().replace(/[.,'’]/g, "").replace(/[\s-]+/g, " ").trim();
}

export function preferenceValues(input: z.infer<typeof preferenceInput>, now: Date) {
  const employment = input.situation === "employed" ? input : null;
  return {
    situation: input.situation,
    employer: employment?.employer ?? null,
    region: employment?.region ?? null,
    employerKey: employment ? digest(employment.region + ":" + normalizedEmployer(employment.employer)) : null,
    teamsInterest: employment?.teamsInterest ?? false,
    ambassador: input.ambassador,
    consentedAt: input.situation !== "skip" || input.ambassador ? now : null,
    updatedAt: now,
  };
}

export const minimumGroup = 3;
export type EmployerTotals = {
  employer: string | null; region: string | null; operators: number;
  paid: number; interested: number; ambassadors: number;
};

function teamRegion(region: string) {
  if (region === "CA-ON") return "ontario";
  if (region === "CA-NS") return "nova-scotia";
  if (region.startsWith("US-")) return "united-states";
  return "western";
}

// Teams uses broad exam regions, so these are name matches, never verified
// company links. Learners have no access to this report or its lookup set.
export function employerSummary(rows: EmployerTotals[], activeTeams: { name: string; province: string }[]) {
  const teams = new Set(activeTeams.map(org => org.province + ":" + normalizedEmployer(org.name)));
  const protect = (count: number) => count >= minimumGroup ? count : null;
  return rows.flatMap(row => {
    if (!row.employer || !row.region || row.operators < minimumGroup) return [];
    return [{
      employer: row.employer, region: row.region, operators: row.operators,
      paid: protect(row.paid), interested: protect(row.interested), ambassadors: protect(row.ambassadors),
      teamNameMatch: teams.has(teamRegion(row.region) + ":" + normalizedEmployer(row.employer)),
    }];
  });
}

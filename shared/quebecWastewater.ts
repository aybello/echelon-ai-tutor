/** Draft practice formats only. This module grants neither registration nor access.
 * Keep question content, answer keys and the eventual issued form on the server. */
import ow1 from "../content/qc-banks/ow1/practice-profiles.json" with { type: "json" };
import ow2 from "../content/qc-banks/ow2/practice-profiles.json" with { type: "json" };

export type QuebecWastewaterProfileId = "acces" | "initial" | "rehaussement";

type Domain = {
  name: string;
  approximatePercent: number;
  modules: string[];
  topics?: Record<string, string[]>;
};

function draftBank<K extends "qc-ow1" | "qc-ow2", B extends string>(
  courseKey: K, bankKey: B, certificate: "OW-1" | "OW-2", label: string, spec: typeof ow1 | typeof ow2,
) {
  if (spec.bankKey !== bankKey || spec.status !== "unreviewed-local-only" || spec.language !== "fr-CA") {
    throw new Error("Invalid Québec wastewater draft");
  }
  const domains = spec.domains.map(({ name, approximatePercent, modules, topics }: Domain) => Object.freeze({
    name, approximatePercent, modules: Object.freeze([...modules]),
    topics: Object.freeze(Object.fromEntries(Object.entries(topics ?? {}).map(([key, list]) =>
      [key, Object.freeze([...list])] as const))),
  }));
  const allowed: QuebecWastewaterProfileId[] = [courseKey === "qc-ow1" ? "acces" : "initial", "rehaussement"];
  if (spec.profiles.length !== allowed.length) throw new Error("Unexpected Québec wastewater profile count");
  const profiles = allowed.map(id => {
    const profile = spec.profiles.find(p => p.id === id);
    if (!profile || profile.practiceAllocation.length !== domains.length ||
        profile.practiceAllocation.some(n => !Number.isSafeInteger(n) || n <= 0) ||
        profile.practiceAllocation.reduce((sum, n) => sum + n, 0) !== profile.practiceCount) {
      throw new Error("Invalid Québec wastewater allocation");
    }
    return Object.freeze({
      id, label: profile.label, source: profile.source, practiceCount: profile.practiceCount,
      practiceAllocation: Object.freeze([...profile.practiceAllocation]),
      publishedQuestionRange: Object.freeze([...profile.publishedQuestionRange]),
    });
  });
  return Object.freeze({
    courseKey, bankKey, certificate, label, track: "wastewater-treatment", count: 250, conceptualCount: 200,
    status: "unreviewed-local-only", language: "fr-CA",
    durationMinutes: spec.durationMinutes, passPercent: spec.passPercent,
    profiles: Object.freeze(profiles), domains: Object.freeze(domains),
  } as const);
}

export const QUEBEC_WASTEWATER_BANKS = Object.freeze([
  draftBank("qc-ow1", "qc-ow1-station-mecanisee", "OW-1", "Traitement des eaux usées par station mécanisée (OW-1)", ow1),
  draftBank("qc-ow2", "qc-ow2-etang-aere", "OW-2", "Traitement des eaux usées par étang aéré (OW-2)", ow2),
] as const);

export function quebecWastewaterBank(key: string | null | undefined) {
  return QUEBEC_WASTEWATER_BANKS.find(bank => key === bank.courseKey || key === bank.bankKey);
}

/** The route is scoped to its certificate. Neither course has a default route. */
export function quebecWastewaterProfile(key: string | null | undefined, profileId: string | null | undefined) {
  return quebecWastewaterBank(key)?.profiles.find(profile => profile.id === profileId);
}

type Candidate = {
  id?: number;
  questionNum?: number;
  bankKey?: string;
  module: string;
  topic?: string | null;
};

function shuffle<T>(items: T[], random: () => number) {
  for (let i = items.length - 1; i > 0; i--) {
    const value = random();
    if (!(value >= 0 && value < 1)) throw new Error("Invalid random value");
    const j = Math.floor(value * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/** Draw only from a previously authorized, eligible pool. Never borrow across
 * domains or silently omit a row with ambiguous classification. */
export function drawQuebecWastewaterMock<T extends Candidate>(
  key: string, profileId: string, rows: readonly T[], random: () => number = Math.random,
): T[] {
  const bank = quebecWastewaterBank(key);
  const profile = quebecWastewaterProfile(key, profileId);
  if (!bank || !profile) throw new Error("Unknown Québec wastewater profile");
  const pools = bank.domains.map(() => [] as T[]);
  const ids = new Set<number>();
  for (const row of rows) {
    const id = row.id ?? row.questionNum;
    if (id === undefined || !Number.isSafeInteger(id) || id < 1 || ids.has(id) ||
        (row.questionNum !== undefined && row.questionNum !== id) ||
        (row.bankKey !== undefined && row.bankKey !== bank.bankKey)) {
      throw new Error("Invalid or duplicate Québec wastewater question");
    }
    ids.add(id);
    // OW-1 splits one module across two domains by exact topic.
    const matches = bank.domains.flatMap((domain, i) =>
      domain.modules.includes(row.module) ||
      (row.topic && Object.hasOwn(domain.topics, row.module) && domain.topics[row.module].includes(row.topic))
        ? [i] : []);
    if (matches.length !== 1) throw new Error("Unclassified Québec wastewater question");
    pools[matches[0]].push(row);
  }
  const selected = pools.flatMap((pool, i) => {
    const quota = profile.practiceAllocation[i];
    if (pool.length < quota) throw new Error("Insufficient Québec wastewater questions in domain");
    return shuffle(pool, random).slice(0, quota);
  });
  return shuffle(selected, random);
}

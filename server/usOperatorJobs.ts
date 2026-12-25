import { TRPCError } from "@trpc/server";
import { z } from "zod";
import type { USStreamKey } from "../shared/usExamRouting";
import { usStateIdentity } from "../shared/usStateNames";

// Public employer job boards only. No credentials, applicant information or
// visitor search terms are sent. Discard descriptions, application URLs and
// recruiter metadata before anything can reach either the cache or the client.
const division = "6386112d62c4f0198adaf06e";
const veoliaURL = "https://api.smartrecruiters.com/v1/companies/Veolia/postings?country=us&custom_field." + division + "=muniWaterUS&limit=100";
const woodardURL = "https://api.lever.co/v0/postings/woodardcurran?mode=json";
const maxAge = 21 * 86_400_000;
const text = z.string().trim().min(1).max(180).regex(/^[^<>\p{Cc}]+$/u);
const status = {
  expirationDate: z.string().datetime().nullish(),
  active: z.literal(true).optional(),
};

const municipal = z.object({
  ...status,
  id: z.string().regex(/^\d{6,30}$/),
  name: text,
  visibility: z.literal("PUBLIC"),
  company: z.object({ identifier: z.literal("Veolia") }),
  releasedDate: z.string().datetime(),
  location: z.object({ country: z.literal("us"), region: z.string(), city: text }),
  customField: z.array(z.object({ fieldId: z.string(), valueId: z.string().optional() })),
  typeOfEmployment: z.object({ label: text }).optional(),
}).transform(item => {
  if (!item.customField.some(f => f.fieldId === division && f.valueId === "muniWaterUS")) return null;
  return {
    id: item.id, title: item.name, employer: "Veolia", released: Date.parse(item.releasedDate),
    city: item.location.city, region: item.location.region, schedule: item.typeOfEmployment?.label ?? null,
    href: "https://jobs.smartrecruiters.com/Veolia/" + item.id, expires: item.expirationDate,
  };
});

const plant = z.object({
  ...status,
  id: z.string().uuid(),
  country: z.literal("US"),
  text,
  createdAt: z.number().int().positive(),
  categories: z.object({ team: text, location: text, commitment: text.optional() }),
  hostedUrl: z.string(),
}).transform(item => {
  if (item.categories.team !== "Water/Wastewater Plant Operations") return null;
  const href = "https://jobs.lever.co/woodardcurran/" + item.id;
  const location = item.categories.location.match(/^([^,]+),\s*([A-Z]{2})$/);
  if (!location || href !== item.hostedUrl) return null;
  return {
    id: item.id, title: item.text, employer: "Woodard & Curran", released: item.createdAt,
    city: location[1].trim(), region: location[2], schedule: item.categories.commitment ?? null,
    href, expires: item.expirationDate,
  };
});

function streamForTitle(title: string): USStreamKey | null {
  if (/\b(collections?|sewer)\b/i.test(title)) return "wastewater-collection";
  if (/\bdistribution\b/i.test(title)) return "water-distribution";
  if (/\bwater\s*(?:\/|and|or|&)\s*waste\s*water\b/i.test(title)) return null;
  if (/\b(waste\s*water|wwtp)\b/i.test(title)) return "wastewater-treatment";
  if (/\b(water treatment|drinking water|potable water|wtp)\b/i.test(title)) return "water-treatment";
  // A municipal job titled simply "Operator I" does not identify its stream.
  return null;
}

function listing(item: NonNullable<z.infer<typeof municipal | typeof plant>>, now: number) {
  const state = usStateIdentity(item.region);
  const expires = Math.min(item.released + maxAge, item.expires ? Date.parse(item.expires) : Infinity);
  if (!state || !item.city || !Number.isFinite(expires) || item.released > now || expires <= now) return;
  const title = item.title.replace(/\s+/g, " ");
  if (!/\b(operator|trainee|technician|operations|plant manager|plant supervisor|mechanic|oit)\b/i.test(title)
      || /\b(closed|expired|incinerator|forklift|hvac|sales|call center)\b/i.test(title)) return;
  return {
    id: item.id, title, state: state.code, city: item.city, employer: item.employer, schedule: item.schedule,
    stream: streamForTitle(title), posted: new Date(item.released).toISOString(), href: item.href, expires,
  };
}

export function parseUSOpenings(payload: unknown, now: number, employer: "Veolia" | "Woodard & Curran" = "Veolia") {
  const content = employer === "Veolia"
    ? z.object({ content: z.array(z.unknown()).max(100) }).parse(payload).content
    : z.array(z.unknown()).max(500).parse(payload);
  const schema = employer === "Veolia" ? municipal : plant;
  const jobs = new Map<string, NonNullable<ReturnType<typeof listing>>>();
  let recognized = false;
  for (const entry of content) {
    const result = schema.safeParse(entry);
    if (!result.success) continue;
    recognized = true;
    if (!result.data) continue;
    const job = listing(result.data, now);
    if (job) jobs.set(job.id, job);
  }
  if (content.length && !recognized) throw new Error("Unrecognized listings");
  return [...jobs.values()];
}

async function readFeed(url: string, sizeLimit: number) {
  const response = await fetch(url, {
    headers: { Accept: "application/json" }, redirect: "error", signal: AbortSignal.timeout(5000),
  });
  if (!response.ok || !response.body || Number(response.headers.get("content-length")) > sizeLimit) {
    await response.body?.cancel();
    throw new Error("Job feed unavailable");
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let data = "";
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      bytes += part.value.byteLength;
      if (bytes > sizeLimit) throw new Error("Oversize job feed");
      data += decoder.decode(part.value, { stream: true });
    }
    return JSON.parse(data + decoder.decode()) as unknown;
  } finally {
    await reader.cancel();
  }
}

async function refresh() {
  const sources = [
    { employer: "Veolia", url: veoliaURL, limit: 1_000_000 },
    { employer: "Woodard & Curran", url: woodardURL, limit: 4_000_000 },
  ] as const;
  const results = await Promise.allSettled(sources.map(async source =>
    parseUSOpenings(await readFeed(source.url, source.limit), Date.now(), source.employer)));
  const unavailable = sources.filter((_, index) => results[index].status === "rejected").map(source => source.employer);
  if (unavailable.length === sources.length) return null;
  const jobs = results.flatMap(result => result.status === "fulfilled" ? result.value : []);
  jobs.sort((a, b) => b.posted.localeCompare(a.posted));
  return { checkedAt: new Date().toISOString(), jobs, unavailable };
}

// Share one request per process regardless of filters. Retire stale data on
// failures and keep the other source available during a partial outage.
export function createUSOpeningsReader() {
  let pending: ReturnType<typeof refresh> | undefined;
  let refreshAt = 0;
  return async () => {
    if (!pending || Date.now() >= refreshAt) {
      refreshAt = Date.now() + 5 * 60_000;
      pending = refresh().then(result => {
        if (!result) refreshAt = Date.now() + 30_000;
        return result;
      });
    }
    const result = await pending;
    if (!result) throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "US job listings are temporarily unavailable." });
    const now = Date.now();
    return { ...result, jobs: result.jobs.flatMap(({ expires, ...job }) => expires > now ? [job] : []) };
  };
}
export const readUSOpenings = createUSOpeningsReader();

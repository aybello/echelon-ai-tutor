// Public employer feeds linked from the cities' careers sites, checked 2026-12-19.
// A candidate is never public until its own detail page passes verifyJob.
import { XMLParser } from "fast-xml-parser";
import { decodeHtmlEntities, detectJobType, detectProvince } from "./jobUtils.mjs";

export const regionalSites = new Map([
  ["careers.regionofwaterloo.ca", { company: "Region of Waterloo", tenant: "theregio03", province: "ON", path: /^\/RoW\/job\/[^/]+\/(\d+)\/$/ }],
  ["jobs.regina.ca", { company: "City of Regina", province: "SK", path: /^\/job\/[^/]+\/(\d+)\/$/ }],
  ["careers.saskatoon.ca", { company: "City of Saskatoon", province: "SK", path: /^\/job\/[^/]+\/(\d+)\/$/ }],
]);

const text = value => decodeHtmlEntities(value.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
export const waterRole = title => /\b(?:water|wastewater|waterworks|stormwater|sewer|wwtp|wtp|pumping station|utilities operator)\b/i.test(title) &&
  !/\b(?:water (?:response|fitness|park|safety instructor)|lifeguard|swim(?:ming)?|aquatics?)\b/i.test(title);

export function municipalRss(xml, host) {
  const site = regionalSites.get(host);
  const { rss } = new XMLParser({ parseTagValue: false, ignoreAttributes: true }).parse(xml);
  const channel = rss?.channel;
  if (channel?.title !== (site.tenant ?? site.company) + " - Custom Search (water)" ||
      channel.link !== "https://" + host + "/feeds/(water)/?locale=en_US" ||
      !Number.isFinite(Date.parse(channel.lastBuildDate)) || !/<\/rss>\s*$/i.test(xml)) {
    throw new Error("Expected employer RSS channel unavailable");
  }
  const jobs = [];
  for (const entry of [channel.item ?? []].flat()) {
    // Read the location suffix from the employer feed, not the municipality's
    // name. Region of Waterloo also hires in Kitchener and Cambridge.
    const match = entry.title?.match(/^(.+) \(([^,]+), (ON|SK), CA(?:, [A-Z]\d[A-Z] \d[A-Z]\d)?\)$/);
    const url = new URL(entry.link);
    const params = [...url.searchParams];
    if (!match || match[3] !== site.province || !entry.description || !Number.isFinite(Date.parse(entry.pubDate)) ||
        url.origin !== "https://" + host || url.username || url.password || url.hash || !site.path.test(url.pathname) ||
        params.some(([key, value]) => !/^utm_/i.test(key) && !(key === "feedId" && value === "null")) ||
        url.searchParams.getAll("feedId").length > 1) throw new Error("Unexpected employer RSS record");
    const title = text(match[1]);
    const description = text(entry.description);
    if (!waterRole(title) && !/\bDepartment: Saskatoon Water\b/i.test(description)) continue;
    // The RSS plugin adds an empty feedId and tracking parameters to the
    // same canonical, path-identified vacancy published by the search page.
    const sourceUrl = url.origin + url.pathname;
    // Store only the fields relevant to search. Introductory text may contain
    // contact data and a date-only deadline superseded by the detail page.
    const term = description.match(/\b(?:Job Type|Employment Type|Term)\s*:\s*([^:]{1,50})/i)?.[1] ?? title;
    jobs.push({ title, company: site.company, sourceUrl, location: match[2] + ", " + match[3],
      province: site.province, postedAt: new Date(entry.pubDate),
      jobType: /\b(?:term|seasonal)\b/i.test(term) ? "contract" : detectJobType(term) });
  }
  return jobs;
}

// The Canadian EPCOR page displays US vacancies too. Only public Canadian
// requisitions for a water role or an explicitly named water plant qualify.
export function epcorJobs(json) {
  const { jobListing } = JSON.parse(json);
  if (!Array.isArray(jobListing?.requisitions) || jobListing.total !== jobListing.requisitions.length) {
    throw new Error("EPCOR requisition list unavailable or incomplete");
  }
  const jobs = [];
  for (const row of jobListing.requisitions) {
    if (!row.title || !row.locationCountry || !row.jobState || !row.postingType || typeof row.private !== "boolean" || typeof row.internalOnly !== "boolean") {
      throw new Error("Unexpected EPCOR record");
    }
    if (row.locationCountry !== "Canada" || row.jobState !== "Open" || row.postingType !== "External" ||
        row.private || row.internalOnly) continue;
    if (!waterRole(row.title) && !/\b(?:waste\s*)?water treatment plant\b/i.test(row.location)) continue;
    if (!row.locationCity || !row.locationState || !/^[A-Za-z0-9]+$/.test(row.eId ?? "") ||
        row.detailLink !== "https://app.jobvite.com/CompanyJobs/Job.aspx?j=" + row.eId) {
      throw new Error("Unrecognized EPCOR location or requisition ID");
    }
    // The public Jobvite board exposes the same identifier in the path,
    // its JobPosting JSON-LD and its apply links. Never store the source
    // object, which can contain employer contact details.
    jobs.push({ title: row.title, company: "EPCOR", location: row.locationCity + ", " + row.locationState,
      province: detectProvince(row.locationState), jobType: detectJobType(row.jobType),
      sourceUrl: "https://jobs.jobvite.com/epcor/job/" + row.eId });
  }
  return jobs;
}

export function hamiltonJobs(json) {
  const { meta, result } = JSON.parse(json);
  if (!Array.isArray(result) || result.length !== meta?.totalCount) throw new Error("Hamilton openings unavailable or incomplete");
  return result.flatMap(row => {
    if (!row.jobOpeningName || !/^\d+$/.test(row.id ?? "")) throw new Error("Unexpected Hamilton opening");
    if (!waterRole(row.jobOpeningName)) return [];
    return [{ title: row.jobOpeningName, company: "City of Hamilton", location: "Hamilton, ON", province: "ON",
      jobType: detectJobType(row.employmentStatusLabel), sourceUrl: "https://cityofhamilton.bamboohr.com/careers/" + row.id }];
  });
}

export function brantfordJobs(json, parseJobDates) {
  const { Values: groups } = JSON.parse(json.replace(/^\uFEFF/, ""));
  if (!Array.isArray(groups?.["full-time"]) || !Array.isArray(groups?.["part-time"])) throw new Error("Brantford openings unavailable");
  const jobs = [];
  for (const [type, openings] of Object.entries(groups)) {
    for (const row of openings) {
      if (!row.positionTitle || !/^\d+$/.test(row.jobID ?? "")) throw new Error("Unexpected Brantford opening");
      if (!waterRole(row.positionTitle)) continue;
      const closing = row.closingDate?.match(/^(\d{4})(\d{2})(\d{2})$/);
      const closingAt = closing && parseJobDates("Closing: " + closing.slice(1).join("-")).closingAt;
      if (!closingAt || !/^(?:full-time|part-time|seasonal|student|fire)$/.test(type)) throw new Error("Unrecognized Brantford opening");
      jobs.push({ title: row.positionTitle, company: "City of Brantford", location: "Brantford, ON", province: "ON",
        jobType: detectJobType(row.positionTitle + " " + type), closingAt,
        sourceUrl: "https://www.brantford.ca/your-government/careers/current-opportunities/job-profile?jobID=" + row.jobID + "&jobType=" + type });
    }
  }
  return jobs;
}

/**
 * Current public Canadian employer listings. A successful empty result requires
 * evidence of a real list. A redirect, login shell or changed layout is a
 * failed source. Every candidate still needs independent detail verification.
 */
import { decodeHtmlEntities, detectJobType } from "./jobUtils.mjs";
import { municipalRss, waterRole, epcorJobs, brantfordJobs, hamiltonJobs } from "./jobRegionalBoards.mjs";
import { parseJobDates, sourceDate } from "./jobVerification.mjs";

async function fetchSource(url, options = {}, searchBody) {
  const timeout = AbortSignal.timeout(options.timeoutMs ?? 15000);
  const res = await fetch(url, {
    ...(searchBody ? { method: "POST", body: JSON.stringify(searchBody), redirect: "error" } : {}),
    headers: {
      ...(searchBody ? { "Content-Type": "application/json" } : {}),
      "User-Agent": "EchelonInstitute-JobBoard/1.0 (+https://echeloninstitute.ca)",
      Accept: "text/html,application/rss+xml,application/xml,application/json,*/*;q=0.8",
      "Accept-Language": "en-CA,en;q=0.9",
      "Cache-Control": "no-cache",
    },
    signal: options.signal ? AbortSignal.any([options.signal, timeout]) : timeout,
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
  const body = await res.text();
  if (!body.trim() || /<title[^>]*>\s*(?:page not found|404\b|an error has occurred|just a moment|access denied|sign in\b)/i.test(body) ||
      /(?:checking your browser|verify you are human|cf-chl-|cf-browser-verification)/i.test(body) ||
      /[?&](?:cmd=login|errorPg=ckreq)\b/i.test(res.url ?? "")) throw new Error("Source listing unavailable");
  return body;
}

async function icims(host, company, location, options) {
  const origin = "https://" + host;
  const html = await fetchSource(origin + "/jobs/search", options);
  const links = [...html.matchAll(/<a\b[^>]*href="([^"]*\/jobs\/\d+\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)];
  if (!links.length) throw new Error("iCIMS listings unavailable");
  const jobs = [];
  for (const link of links) {
    const title = listingText(link[2]);
    const url = new URL(decodeHtmlEntities(link[1]), origin);
    if (url.origin === origin && waterRole(title)) jobs.push({ title, company, location, province: "ON", sourceUrl: url.href });
  }
  return jobs;
}

async function peopleSoft(search, company, location, province, options) {
  const html = await fetchSource(search, options);
  const jobs = [];
  let found = false;
  for (const link of html.matchAll(/<a\b[^>]*href="([^"]*JobOpeningId=[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)) {
    const url = new URL(decodeHtmlEntities(link[1]), search);
    if (url.origin !== new URL(search).origin || !/^\d+$/.test(url.searchParams.get("JobOpeningId") ?? "")) continue;
    found = true;
    const title = listingText(link[2]);
    if (waterRole(title)) jobs.push({ title, company, location, province, sourceUrl: url.href });
  }
  if (!found) throw new Error("PeopleSoft openings unavailable");
  return jobs;
}

// ─── Per-municipality scrapers ────────────────────────────────────────────

async function scrapeCambridge(options = {}) {
  const html = await fetchSource("https://www.cambridge.ca/mayor-city-council-government/careers/current-opportunities/", options);
  const jobs = [];
  let found = false;
  for (const row of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const link = row[1].match(/<a\b[^>]*href="(https:\/\/career17\.sapsf\.com\/sfcareer\/jobreqcareer\?jobId=\d+&(?:amp;)?company=corporcamb)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!link) continue;
    found = true;
    const title = listingText(link[2]);
    if (!waterRole(title)) continue;
    const dates = [...row[1].matchAll(/>\s*(\d{2})\/(\d{2})\/(\d{4})\s*</g)].map(m => m[3] + "-" + m[1] + "-" + m[2]);
    const closingAt = dates.length === 2 && parseJobDates("Closing: " + dates[1]).closingAt;
    if (!closingAt) throw new Error("Cambridge vacancy deadlines unavailable");
    jobs.push({ title, company: "City of Cambridge", location: "Cambridge, ON", province: "ON",
      sourceUrl: decodeHtmlEntities(link[1]), postedAt: sourceDate(dates[0]), closingAt });
  }
  if (!found) throw new Error("Cambridge vacancy table unavailable");
  return jobs;
}

async function scrapeGuelph(options = {}) {
  return icims("careers-guelph.icims.com", "City of Guelph", "Guelph, ON", options);
}

async function scrapeBarrie(options = {}) {
  const html = await fetchSource("https://careers.barrie.ca/search/", options);
  // The Astro search embeds the actual collection as typed [tag, value] pairs.
  const lists = [...html.matchAll(/<astro-island\b[^>]*\bprops="([^"]+)"/gi)]
    .map(match => JSON.parse(decodeHtmlEntities(match[1])).jobs)
    .filter(Boolean);
  if (lists.length !== 1 || !Array.isArray(lists[0][1])) throw new Error("Barrie search unavailable");
  const jobs = [];
  for (const [, item] of lists[0][1]) {
    const context = item.context?.[1];
    const title = context?.title?.[1];
    const path = context?.jobPath?.[1], code = context?.jobCode?.[1];
    if (!title || context.company?.[1] !== "City of Barrie" || !/^\/[\w-]+-CA-\d+-en$/.test(path ?? "") ||
        !path.endsWith("-" + code) || path !== item.path?.[1]) throw new Error("Unexpected Barrie vacancy");
    if (!waterRole(title)) continue;
    jobs.push({ title, company: "City of Barrie", location: "Barrie, ON", province: "ON",
      jobType: context.jobType?.[1] === "Co-op or Student" ? "contract" : detectJobType(context.jobType?.[1]),
      sourceUrl: "https://careers.barrie.ca/careers" + path + "/", postedAt: sourceDate(context.postingDate?.[1]) });
  }
  return jobs;
}

async function scrapeOCWA(options = {}) {
  // OCWA's old OPS URL redirects to the unfiltered search form. The current
  // OCWA career page links to its public Workday search, a read-only POST.
  const request = regionalRequestOptions(options, 10000);
  const jobs = [], seen = new Set();
  const limit = 20;
  let total;
  for (let offset = 0; offset < 100; offset += limit) {
    const response = await fetchSource("https://ocwa.wd10.myworkdayjobs.com/wday/cxs/ocwa/External/jobs",
      request, { appliedFacets: {}, limit, offset, searchText: "" });
    const data = JSON.parse(response);
    if (!offset) total = data.total;
    if (!Number.isInteger(total) || total < 0 || total > 100 || !Array.isArray(data.jobPostings) ||
        data.jobPostings.length !== Math.min(limit, total - offset)) throw new Error("OCWA search incomplete");
    for (const row of data.jobPostings) {
      const id = row.externalPath?.match(/^\/job\/[\w%-]+\/[\w%-]+_(JR\d+)(?:-\d+)?$/)?.[1];
      if (!id || !row.title || !row.locationsText || !row.bulletFields?.includes(id) || seen.has(id)) throw new Error("Unexpected OCWA record");
      seen.add(id);
      if (!waterRole(row.title) && !/\b(?:W & WW|maintenance foreperson)\b/i.test(row.title)) continue;
      jobs.push({ title: row.title, company: "Ontario Clean Water Agency", location: row.locationsText,
        province: "ON", sourceUrl: "https://ocwa.wd10.myworkdayjobs.com/en-US/External" + row.externalPath });
    }
    if (seen.size === total) break;
  }
  return jobs;
}

async function scrapeWaterloo(options = {}) {
  const xml = await fetchSource("https://careers.regionofwaterloo.ca/services/rss/job/?locale=en_US&keywords=(water)", options);
  return municipalRss(xml, "careers.regionofwaterloo.ca");
}

async function scrapePeel(options = {}) {
  return icims("careers-peelregion.icims.com", "Region of Peel", "Peel Region, ON", options);
}

async function scrapeYorkRegion(options = {}) {
  const origin = "https://york.hua.hrsmart.com";
  const table = regionalTable(await fetchSource(origin + "/hr/ats/JobSearch/viewAll", options), "jobSearchResultsGrid_table");
  const jobs = [];
  for (const row of table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...row[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(m => listingText(m[1]));
    if (!cells.length) continue;
    const [id, title, type, division, address, , posted] = cells;
    if (!/^\d+$/.test(id) || cells.length !== 8 || !row[1].includes('href="/hr/ats/Posting/view/' + id + '"')) throw new Error("Unrecognized York vacancy row");
    if (!waterRole(title) && !waterRole(division)) continue;
    const city = address.match(/,\s*([^,]+), ON, CA\b/)?.[1];
    jobs.push({ title, company: "York Region", location: city ? city + ", ON" : "York Region, ON", province: "ON",
      jobType: detectJobType(type), sourceUrl: origin + "/hr/ats/Posting/view/" + id, postedAt: sourceDate(posted) });
  }
  return jobs;
}

// These current public listings were checked on 2026-10-17. A missing table
// (including a 200 challenge/login shell) is failure, not successful inventory.
function regionalTable(html, id) {
  if (/(?:just a moment|checking your browser|verify you are human|cf-chl-|cf-browser-verification)/i.test(html)) {
    throw new Error("Source challenge prevents listing extraction");
  }
  const clean = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ");
  const table = clean.match(new RegExp(`<table\\b[^>]*\\bid=["']${id}["'][^>]*>([\\s\\S]*?)<\\/table\\s*>`, "i"));
  if (!table) throw new Error(`Expected ${id} listing table unavailable`);
  return table[1];
}

function regionalRequestOptions(options, ms = 8000) {
  // A caller signal must not disable the source-local bound, nor vice versa.
  const local = AbortSignal.timeout(ms);
  return { ...options, signal: options.signal ? AbortSignal.any([options.signal, local]) : local };
}

const listingText = html => decodeHtmlEntities(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

async function scrapeOttawa(options = {}) {
  const origin = "https://jobs-emplois.ottawa.ca";
  const html = await fetchSource(`${origin}/city-jobs/search/?q=water&sortColumn=referencedate&sortDirection=desc`, regionalRequestOptions(options));
  const table = regionalTable(html, "searchresults");
  const jobs = [], seen = new Set();
  for (const link of table.matchAll(/<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a\s*>/gi)) {
    const title = listingText(link[2]);
    // Ottawa's official water search includes a current water-purification role
    // called Process Operator. Do not broaden other municipalities' filters.
    if (title.length < 5 || title.length > 200 || (!waterRole(title) && !/^process operator(?:\b|\/)/i.test(title))) continue;
    let url;
    try { url = new URL(decodeHtmlEntities(link[1]), origin); } catch { continue; }
    // Unknown ATS parameters/fragments must not disappear before verification.
    if (url.origin !== origin || !/^\/city-jobs\/job\/[^/]+\/\d+\/$/.test(url.pathname) || url.username || url.password || url.search || url.hash) continue;
    if (seen.has(url.href)) continue;
    seen.add(url.href);
    jobs.push({ title, company: "City of Ottawa", location: "Ottawa, ON", province: "ON", sourceUrl: url.href });
  }
  return jobs; // candidates only; the existing employer/URL/date verifier still gates writes
}

async function scrapeHamilton(options = {}) {
  return hamiltonJobs(await fetchSource("https://cityofhamilton.bamboohr.com/careers/list", options));
}

async function scrapeDurham(options = {}) {
  return peopleSoft("https://recruitregion.durham.ca/psc/recruit_rmd/EMPLOYEE/HRMS/c/HRS_HRAM_FL.HRS_CG_SEARCH_FL.GBL?Page=HRS_APP_SCHJOB&Action=U&FOCUS=Applicant&SiteId=3",
    "Durham Region", "Durham Region, ON", "ON", options);
}

async function scrapeBrantford(options = {}) {
  const json = await fetchSource("https://int.brantford.ca/API/HR/JobPostings/listings_summary_govstack.json", options);
  return brantfordJobs(json, parseJobDates);
}

// ─── BC Scrapers ──────────────────────────────────────────────────────────

async function scrapeMetroVancouver(options = {}) {
  return peopleSoft("https://careers.metrovancouver.org/psc/CAREERS/EMPLOYEE/HRMS/c/HRS_HRAM_FL.HRS_CG_SEARCH_FL.GBL?FOCUS=Applicant&SiteId=1",
    "Metro Vancouver", "Metro Vancouver, BC", "BC", options);
}

async function scrapeSurrey(options = {}) {
  return peopleSoft("https://careers.surrey.ca/psc/CAREERS/EMPLOYEE/HRMS/c/HRS_HRAM_FL.HRS_CG_SEARCH_FL.GBL?FOCUS=Applicant",
    "City of Surrey", "Surrey, BC", "BC", options);
}

// ─── AB Scrapers ──────────────────────────────────────────────────────────

async function scrapeCalgary(options = {}) {
  const html = await fetchSource("https://www.calgary.ca/careers.html", options);
  const jobs = [];
  let found = false;
  for (const row of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const link = row[1].match(/<a\b[^>]*class="job-title"[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/i);
    if (!link) continue;
    found = true;
    const title = listingText(link[2]);
    if (!waterRole(title)) continue;
    const url = new URL(decodeHtmlEntities(link[1]));
    const date = listingText(row[1]).match(/Closing date:\s*(\d{4})\/(\d{2})\/(\d{2})$/i);
    const closingAt = date && parseJobDates("Closing: " + date.slice(1).join("-")).closingAt;
    if (!closingAt || url.origin !== "https://recruiting.calgary.ca" || !/^\d+$/.test(url.searchParams.get("JobOpeningId") ?? "")) throw new Error("Calgary vacancy details unavailable");
    jobs.push({ title, company: "City of Calgary", location: "Calgary, AB", province: "AB", sourceUrl: url.href, closingAt });
  }
  if (!found) throw new Error("Calgary vacancy table unavailable");
  return jobs;
}

async function scrapeEdmonton(options = {}) {
  const html = await fetchSource("https://www.edmonton.ca/city_government/jobs", options);
  const links = [...html.matchAll(/<a\b[^>]*href="(https:\/\/recruitment\.edmonton\.ca\/job\/\d+\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)];
  if (!links.length || !html.includes("Featured Job Postings")) throw new Error("Edmonton featured openings unavailable");
  return links.map(link => ({ title: listingText(link[2]), company: "City of Edmonton", location: "Edmonton, AB",
    province: "AB", sourceUrl: decodeHtmlEntities(link[1]) })).filter(job => waterRole(job.title));
}

async function scrapeEpcor(options = {}) {
  const json = await fetchSource("https://www.epcor.com/content/epcor/home/ca/en/careers/jobs/search-jobs/jcr:content/root/container/container/joblisting.model.json", options);
  return epcorJobs(json);
}

// ─── SK Scrapers ──────────────────────────────────────────────────────────

async function scrapeSaskatoon(options = {}) {
  const xml = await fetchSource("https://careers.saskatoon.ca/services/rss/job/?locale=en_US&keywords=(water)", options);
  return municipalRss(xml, "careers.saskatoon.ca");
}

async function scrapeRegina(options = {}) {
  const xml = await fetchSource("https://jobs.regina.ca/services/rss/job/?locale=en_US&keywords=(water)", options);
  return municipalRss(xml, "jobs.regina.ca");
}

// ─── MB Scrapers ──────────────────────────────────────────────────────────

async function scrapeWinnipeg(options = {}) {
  return peopleSoft("https://careers.winnipeg.ca/psc/cgext/EMPLOYEE/HRMS/c/HRS_HRAM_FL.HRS_CG_SEARCH_FL.GBL?FOCUS=Applicant",
    "City of Winnipeg", "Winnipeg, MB", "MB", options);
}

async function scrapeManitobaCivilService(options = {}) {
  const html = await fetchSource("https://jobsearch.gov.mb.ca/search.action", regionalRequestOptions(options));
  const table = regionalTable(html, "results_list_table");
  const jobs = [], seen = new Set();
  for (const row of table.matchAll(/<tr\b([^>]*)>([\s\S]*?)<\/tr\s*>/gi)) {
    const id = row[1].match(/\bid=["'](\d+)["']/i)?.[1];
    const cells = [...row[2].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td\s*>/gi)].map(cell => listingText(cell[1]));
    if (!id || cells.length < 6 || !/^\d+$/.test(cells[0])) continue;
    const [, title, company, location, posted] = cells;
    if (!title || title.length > 200 || !company || !location || !waterRole(title) || seen.has(id)) continue;
    seen.add(id);
    // The site's row handler uses advancedResult.action?ID=<tr id>, NOT the
    // advertised competition number in column 1. Department is the employer;
    // the board name remains source provenance, never a fabricated company.
    jobs.push({ title, company, location, province: "MB", sourceUrl: `https://jobsearch.gov.mb.ca/advancedResult.action?ID=${id}`, postedAt: /^\d{4}-\d{2}-\d{2}$/.test(posted) ? sourceDate(posted) : null });
  }
  return jobs;
}

// ─── Orchestrator ─────────────────────────────────────────────────────────

const SCRAPERS = [
  {
    name: "City of Cambridge",
    fn: scrapeCambridge,
    sourceName: "City of Cambridge",
  },
  { name: "City of Guelph", fn: scrapeGuelph, sourceName: "City of Guelph" },
  { name: "City of Barrie", fn: scrapeBarrie, sourceName: "City of Barrie" },
  { name: "OCWA", fn: scrapeOCWA, sourceName: "OCWA / OPS Jobs" },
  {
    name: "Region of Waterloo",
    fn: scrapeWaterloo,
    sourceName: "Region of Waterloo",
  },
  { name: "Region of Peel", fn: scrapePeel, sourceName: "Region of Peel" },
  { name: "York Region", fn: scrapeYorkRegion, sourceName: "York Region" },
  { name: "City of Ottawa", fn: scrapeOttawa, sourceName: "City of Ottawa" },
  {
    name: "City of Hamilton",
    fn: scrapeHamilton,
    sourceName: "City of Hamilton",
  },
  { name: "Durham Region", fn: scrapeDurham, sourceName: "Durham Region" },
  {
    name: "City of Brantford",
    fn: scrapeBrantford,
    sourceName: "City of Brantford",
  },
  // BC
  {
    name: "Metro Vancouver",
    fn: scrapeMetroVancouver,
    sourceName: "Metro Vancouver",
  },
  { name: "City of Surrey", fn: scrapeSurrey, sourceName: "City of Surrey" },
  // AB
  { name: "City of Calgary", fn: scrapeCalgary, sourceName: "City of Calgary" },
  {
    name: "City of Edmonton",
    fn: scrapeEdmonton,
    sourceName: "City of Edmonton",
  },
  { name: "EPCOR", fn: scrapeEpcor, sourceName: "EPCOR" },
  // SK
  {
    name: "City of Saskatoon",
    fn: scrapeSaskatoon,
    sourceName: "City of Saskatoon",
  },
  { name: "City of Regina", fn: scrapeRegina, sourceName: "City of Regina" },
  // MB
  {
    name: "City of Winnipeg",
    fn: scrapeWinnipeg,
    sourceName: "City of Winnipeg",
  },
  {
    name: "Manitoba Civil Service",
    fn: scrapeManitobaCivilService,
    sourceName: "Manitoba Civil Service",
  },
];

export async function ingestMunicipal(upsertJob, options = {}) {
  const errors = [];
  const sourceOutcomes = [];
  let totalFetched = 0;
  let successfulSources = 0;
  let failedSources = 0;

  // Each municipality is independent. Fetch them concurrently so blocked or
  // slow ATS pages do not make the scheduled request run for several minutes.
  const scrapeResults = await Promise.all(
    SCRAPERS.map(async scraper => {
      try {
        return { scraper, jobs: await scraper.fn(options), error: null };
      } catch (error) {
        return { scraper, jobs: [], error };
      }
    })
  );

  for (const { scraper, jobs, error } of scrapeResults) {
    if (error) {
      failedSources++;
      sourceOutcomes.push({ source: scraper.sourceName, status: "failed", count: 0 });
      errors.push(`Scrape failed (${scraper.name}): ${error.message}`);
      console.log(`  ✗ ${scraper.name}: ${error.message}`);
      continue;
    }

    try {
      let scraperCount = 0;

      for (const job of jobs) {
        try {
          await upsertJob({
            title: job.title,
            company: job.company,
            location: job.location,
            province: job.province ?? "ON",
            salary: null,
            jobType: job.jobType ?? "full-time",
            sourceUrl: job.sourceUrl,
            sourceName: scraper.sourceName,
            sourceType: "scraper",
            description: job.description ?? null,
            postedAt: job.postedAt ?? null,
            ...(job.closingAt ? { closingAt: job.closingAt } : {}),
          });
          scraperCount++;
          totalFetched++;
        } catch (upsertErr) {
          errors.push(`Upsert error (${scraper.name}): ${upsertErr.message}`);
        }
      }

      if (scraperCount > 0) {
        console.log(
          `  ✓ ${scraper.name}: ${scraperCount} water/wastewater jobs`
        );
      } else {
        console.log(`  · ${scraper.name}: 0 water/wastewater jobs found`);
      }
      successfulSources++;
      sourceOutcomes.push({ source: scraper.sourceName, status: "success", count: scraperCount });
    } catch (err) {
      // This catches unexpected processing failures after a source was fetched.
      failedSources++;
      sourceOutcomes.push({ source: scraper.sourceName, status: "failed", count: 0 });
      errors.push(`Scrape processing failed (${scraper.name}): ${err.message}`);
      console.log(`  ✗ ${scraper.name}: processing failed: ${err.message}`);
    }
  }

  console.log(`  Total fetched from municipal scrapers: ${totalFetched}`);
  return { errors, totalFetched, successfulSources, failedSources, sourceOutcomes };
}

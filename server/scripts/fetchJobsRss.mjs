/**
 * Echelon Job Board — RSS/Atom Ingestion
 *
 * Sources:
 *   Government of Canada Job Bank (Atom feed)
 *   - NOC 92101: Water and waste treatment plant operators (primary)
 *   - NOC 92011: Supervisors, petroleum/gas/chemical/utilities (includes water plant supers)
 *   - Keyword feeds: water operator, water treatment operator (with relevance filter)
 *
 * Indeed blocks server-side requests (HTTP 403).
 * CivicJobs.ca does not expose a public RSS feed.
 * Job Bank Atom feed is the most reliable public source for Canadian operator jobs.
 */

import { sourceDate, parseJobDates } from "./jobVerification.mjs";
import { XMLParser } from "fast-xml-parser";
import { decodeHtmlEntities, detectProvince } from "./jobUtils.mjs";

const JOB_BANK_BASE =
  "https://www.jobbank.gc.ca/jobsearch/feed/jobSearchRSSfeed";

// OWWA (Ontario Water Works Association) job board — WordPress WP Job Manager RSS
// This is the most targeted source: Ontario water sector employers post here directly
const OWWA_FEED = {
  name: "OWWA — Ontario Water Works Association Job Board",
  url: "https://owwa.ca/feed/?post_type=job_listing",
  requiresFilter: false, // All posts are water sector jobs by definition
  format: "rss2", // WordPress RSS 2.0 (not Atom)
};

// NOC-code based feeds — very precise, no false positives
const NOC_FEEDS = [
  {
    name: "Job Bank — Water & Wastewater Operators (NOC 92101)",
    url: `${JOB_BANK_BASE}?fn21=92101&sort=D&rows=100`,
    requiresFilter: false,
  },
  {
    name: "Job Bank — Utilities Supervisors (NOC 92011)",
    url: `${JOB_BANK_BASE}?fn21=92011&sort=D&rows=100`,
    requiresFilter: true, // NOC 92011 includes non-water roles, filter required
  },
];

// Keyword-based feeds — broader but need relevance filtering
const KEYWORD_FEEDS = [
  {
    name: "Job Bank — keyword: water operator",
    url: `${JOB_BANK_BASE}?searchstring=water+operator&sort=D&rows=100`,
    requiresFilter: true,
  },
  {
    name: "Job Bank — keyword: water treatment operator",
    url: `${JOB_BANK_BASE}?searchstring=water+treatment+operator&sort=D&rows=100`,
    requiresFilter: true,
  },
  {
    name: "Job Bank — keyword: wastewater treatment operator",
    url: `${JOB_BANK_BASE}?searchstring=wastewater+treatment+operator&sort=D&rows=100`,
    requiresFilter: true,
  },
  {
    name: "Job Bank — keyword: drinking water operator",
    url: `${JOB_BANK_BASE}?searchstring=drinking+water+operator&sort=D&rows=100`,
    requiresFilter: true,
  },
];

// Water/wastewater relevance keywords — title must match at least one
const WATER_KEYWORDS = [
  "water",
  "wastewater",
  "waste water",
  "waterworks",
  "water works",
  "treatment plant",
  "water treatment",
  "distribution operator",
  "water utility",
  "water system",
  "pumping station",
  "pumphouse",
  "pump house",
  "water operator",
  "wtp operator",
  "wwtp",
  "water superintendent",
  "water supervisor",
  "water technician",
  "water quality",
  "water infrastructure",
  "water network",
  "water main",
  "water service",
];

function isWaterJob(title = "", description = "") {
  const combined = `${title} ${description}`.toLowerCase();
  return WATER_KEYWORDS.some(kw => combined.includes(kw));
}

// Parse salary from Job Bank summary HTML snippet
function parseSalary(summary = "") {
  const match = summary.match(
    /Salary[^$]*\$?([\d,.]+(?: to [\d,.]+)?(?:\s*hourly|\s*annually|\s*weekly)?)/i
  );
  return match ? match[1].trim() : null;
}

// Parse employer from Job Bank summary HTML snippet
function parseEmployer(summary = "") {
  const match = summary.match(/Employer[^:]*:\s*<\/strong>\s*([^<\n]+)/i);
  return match ? match[1].trim() : null;
}

// Parse location from Job Bank summary HTML snippet
function parseLocation(summary = "") {
  const match = summary.match(/Location[^:]*:\s*<\/strong>\s*([^<\n]+)/i);
  return match ? match[1].trim() : null;
}

async function fetchFeed(feed, parser, options) {
  const res = await fetch(feed.url, {
    headers: {
      "User-Agent":
        "EchelonInstitute-JobBoard/1.0 (+https://echeloninstitute.ca)",
      Accept: "application/atom+xml, application/xml, text/xml",
    },
    signal: options.signal ?? AbortSignal.timeout(15000),
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  const xml = await res.text();
  const parsed = parser.parse(xml);
  const feed_data = parsed.feed;

  if (!feed_data) {
    throw new Error("No <feed> element in response");
  }

  const entries = Array.isArray(feed_data.entry)
    ? feed_data.entry
    : feed_data.entry
      ? [feed_data.entry]
      : [];

  return entries;
}

export async function ingestRss(upsertJob, options = {}) {
  const errors = [];
  const sourceOutcomes = [];
  let totalFetched = 0;
  let successfulSources = 0;
  let failedSources = 0;
  const seenUrls = new Set(); // deduplicate across feeds

  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    cdataPropName: "__cdata",
    parseTagValue: true,
  });

  const allFeeds = [...NOC_FEEDS, ...KEYWORD_FEEDS];

  // --- OWWA RSS (WordPress RSS 2.0 format, different from Job Bank Atom) ---
  // OWWA uses Cloudflare protection — try multiple approaches
  const owwaTask = (async () => {
    try {
      // Approach 1: RSS feed with browser-like headers (Content-Type required to bypass CF 415)
      const res = await fetch(OWWA_FEED.url, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
          Accept:
            "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Content-Type": "application/x-www-form-urlencoded",
          "Accept-Language": "en-CA,en;q=0.9",
          "Cache-Control": "no-cache",
        },
        signal: options.signal ?? AbortSignal.timeout(20000),
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const xml = await res.text();
      // If Cloudflare served a JS challenge page instead of XML, skip gracefully
      const blocked =
        xml.includes("One moment, please") ||
        xml.includes("cf-browser-verification") ||
        (!xml.includes("<rss") && !xml.includes("<channel"));

      if (blocked) {
        failedSources++;
        sourceOutcomes.push({ source: OWWA_FEED.name, status: "failed", count: 0 });
        errors.push("RSS fetch skipped (OWWA): Cloudflare challenge detected");
        console.log(
          "  · OWWA: Cloudflare challenge detected — continuing with Job Bank feeds"
        );
      } else {
        const parsed = parser.parse(xml);
        const channel = parsed?.rss?.channel;
        const items = channel?.item
          ? Array.isArray(channel.item)
            ? channel.item
            : [channel.item]
          : [];

        let owwaCount = 0;
        for (const item of items) {
          try {
            const title = decodeHtmlEntities(
              (item.title?.__cdata ?? item.title ?? "").trim()
            );
            const sourceUrl = (item.link?.__cdata ?? item.link ?? "").trim();
            if (!title || !sourceUrl) continue;
            if (seenUrls.has(sourceUrl)) continue;
            seenUrls.add(sourceUrl);

            const descRaw = item.description?.__cdata ?? item.description ?? "";
            const description = decodeHtmlEntities(
              descRaw
                .replace(/<[^>]+>/g, " ")
                .replace(/\s+/g, " ")
                .trim()
                .slice(0, 400)
            );
            const location =
              (
                item["job-location"]?.__cdata ??
                item["job-location"] ??
                ""
              ).trim() || null;
            let detectedProvince = detectProvince(location);
            if (detectedProvince === "other") {
              // RSS summaries can end before the vacancy's actual work region.
              const encoded = item["content:encoded"];
              const supplemental = String(encoded?.__cdata ?? encoded ?? "")
                // Do not let malformed optional numeric entities discard a job.
                .replace(/&#(x[0-9a-f]+|[0-9]+);/gi, (entity, code) => {
                  const point = code[0].toLowerCase() === "x"
                    ? Number.parseInt(code.slice(1), 16) : Number(code);
                  return point <= 0x10ffff ? entity : "\uFFFD";
                });
              // Strip actual tags before decoding literal comparisons. Excluding
              // nested '<' bounds rescanning even for malformed source markup.
              const prose = decodeHtmlEntities(supplemental.replace(/<[^<>]*>/g, " "))
                .replace(/\s+/g, " ")
                .trim();
              detectedProvince = detectProvince(`${title} ${description}`, { fullNamesOnly: true });
              if (detectedProvince === "other") {
                detectedProvince = detectProvince(prose, { fullNamesOnly: true });
              }
            }
            const province =
              detectedProvince === "other" ? "ON" : detectedProvince;
            const postedAt = sourceDate(item.pubDate);

            await upsertJob({
              title,
              company: null,
              location,
              province,
              salary: null,
              jobType: "full-time",
              sourceUrl,
              sourceName: "OWWA",
              outcomeSource: OWWA_FEED.name,
              sourceType: "rss",
              description,
              ...parseJobDates(descRaw),
              postedAt,
            });
            owwaCount++;
            totalFetched++;
          } catch (itemErr) {
            errors.push(`OWWA item error: ${itemErr.message}`);
          }
        }
        successfulSources++;
        sourceOutcomes.push({ source: OWWA_FEED.name, status: "success", count: owwaCount });
        console.log(`  ✓ ${OWWA_FEED.name}: ${owwaCount} jobs`);
      }
    } catch (err) {
      failedSources++;
      sourceOutcomes.push({ source: OWWA_FEED.name, status: "failed", count: 0 });
      errors.push(`RSS fetch failed (OWWA): ${err.message}`);
    }

  })();

  // Fetch independent feeds in parallel so one slow source cannot push the
  // Heartbeat request beyond the platform timeout.
  await Promise.all([
    owwaTask,
    ...allFeeds.map(async feed => {
      try {
        const entries = await fetchFeed(feed, parser, options);
        let feedCount = 0;
        let skipped = 0;

        for (const entry of entries) {
          try {
            const title = decodeHtmlEntities(
              (entry.title?.__cdata ?? entry.title ?? "").trim()
            );

            // Link — Atom uses <link rel="alternate" href="..."/>
            let sourceUrl = "";
            if (Array.isArray(entry.link)) {
              const alt = entry.link.find(l => l["@_rel"] === "alternate");
              sourceUrl = alt?.["@_href"] ?? entry.link[0]?.["@_href"] ?? "";
            } else if (entry.link) {
              sourceUrl = entry.link["@_href"] ?? entry.link ?? "";
            }

            if (!sourceUrl || !title) continue;

            // Deduplicate across feeds
            if (seenUrls.has(sourceUrl)) continue;
            seenUrls.add(sourceUrl);

            const summary = entry.summary?.__cdata ?? entry.summary ?? "";
            const location = parseLocation(summary);
            const company = parseEmployer(summary);
            const salary = parseSalary(summary);
            const province = detectProvince(location ?? "");

            const description = decodeHtmlEntities(
              summary
                .replace(/<[^>]+>/g, " ")
                .replace(/\s+/g, " ")
                .trim()
                .slice(0, 400)
            );

            // Apply relevance filter for feeds that need it
            if (feed.requiresFilter && !isWaterJob(title, description)) {
              skipped++;
              continue;
            }

            const postedAt = sourceDate(entry.published);

            await upsertJob({
              title,
              company,
              location,
              province,
              salary,
              jobType: "full-time",
              sourceUrl,
              sourceName: "Job Bank Canada",
              outcomeSource: feed.name,
              sourceType: "rss",
              description,
              ...parseJobDates(summary),
              postedAt,
            });

            feedCount++;
            totalFetched++;
          } catch (entryErr) {
            errors.push(
              `Entry parse error (${feed.name}): ${entryErr.message}`
            );
          }
        }

        console.log(
          `  ✓ ${feed.name}: ${feedCount} relevant jobs${skipped > 0 ? ` (${skipped} filtered out)` : ""}`
        );
        successfulSources++;
        sourceOutcomes.push({ source: feed.name, status: "success", count: feedCount });
      } catch (err) {
        failedSources++;
        sourceOutcomes.push({ source: feed.name, status: "failed", count: 0 });
        errors.push(
          `RSS fetch failed (${feed.name} — ${feed.url}): ${err.message}`
        );
      }
    })
  ]);

  console.log(`  Total fetched from all feeds: ${totalFetched}`);
  return { errors, totalFetched, successfulSources, failedSources, sourceOutcomes };
}

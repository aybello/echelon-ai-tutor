import { regionalSites, waterRole } from "./jobRegionalBoards.mjs";
import { decodeHtmlEntities, normalizeJobIdentityText } from "./jobUtils.mjs";

const identity = value => normalizeJobIdentityText(value).replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const hasIdentity = (text, value) => Boolean(identity(value)) && ` ${identity(text)} `.includes(` ${identity(value)} `);
const saneEmployer = value => {
  if (typeof value !== "string") return false;
  const name = identity(value);
  return name.length >= 4 && /\p{L}/u.test(name) && !/^(?:unknown|not (?:listed|specified)|n a|indeed|job bank|employer|company|confidential)$/.test(name) &&
    !/member employer|water resources association|water (?:and )?wastewater association/.test(name);
};
const expectedEmployer = job => saneEmployer(job.company) ? job.company : saneEmployer(job.employer) ? job.employer : null;
const employerMatches = (name, job) => saneEmployer(name) && (!expectedEmployer(job) || identity(name) === identity(expectedEmployer(job)));
function postingIdFromUrl(value) {
  try {
    const url = new URL(value);
    for (const [key, id] of url.searchParams) {
      if (/^(?:jobid|job_id|vacancyid|postingid|jk)$/i.test(key) && id && !/^echelon-/i.test(id)) return id;
    }
  } catch { /* no source-provided identifier */ }
  return null;
}
const targetId = job => job.postingId && !/^echelon-/i.test(String(job.postingId)) ? String(job.postingId) : postingIdFromUrl(job.sourceUrl);
const recordId = record => typeof record.identifier === "object" ? record.identifier?.value : record.identifier;
function specificLink(value, base) {
  try {
    const url = new URL(decodeHtmlEntities(value), base);
    if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443")) return false;
    if (postingIdFromUrl(url.toString())) return true;
    const parts = url.pathname.split("/").filter(Boolean);
    const genericTail = /^(?:careers?|jobs?|job-opportunities|opportunities|vacancies|employment|positions|job-board|list(?:ings?)?|search|results|all|openings|current|index(?:\.html?)?)$/i.test(parts.at(-1) ?? "");
    const pagination = /\/(?:page|pages)\/\d+\/?$/i.test(url.pathname);
    return /\.pdf$/i.test(url.pathname) || parts.length >= 2 && !genericTail && !pagination;
  } catch { return false; }
}
function collectJsonRecords(raw) {
  const records = [];
  function visit(value, depth = 0) {
    if (!value || typeof value !== "object") return;
    if (depth > 20 || records.length > 500) throw new Error("Posting metadata exceeds verification limit");
    if (Array.isArray(value)) { for (const item of value) visit(item, depth + 1); return; }
    const types = Array.isArray(value["@type"]) ? value["@type"] : [value["@type"]];
    if (types.some(type => type === "JobPosting" || type === "https://schema.org/JobPosting")) { records.push(value); return; }
    for (const child of Object.values(value)) visit(child, depth + 1);
  }
  for (const script of raw.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script\s*>/gi)) {
    let parsed;
    try { parsed = JSON.parse(script[1]); } catch { continue; }
    visit(parsed); // Traversal limits fail closed, never leave a partial match.
  }
  return records;
}

/** Exclude non-visible nodes without rewriting quoted opening-tag bytes. */
function withoutCommentScriptStyleNodes(raw) {
  const tokens = /<!--[\s\S]*?(?:-->|$)|<\/?([a-z][\w:-]*)\b(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi;
  const chunks = [];
  let end = 0, token;
  while ((token = tokens.exec(raw))) {
    const name = token[1]?.toLowerCase();
    // A whole tag is one token, so comment/script-like attribute data is
    // never examined as a node or sanitized into a different destination.
    if (name && (/^<\//.test(token[0]) || !/^(?:script|style)$/.test(name))) continue;
    chunks.push(raw.slice(end, token.index), " ");
    if (name) {
      // Script/style content is raw text, not nested evidence. An unclosed
      // node consumes the remaining input just like an unclosed comment.
      const closing = new RegExp(`</${name}\\s*>`, "gi");
      closing.lastIndex = tokens.lastIndex;
      tokens.lastIndex = closing.exec(raw) ? closing.lastIndex : raw.length;
    }
    end = tokens.lastIndex;
  }
  chunks.push(raw.slice(end));
  return chunks.join("");
}

/** Collect complete containers without browser repair or script/style evidence. */
function htmlContainers(raw, isRecord) {
  const records = [], stack = [];
  // Comments (including an unterminated tail) and script/style markup are not
  // visible evidence. Return cleaned records so every later check agrees.
  raw = withoutCommentScriptStyleNodes(raw);
  const tags = /<\/?([a-z][\w:-]*)\b(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi;
  for (const tag of raw.matchAll(tags)) {
    const name = tag[1].toLowerCase();
    if (/^<\//.test(tag[0])) {
      const index = stack.findLastIndex(entry => entry.name === name);
      if (index < 0) continue;
      const entry = stack[index];
      // Reject unbalanced nesting for evidence; forgiving browser repair is not proof.
      if (index === stack.length - 1 && entry.record) records.push(raw.slice(entry.start, tag.index + tag[0].length));
      stack.splice(index);
    } else if (!/\/\s*>$/.test(tag[0]) && !/^(?:area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/.test(name)) {
      const className = tag[0].match(/\bclass\s*=\s*["']([^"']*)["']/i)?.[1] ?? "";
      const record = isRecord(name, className, tag[0]);
      stack.push({ name, start: tag.index, record });
    }
  }
  return records;
}

/** Only complete explicit vacancy containers; never infer a record from page-wide title proximity. */
function htmlRecords(raw) {
  const records = htmlContainers(raw, (name, className, tag) => /^(?:article|li|tr)$/.test(name) ||
    /(?:^|\s)(?:job-card|job-listing|job-details|listing-item|vacancy|vacancy-card|job-posting)(?:\s|$)/i.test(className) ||
    /\bitemtype\s*=\s*["']https?:\/\/schema\.org\/JobPosting["']/i.test(tag));
  // An outer record containing other records is a list, not a single vacancy.
  return records.filter(record => !records.some(other => other !== record && record.includes(other)));
}
const anchorEntries = raw => [...raw.matchAll(/<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a\s*>/gi)];

function htmlAttribute(tag, name) {
  // Match real attributes, not a suffix such as data-href or text inside a
  // quoted value. Empty/boolean attributes differ from absent attributes.
  for (const match of tag.matchAll(/\s+([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)) {
    if (match[1].toLowerCase() === name) return decodeHtmlEntities(match[2] ?? match[3] ?? match[4] ?? "");
  }
  return null;
}

/** Visibility filtering is confined to actions in the two captured layouts. */
function visibleActionMarkup(raw) {
  raw = withoutCommentScriptStyleNodes(raw);
  const stack = [], chunks = [];
  let end = 0;
  // Quoted > characters are attribute data, not opening-tag terminators.
  // Keep this tokenization in sync with the action-anchor loop below.
  for (const tag of raw.matchAll(/<\/?([a-z][\w:-]*)\b(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi)) {
    const name = tag[1].toLowerCase(), hidden = stack.at(-1)?.hidden ?? false;
    if (!hidden) chunks.push(raw.slice(end, tag.index));
    if (/^<\//.test(tag[0])) {
      const index = stack.findLastIndex(entry => entry.name === name);
      if (index < 0) { if (!hidden) chunks.push(tag[0]); }
      else {
        if (!stack[index].hidden) chunks.push(tag[0]);
        stack.splice(index);
      }
    } else {
      const style = htmlAttribute(tag[0], "style") ?? "";
      const invisible = hidden || name === "template" || htmlAttribute(tag[0], "hidden") !== null ||
        htmlAttribute(tag[0], "aria-hidden")?.trim().toLowerCase() === "true" ||
        /(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*(?:hidden|collapse))\s*(?:!important\s*)?(?:;|$)/i.test(style);
      if (!invisible) chunks.push(tag[0]);
      if (!/\/\s*>$/.test(tag[0]) && !/^(?:area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/.test(name)) stack.push({ name, hidden: invisible });
    }
    end = tag.index + tag[0].length;
  }
  if (!stack.at(-1)?.hidden) chunks.push(raw.slice(end));
  return chunks.join("");
}

// These captured public layouts are not generic board approvals. Keep
// exact detail routes and all query parameters intact; never strip ATS queries.
function officialRoute(value) {
  try {
    const url = new URL(value);
    const site = regionalSites.get(url.hostname);
    const provider = site ? url.hostname : {
      "york.hua.hrsmart.com": "york",
      "jobs-emplois.ottawa.ca": "ottawa",
      "jobsearch.gov.mb.ca": "manitoba",
    }[url.hostname];
    if (!provider) return null;
    let id = null;
    if (url.protocol === "https:" && !url.username && !url.password && !url.port && !url.hash) {
      if (site && !url.search) id = url.pathname.match(site.path)?.[1] ?? null;
      if (provider === "york" && !url.search) id = url.pathname.match(/^\/hr\/ats\/Posting\/view\/(\d+)$/)?.[1] ?? null;
      if (provider === "ottawa" && !url.search) id = url.pathname.match(/^\/city-jobs\/job\/[^/]+\/(\d+)\/$/)?.[1] ?? null;
      if (provider === "manitoba" && /^\/(?:jow\/)?advancedResult\.action$/.test(url.pathname) && [...url.searchParams.keys()].length === 1 && /^\d+$/.test(url.searchParams.get("ID") ?? "")) id = url.searchParams.get("ID");
    }
    return { provider, url, id, site };
  } catch { return null; }
}

function singleField(record, id, plainJobText) {
  const containers = htmlContainers(record, (name, _, tag) => name === "div" && htmlAttribute(tag, "id") === id);
  return containers.length === 1 ? plainJobText(containers[0]) : null;
}

function yorkEvidence(job, raw, id, plainJobText, parseJobDates) {
  const visible = visibleActionMarkup(raw);
  const detail = singleField(visible, "job-detail", plainJobText);
  const title = singleField(visible, "job_details_ats_requisition_title", plainJobText);
  const date = singleField(visible, "job_details_f_close_date_0", plainJobText);
  const headings = [...visible.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi)];
  if (expectedEmployer(job) !== "York Region" || !detail?.includes("Department York Region") ||
      identity(title) !== identity(job.title) || headings.length !== 1 ||
      identity(plainJobText(headings[0][1])) !== identity(job.title + " - (" + id + ")") ||
      !/^[A-Za-z]+ \d{1,2}, \d{4}$/.test(date ?? "") ||
      !detail.includes("Please apply online by 5:00PM EST of the closing date indicated above.")) return null;
  const forms = htmlContainers(visible, (name, _, tag) => name === "form" && htmlAttribute(tag, "id") === "apply_online_form");
  if (forms.length !== 1 || htmlAttribute(forms[0].split(">")[0], "action") !== "/ats/apply_online.php") return null;
  const fields = [...forms[0].matchAll(/<input\b[^>]*>/gi)].filter(([tag]) => htmlAttribute(tag, "name") === "requisition_id");
  if (fields.length !== 1 || htmlAttribute(fields[0][0], "value") !== id || !forms[0].includes("Apply to this Job")) return null;
  const day = parseJobDates("Closing: " + date).closingAt?.toISOString().slice(0, 10);
  // Only York explicitly states 5 pm EST. Never infer a local closing time on other boards.
  return day ? { text: detail, closingAt: day + "T17:00:00-05:00" } : null;
}

function municipalDates(job, record, text, site, parseJobDates) {
  const fields = new Map();
  for (const [tag] of record.matchAll(/<meta\b[^>]*>/gi)) {
    const key = htmlAttribute(tag, "itemprop");
    if (!key) continue;
    if (fields.has(key)) return null;
    fields.set(key, htmlAttribute(tag, "content"));
  }
  if (fields.get("hiringOrganization") !== (site.tenant ?? site.company) ||
      fields.get("addressRegion") !== site.province || fields.get("addressCountry") !== "CA" ||
      fields.get("addressLocality") + ", " + site.province !== job.location ||
      (!waterRole(job.title) && !/\bDepartment: Saskatoon Water\b/i.test(text))) return null;
  const postedAt = fields.get("datePosted");
  if (!Number.isFinite(Date.parse(postedAt)) || (job.postedAt && Date.parse(postedAt) !== new Date(job.postedAt).getTime())) return null;
  const closingAt = fields.get("validThrough");
  // Waterloo publishes undated openings with live Apply links. Never invent a
  // deadline or discard an unrecognized one if the layout changes.
  if (site.tenant && !fields.has("validThrough") && !closingDateFields(text, parseJobDates).length) return { text, postedAt };
  // Only Saskatoon's own "Closing Date" field uses month/day/year. Regina
  // spells out the month. Both give the exact cutoff in UTC in validThrough.
  const fieldText = site.company === "City of Saskatoon"
    ? text.replace(/\bClosing Date:\s*(\d\d)\/(\d\d)\/(\d{4})\b/g, "Closing Date: $3-$1-$2") : text;
  const fieldsFound = closingDateFields(fieldText, parseJobDates).filter(field => field.explicit || field.date);
  if (fieldsFound.length !== 1 || !fieldsFound[0].date || !/\bUTC\b/.test(closingAt ?? "") ||
      Date.parse(fieldsFound[0].date) + 1 + 6 * 3600000 !== Date.parse(closingAt)) return null;
  return { text, postedAt, closingAt };
}

function officialDetailEvidence(job, raw, finalUrl, { plainJobText, parseJobDates }) {
  const source = officialRoute(job.sourceUrl), final = officialRoute(finalUrl);
  if (!source?.id || !final?.id || source.provider !== final.provider || source.id !== final.id ||
      (targetId(job) && targetId(job) !== source.id) || !expectedEmployer(job)) return null;
  if (source.provider === "york") return yorkEvidence(job, raw, source.id, plainJobText, parseJobDates);
  const successFactors = source.provider === "ottawa" || Boolean(source.site);
  const containers = htmlContainers(raw, (name, classes, tag) => name === "div" && (successFactors ?
    /(?:^|\s)jobDisplayShell(?:\s|$)/.test(classes) && /\bitemtype\s*=\s*["']https?:\/\/schema\.org\/JobPosting["']/i.test(tag) :
    /(?:^|\s)positionlisting(?:\s|$)/.test(classes) && /\bid\s*=\s*["']positionListing["']/i.test(tag)));
  if (containers.length !== 1) return null;
  const record = source.site ? visibleActionMarkup(containers[0]) : containers[0];
  const text = plainJobText(record), title = identity(job.title);
  if (!hasIdentity(text, expectedEmployer(job))) return null;
  if (successFactors) {
    if (identity(expectedEmployer(job)) !== identity(source.site?.company ?? "City of Ottawa")) return null;
  } else {
    // The captured bulletin advertises its hiring department as the fourth
    // paragraph after the role heading (classification, term, optional blank,
    // employer). Description prose and the global Manitoba masthead are not it.
    const header = record.match(/<h2\b[^>]*>[\s\S]*?<\/h2\s*>([\s\S]*?)Advertisement Number:/i)?.[1] ?? "";
    const paragraphs = [...header.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p\s*>/gi)];
    if (identity(plainJobText(paragraphs[3]?.[1] ?? "")) !== identity(expectedEmployer(job))) return null;
  }
  // The Manitoba bulletin now includes a disclosure button alongside Apply to.
  const headingMarkup = source.provider === "manitoba" ? record.replace(/<h3>\s*<button id="showOrHideEmailBodyButton"[^>]*>\+ Benefits<\/button><\/h3>/gi, "") : record;
  const headings = [...headingMarkup.matchAll(/<(h[1-6])\b[^>]*>([\s\S]*?)<\/\1\s*>/gi)]
    .map(match => ({ level: match[1].toLowerCase(), text: identity(plainJobText(match[2])) }));
  const saskatoon = source.provider === "careers.saskatoon.ca";
  if (saskatoon && headings[0]?.text === "position " + title) headings[0].text = title;
  const titleHeadings = headings.filter(heading => heading.level === (successFactors && !saskatoon ? "h1" : "h2") &&
    (!saskatoon || heading.text === title));
  if (titleHeadings.length !== 1 || titleHeadings[0].text !== title || headings.filter(heading => heading.text === title).length !== 1) return null;
  const sections = /^(?:job summary|education and experience|certifications and licences|knowledge|competencies skills and abilities|apply to)$/;
  const regionalSections = /^(?:the role|(?:additional )?duties responsibilities|(?:additional )?knowledge skills and abilities|position summary|key duties responsibilities|key qualifications|working other conditions|job summary|qualifications|requires security check)$/;
  if (headings.some(heading => heading.text !== title && !(source.site ? regionalSections : sections).test(heading.text))) return null;
  if (!successFactors && htmlContainers(record, (name, _classes, tag) => name === "div" && /\bid\s*=\s*["']bulletinTextArea["']/i.test(tag)).length !== 1) return null;
  const ids = [];
  for (const link of visibleActionMarkup(record).matchAll(/<a\b((?:[^"'<>]|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/a\s*>/gi)) {
    const classes = htmlAttribute(`<a${link[1]}>`, "class") ?? "";
    const label = identity(plainJobText(link[2]));
    // The captured Ottawa classes/label and Manitoba print label identify an
    // action even when its href no longer resembles the supported endpoint.
    const markedAction = successFactors ? /(?:^|\s)(?:apply|dialogApplyBtn)(?:\s|$)/.test(classes) || label === "apply now" : label === "printer friendly version";
    const href = htmlAttribute(`<a${link[1]}>`, "href");
    if (href === null) { if (markedAction) return null; continue; }
    let url;
    try { url = new URL(href, finalUrl); } catch { if (markedAction) return null; continue; }
    const linkedDetail = officialRoute(url.toString());
    if (linkedDetail?.id && (linkedDetail.provider !== source.provider || linkedDetail.id !== source.id)) return null;
    // Endpoint families still catch malformed unlabelled candidates. Every
    // identified action must satisfy the unchanged exact grammar below.
    const applyCandidate = markedAction || /^\/talentcommunity\/apply(?:\/|$)/i.test(url.pathname) || /^\/(?:jow\/)?generateBulletin(?:[./]|$)/i.test(url.pathname);
    if (!applyCandidate) continue;
    const id = successFactors ? url.pathname.match(/^\/talentcommunity\/apply\/(\d+)\/$/)?.[1] :
      /^\/(?:jow\/)?generateBulletin\.action$/.test(url.pathname) && [...url.searchParams.keys()].length === 1 ? url.searchParams.get("ID") : null;
    if (!id || url.origin !== final.url.origin || url.username || url.password || url.hash) return null;
    if (successFactors) {
      const params = [...url.searchParams];
      // No query is required. If supplied, only one supported locale is
      // allowed: identity selectors, redirects, unknowns and duplicates fail.
      if (params.length > 1 || params.some(([key, value]) => key !== "locale" || value !== (source.site ? "en_US" : "en_GB"))) return null;
    }
    ids.push(id);
  }
  // Repeated apply buttons for this one role are expected, not multiple jobs.
  if (!ids.length || ids.some(id => id !== source.id)) return null;
  if (source.site) return municipalDates(job, record, text, source.site, parseJobDates);
  const deadlines = closingDateFields(text, parseJobDates);
  if (deadlines.some(field => field.explicit && !field.date) ||
      new Set(deadlines.map(field => field.date).filter(Boolean)).size !== 1 || !parseJobDates(text).closingAt) return null;
  return { text };
}

/**
 * Return one positively identified record or null (unavailable, NOT a 404).
 * Unknown/text-only fixtures are deliberately insufficient: callers must retain
 * raw HTML or explicitly identify a specific PDF, as fetchJobDocument now does.
 */
export function matchPostingEvidence(job, document, { plainJobText, parseJobDates }) {
  const title = identity(job.title);
  if (!title) return null;
  const raw = typeof document.raw === "string" ? document.raw : "";
  const finalUrl = document.finalUrl ?? job.sourceUrl;
  // Recognized public hosts fail closed on roots, listings, redirects and
  // incomplete detail evidence; they must not fall through to generic cards.
  if (officialRoute(job.sourceUrl) || officialRoute(finalUrl)) return officialDetailEvidence(job, raw, finalUrl, { plainJobText, parseJobDates });
  const id = targetId(job);
  const jsonRecords = collectJsonRecords(raw);
  const epcor = job.sourceUrl.startsWith("https://jobs.jobvite.com/epcor/");
  const barrie = job.sourceUrl.startsWith("https://careers.barrie.ca/");
  const ocwa = job.sourceUrl.startsWith("https://ocwa.wd10.myworkdayjobs.com/");
  if ((epcor || barrie || ocwa) && (!jsonRecords.length || finalUrl !== job.sourceUrl)) return null;
  if (jsonRecords.length) {
    let matches = jsonRecords.filter(record => identity(record.title) === title &&
      employerMatches(typeof record.hiringOrganization === "string" ? record.hiringOrganization : record.hiringOrganization?.name, job));
    if (id) matches = matches.filter(record => String(recordId(record) ?? postingIdFromUrl(record.url)) === id);
    if (matches.length !== 1) return null;
    const record = matches[0];
    if (ocwa) {
      const requisition = job.sourceUrl.match(/\/en-US\/External\/job\/[\w%-]+\/[\w%-]+_(JR\d+)(?:-\d+)?$/)?.[1];
      const text = plainJobText(record.description);
      // Workday's date-only validThrough is the following day. Use the
      // employer's explicit application deadline, never grant an extra day.
      const dates = closingDateFields(text, parseJobDates).filter(field => field.explicit || field.date);
      const deadline = dates[0]?.date;
      if (!requisition || recordId(record) !== requisition || job.company !== "Ontario Clean Water Agency" ||
          record.jobLocation?.address?.addressCountry !== "Canada" || !text.includes("Application Deadline:") ||
          dates.length !== 1 || !deadline || !/^\d{4}-\d{2}-\d{2}$/.test(record.validThrough ?? "") ||
          Date.parse(record.validThrough) !== Date.parse(deadline) + 1) return null;
      return { text, postedAt: record.datePosted, closingAt: deadline };
    }
    if (barrie) {
      const code = job.sourceUrl.match(/^https:\/\/careers\.barrie\.ca\/careers\/[\w-]+-(CA-\d+-en)\/$/)?.[1];
      // The board currently gives some closing hours with no timezone. Never
      // convert those to a made-up instant or an undated opening.
      const fields = closingDateFields(plainJobText(record.description), parseJobDates);
      if (!code || code !== recordId(record) || job.company !== "City of Barrie" ||
          fields.some(field => field.explicit && !field.date && !record.validThrough)) return null;
    }
    if (epcor) {
      const id = job.sourceUrl.match(/^https:\/\/jobs\.jobvite\.com\/epcor\/job\/([A-Za-z0-9]+)$/)?.[1];
      const location = record.jobLocation?.[0]?.address;
      const actions = [...visibleActionMarkup(raw).matchAll(/<a\b(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi)]
        .map(([tag]) => ({ href: htmlAttribute(tag, "href"), classes: htmlAttribute(tag, "class") }))
        .filter(({ href, classes }) => /(?:^|\s)jv-button-apply(?:\s|$)/.test(classes ?? "") || /\/apply\b/.test(href ?? ""));
      if (job.company !== "EPCOR" || !id || record.identifier !== id || !actions.length ||
          actions.some(action => action.href !== "/epcor/job/" + id + "/apply") ||
          location?.addressCountry !== "Canada" || location.addressLocality + ", " + location.addressRegion !== job.location ||
          !waterRole(record.title + " " + plainJobText(record.description))) return null;
    }
    return { text: plainJobText(record.description ?? ""), postedAt: record.datePosted, closingAt: record.validThrough };
  }
  const employer = expectedEmployer(job);
  // The transport sets isPdf from the bytes, not an untrusted Content-Type.
  const isPdf = document.isPdf === true;
  if (isPdf) {
    // Format alone does not prove a single vacancy. Require one explicit title
    // header; unknown layouts and recruitment bulletins remain unavailable.
    if (!employer || !hasIdentity(document.text, job.title) || !hasIdentity(document.text, employer)) return null;
    const titles = [...document.text.matchAll(/(?:^|\n|\s)(?:job title|position title|position|vacancy title|role title)\s*:\s*([^\n]+?)(?=\s+(?:job title|position title|position|vacancy title|role title|application deadline|apply by|closing(?: date)?|posted(?: date)?)\s*:|\s+open until filled\b|\n|$)/gi)]
      .map(match => identity(match[1]));
    if (titles.length !== 1 || titles[0] !== title || /\b(?:vacancies|multiple positions|recruitment bulletin|positions available|current openings)\b/i.test(document.text)) return null;
    const dates = closingDates(document.text, parseJobDates);
    if (dates.size > 1) return null;
    return { text: document.text };
  }
  if (!raw || !employer) return null;
  const matches = htmlRecords(raw).filter(record => {
    const text = plainJobText(record);
    if (!hasIdentity(text, employer)) return false;
    const headings = [...record.matchAll(/<(?:h[1-6]|dt)\b[^>]*>([\s\S]*?)<\/(?:h[1-6]|dt)\s*>/gi)].map(match => identity(plainJobText(match[1])));
    const roleHeading = headings.includes(title);
    const sectionHeading = /^(?:responsibilities|qualifications|requirements|duties|key duties|key responsibilities|essential qualifications|preferred qualifications|education|experience|skills|benefits|salary|compensation|working conditions|job description|about (?:us|the (?:role|position|organization))|how to apply|application process|equal opportunity|employment equity|contact(?: us)?|location|hours|schedule)$/;
    const roleHeadings = headings.filter(heading => heading !== identity(employer) && !sectionHeading.test(heading));
    // Multiple role headings without separate containers cannot scope a date.
    if (new Set(roleHeadings).size > 1 || closingDates(text, parseJobDates).size > 1) return false;
    const links = anchorEntries(record);
    const linkedRoles = links.filter(link => specificLink(link[1], finalUrl)).map(link => identity(plainJobText(link[2]))).filter(label => label && !/^(?:apply(?: now)?|download|details|view(?: details)?|learn more|here)$/.test(label));
    if (new Set(linkedRoles).size > 1) return false;
    const roleLink = links.some(link => identity(plainJobText(link[2])) === title && specificLink(link[1], finalUrl));
    if (!roleHeading && !roleLink) return false;
    if (id) {
      const identifier = record.match(/\bdata-(?:job-id|posting-id|vacancy-id)\s*=\s*["']([^"']+)["']/i)?.[1];
      const linkedId = links.some(link => { try { return postingIdFromUrl(new URL(decodeHtmlEntities(link[1]), finalUrl).toString()) === id; } catch { return false; } });
      if (identifier !== id && !linkedId) return false;
    }
    // A generic careers URL needs a specific role link or a complete dated
    // vacancy record. A bare heading/employer on a board remains ambiguous.
    return roleLink || Boolean(parseJobDates(text).closingAt);
  });
  return matches.length === 1 ? { text: plainJobText(matches[0]) } : null;
}

function closingDateFields(text, parseJobDates) {
  const labels = [...text.matchAll(/\b(?:application deadline|applications? (?:close|due)|closing(?: date)?|deadline|apply (?:by|before))\b/gi)];
  return labels.map((label, index) => {
    const field = text.slice(label.index, labels[index + 1]?.index);
    // A labelled field must parse independently. "Once the closing date has
    // passed" is incidental prose, not an unsupported second deadline.
    return { explicit: /^\s*[:\-]/.test(field.slice(label[0].length)), date: parseJobDates(field).closingAt?.toISOString() };
  });
}
function closingDates(text, parseJobDates) {
  return new Set(closingDateFields(text, parseJobDates).map(field => field.date).filter(Boolean));
}

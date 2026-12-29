import { afterEach, describe, expect, it, vi } from "vitest";
import { ingestMunicipal } from "./scripts/fetchJobsMunicipal.mjs";
import { verifyJob, plainJobText } from "./scripts/jobVerification.mjs";

type Candidate = Parameters<typeof verifyJob>[0] & { location: string; province: string; sourceName: string };
const now = new Date("2026-12-19T12:00:00Z");
const posted = "Fri Dec 11 00:00:00 UTC 2026";
const valid = "Fri Dec 25 06:00:00 UTC 2026";

// Synthetic equivalents of the Dec 19 public listing and vacancy layouts.
// No job applications, customer data, network calls or persistent writes.
async function scan(pages: Record<string, string>) {
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.stubGlobal("fetch", vi.fn(async (url: string) =>
    new Response(pages[new URL(url).hostname] ?? "<title>An error has occurred.</title>")));
  const jobs: Candidate[] = [];
  const result = await ingestMunicipal(async job => { jobs.push(job as Candidate); });
  return { jobs, ...result };
}

const verify = (job: Candidate, html: string, date = now, url = job.sourceUrl) =>
  verifyJob(job, { now: date, fetchDocument: async () => ({ missing: false, text: plainJobText(html), raw: html, finalUrl: url }) });

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const sites = [
  { host: "jobs.regina.ca", company: "City of Regina", city: "Regina", province: "SK", title: "Lead, Water Operations" },
  { host: "careers.saskatoon.ca", company: "City of Saskatoon", city: "Saskatoon", province: "SK", title: "Millwright" },
  { host: "careers.regionofwaterloo.ca", company: "Region of Waterloo", city: "Kitchener", province: "ON", title: "Water Analyst" },
];

function regional(site: typeof sites[number]) {
  const { host, company, city, province, title } = site;
  const saskatoon = city === "Saskatoon";
  const tenant = province === "ON" ? "theregio03" : company;
  const department = saskatoon ? "Department: Saskatoon Water" : "Department: Public Works";
  const url = "https://" + host + (province === "ON" ? "/RoW" : "") + "/job/Example/123/";
  const feed = `<rss><channel><title>${tenant} - Custom Search (water)</title>
    <link>https://${host}/feeds/(water)/?locale=en_US</link><lastBuildDate>${posted}</lastBuildDate>
    <item><title><![CDATA[${title} (${city}, ${province}, CA)]]></title>
      <description><![CDATA[<p>${department}</p>]]></description>
      <link>${url}?feedId=null&amp;utm_medium=rss</link><pubDate>${posted}</pubDate></item></channel></rss>`;
  const detail = `<div class="jobDisplayShell" itemtype="http://schema.org/JobPosting">
    <meta itemprop="hiringOrganization" content="${tenant}"><meta itemprop="datePosted" content="${posted}">
    <meta itemprop="addressCountry" content="CA"><meta itemprop="addressRegion" content="${province}">
    <meta itemprop="addressLocality" content="${city}">
    ${saskatoon ? "<h2>Position: Millwright</h2>" : "<h1>" + title + "</h1>"}
    <p>${department}</p><p>${company}</p>
    ${province === "ON" ? "" : '<meta itemprop="validThrough" content="' + valid + '"><p>Closing Date: ' + (saskatoon ? "12/24/2026" : "December 24, 2026") + "</p>"}
    <a href="/talentcommunity/apply/123/?locale=en_US">Apply now</a></div>`;
  return { url, feed, detail };
}

describe("municipal water source recovery", () => {
  it.each(sites)("matches $city vacancy, location, application ID, employer and exact cutoff", async site => {
    const { url, feed, detail } = regional(site);
    const { jobs, sourceOutcomes } = await scan({ [site.host]: feed });
    expect(sourceOutcomes).toContainEqual({ source: site.company, count: 1, status: "success" });
    expect(jobs).toHaveLength(1);
    const [job] = jobs;
    expect(job).toMatchObject({ title: site.title, province: site.province, location: site.city + ", " + site.province, sourceUrl: url });
    expect(await verify(job, detail)).toEqual({ status: "verified", postedAt: new Date(posted), closingAt: site.province === "SK" ? new Date(valid) : null });
    if (site.province === "SK") {
      expect((await verify(job, detail, new Date("2026-12-25T06:00:01Z"))).status).toBe("expired");
      expect((await verify(job, detail.replace(valid, "Thu Dec 24 06:00:00 UTC 2026"))).status).toBe("unavailable");
    }
    for (const bad of [
      detail.replace("/apply/123", "/apply/999"), detail.replace("<a ", "<a hidden "),
      detail.replace("locale=en_US", "locale=en_US&job=456"), detail.replace(site.company, "Other City"),
      detail.replace('content="CA"', 'content="US"'), detail + detail,
    ]) expect((await verify(job, bad)).status).toBe("unavailable");
    expect((await verify(job, detail, now, url.replace("/123/", "/456/"))).status).toBe("unavailable");
  });

  it("rejects unknown selectors, wrong-channel data, malformed feeds and shell pages", async () => {
    const { feed } = regional(sites[0]);
    const result = await scan({
      [sites[0].host]: feed.replace("feedId=null", "feedId=null&amp;JobID=456"),
      [sites[1].host]: feed, [sites[2].host]: "<html>Sign in to see vacancies</html>",
      "www.epcor.com": '{"jobListing":{"total":2,"requisitions":[]}}',
      "cityofhamilton.bamboohr.com": '{"meta":{"totalCount":3},"result":[]}',
      "int.brantford.ca": '{"Values":{}}',
      "york.hua.hrsmart.com": "<title>Page Not Found</title>",
      "www.gojobs.gov.on.ca": '<meta http-equiv="refresh" content="0;url=/Search.aspx">',
    });
    expect(result).toMatchObject({ successfulSources: 0, failedSources: 20, jobs: [] });
  });

  it("rejects recreation and Watercraft titles and accepts honest empty inventory", async () => {
    const result = await scan({
      "cityofhamilton.bamboohr.com": JSON.stringify({ meta: { totalCount: 1 }, result: [{ jobOpeningName: "Water Fitness Instructor", id: "123" }] }),
      "int.brantford.ca": JSON.stringify({ Values: { "full-time": [], "part-time": [] } }),
      "jobsearch.gov.mb.ca": '<table id="results_list_table"><tr id="456"><td>123</td><td>Watercraft Inspector</td><td>Parks</td><td>Winnipeg</td><td></td><td></td></tr></table>',
      "www.edmonton.ca": 'Featured Job Postings <a href="https://recruitment.edmonton.ca/job/123/Maintenance">Seasonal lifeguard</a>',
    });
    expect(result).toMatchObject({ successfulSources: 4, jobs: [] });
  });

  it("keeps City of Calgary, iCIMS, PeopleSoft and Cambridge ATS selectors and closing columns", async () => {
    const selector = "Page=HRS_APP_JBPST_FL&JobOpeningId=28&PostingSeq=1&SiteId=2";
    const ps = '<a href="/job?' + selector.replaceAll("&", "&amp;") + '">Water Operator</a>';
    const icims = '<a href="/jobs/12/water/job?mode=job&amp;mobile=false">Wastewater Technician</a>';
    const { jobs } = await scan({
      "www.calgary.ca": '<tr><td><a class="job-title" href="https://recruiting.calgary.ca/jobs?' + selector + '">Senior Operator, Wastewater Collection</a></td><td>Closing date: 2027/01/08</td></tr>',
      "www.cambridge.ca": '<tr><td><a href="https://career17.sapsf.com/sfcareer/jobreqcareer?jobId=82&amp;company=corporcamb">Water Analyst</a></td><td>12/08/2026</td><td>01/08/2027</td></tr>',
      "careers-guelph.icims.com": icims, "careers-peelregion.icims.com": icims, "careers.surrey.ca": ps,
      "careers.metrovancouver.org": ps, "recruitregion.durham.ca": ps, "careers.winnipeg.ca": ps,
    });
    expect(jobs).toHaveLength(8);
    expect(jobs.filter(job => job.sourceUrl.endsWith(selector))).toHaveLength(5);
    expect(jobs.filter(job => job.sourceUrl.endsWith("?mode=job&mobile=false"))).toHaveLength(2);
    expect(jobs.some(job => job.sourceUrl.endsWith("?jobId=82&company=corporcamb"))).toBe(true);
    for (const job of jobs.filter(job => ["City of Calgary", "City of Cambridge"].includes(job.company!))) {
      expect(job.closingAt).toEqual(new Date("2027-01-08T23:59:59.999Z"));
    }
  });

  it("uses the explicit York Region 5 pm EST deadline and requires the matching application", async () => {
    const { jobs: [job] } = await scan({
      "york.hua.hrsmart.com": `<table id="jobSearchResultsGrid_table"><tr><td>928</td><td><a href="/hr/ats/Posting/view/928">Technician</a></td>
        <td>Permanent Full-Time</td><td>Water and Waste Water</td><td>Plant, Newmarket, ON, CA</td><td>Utilities</td><td>December 11, 2026</td><td>December 24, 2026</td></tr></table>`,
    });
    expect(job.location).toBe("Newmarket, ON");
    expect(job.postedAt).toEqual(new Date("2026-12-11T00:00:00Z"));
    const detail = `<h2>Technician - (928)</h2><div id="job-detail"><div id="job_details_ats_requisition_title">Technician</div>
      Department York Region <div id="job_details_f_close_date_0">December 24, 2026</div>
      <p>Please apply online by 5:00PM EST of the closing date indicated above.</p>
      <form id="apply_online_form" action="/ats/apply_online.php"><input type="hidden" name="requisition_id" value="928"><button>Apply to this Job</button></form></div>`;
    expect((await verify(job, detail)).closingAt).toEqual(new Date("2026-12-24T22:00:00Z"));
    for (const bad of [detail.replace('value="928"', 'value="927"'), detail.replace("5:00PM EST", "5 PM"), detail.replace("York Region", "Other")]) {
      expect((await verify(job, bad)).status).toBe("unavailable");
    }
  });

  it("only passes public EPCOR Canadian water vacancies with matching Jobvite records and applications", async () => {
    const row = { title: "Maintenance Shift Lead", location: "Wastewater Treatment Plant", locationCountry: "Canada",
      locationCity: "Regina", locationState: "Saskatchewan", jobState: "Open", postingType: "External", eId: "Ab12",
      detailLink: "https://app.jobvite.com/CompanyJobs/Job.aspx?j=Ab12", internalOnly: false, private: false,
      jobType: "Temporary", createdBy: { name: "excluded" } };
    const requisitions = [row, { ...row, locationCountry: "United States" }, { ...row, private: true }, { ...row, internalOnly: true }, { ...row, location: "Warehouse" }];
    const { jobs } = await scan({ "www.epcor.com": JSON.stringify({ jobListing: { requisitions, total: requisitions.length } }) });
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({ province: "SK", jobType: "contract", sourceUrl: "https://jobs.jobvite.com/epcor/job/Ab12" });
    expect(jobs[0]).not.toHaveProperty("createdBy");
    const detail = `<script type="application/ld+json">${JSON.stringify({ "@type": "JobPosting", identifier: "Ab12", title: row.title,
      description: "Maintain wastewater treatment equipment", hiringOrganization: "EPCOR",
      jobLocation: [{ address: { addressLocality: "Regina", addressRegion: "Saskatchewan", addressCountry: "Canada" } }] })}</script>
      <a class="jv-button-apply" href="/epcor/job/Ab12/apply">Apply now</a>`;
    expect((await verify(jobs[0], detail)).status).toBe("verified");
    for (const bad of [detail.replace("Ab12/apply", "Other/apply"), detail.replace("Regina", "Calgary"), detail.replace("<a ", "<a hidden "), detail.replace("Ab12", "Other")]) {
      expect((await verify(jobs[0], bad)).status).toBe("unavailable");
    }
  });

  it("uses Workday's public OCWA search, requisition ID and printed deadline", async () => {
    const row = { title: "W & WW Operator", locationsText: "Plant", externalPath: "/job/Plant/W---WW-Operator_JR123-1", bulletFields: ["JR123"] };
    const { jobs: [job] } = await scan({ "ocwa.wd10.myworkdayjobs.com": JSON.stringify({ total: 1, jobPostings: [row] }) });
    expect(fetch).toHaveBeenCalledWith("https://ocwa.wd10.myworkdayjobs.com/wday/cxs/ocwa/External/jobs", expect.objectContaining({
      method: "POST", redirect: "error", body: JSON.stringify({ appliedFacets: {}, limit: 20, offset: 0, searchText: "" }),
    }));
    expect(job).toMatchObject({ company: "Ontario Clean Water Agency", title: row.title, province: "ON", sourceUrl: "https://ocwa.wd10.myworkdayjobs.com/en-US/External" + row.externalPath });
    const detail = '<script type="application/ld+json">' + JSON.stringify({ "@type": "JobPosting", title: "W &amp; WW Operator",
      hiringOrganization: { name: job.company }, identifier: { value: "JR123" }, jobLocation: { address: { addressCountry: "Canada" } },
      description: "Application Deadline: 2026-12-24 Position Title: W & WW Operator", validThrough: "2026-12-25" }) + "</script>";
    expect(await verify(job, detail)).toMatchObject({ status: "verified", closingAt: new Date("2026-12-24T23:59:59.999Z") });
    expect((await verify(job, detail, new Date("2026-12-25T00:00:00Z"))).status).toBe("expired");
    for (const bad of [detail.replace("JR123", "JR124"), detail.replace("12-25", "12-26"), detail.replace("Canada", "US")]) {
      expect((await verify(job, bad)).status).toBe("unavailable");
    }
  });

  it("keeps Manitoba's Benefits toggle separate from titles or second vacancies", async () => {
    const row = '<table id="results_list_table"><tr id="456"><td>123</td><td>Water Engineer</td><td>Water Department</td><td>Winnipeg</td><td>2026-12-11</td><td>2026-12-24</td></tr></table>';
    const { jobs: [job] } = await scan({ "jobsearch.gov.mb.ca": row });
    const detail = '<div class="positionlisting" id="positionListing"><div id="bulletinTextArea"><h2>Water Engineer</h2>' +
      '<p>Technical</p><p>Permanent</p><p></p><p>Water Department</p><p>Advertisement Number: 123</p><p>Closing Date: December 24, 2026</p>' +
      '<h3> <button id="showOrHideEmailBodyButton">+ Benefits</button></h3><a href="generateBulletin.action?ID=456">Printer Friendly Version</a></div></div>';
    expect((await verify(job, detail)).status).toBe("verified");
    expect((await verify(job, detail.replace("+ Benefits", "Water Analyst"))).status).toBe("unavailable");
  });

  it("reads Barrie job context and holds unsupported local deadlines", async () => {
    const context = { company: [0, "City of Barrie"], jobCode: [0, "CA-22-en"], title: [0, "Water Operator"],
      jobPath: [0, "/water-operator-CA-22-en"], jobType: [0, "Co-op or Student"] };
    const props = JSON.stringify({ jobs: [1, [[0, { path: context.jobPath, context: [0, context] }]]] }).replaceAll('"', "&quot;");
    const { jobs: [job] } = await scan({ "careers.barrie.ca": `<astro-island props="${props}"></astro-island>` });
    expect(job.sourceUrl).toBe("https://careers.barrie.ca/careers/water-operator-CA-22-en/");
    const detail = `<script type="application/ld+json">${JSON.stringify({ "@type": "JobPosting", identifier: { value: "CA-22-en" }, title: "Water Operator",
      hiringOrganization: "City of Barrie", description: "Application Deadline: Friday, January 8, 2027 at 4 pm" })}</script>`;
    expect((await verify(job, detail)).status).toBe("unavailable");
  });
});

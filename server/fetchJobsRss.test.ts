import { afterEach, describe, expect, it, vi } from "vitest";
import { ingestRss } from "./scripts/fetchJobsRss.mjs";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("RSS parser compatibility", () => {
  it("ingests RSS CDATA and Atom attributes, arrays, entities and dates without network or database access", async () => {
    const rss = `<?xml version="1.0"?>
      <rss version="2.0"><channel><item>
        <title><![CDATA[Water &amp; Wastewater Operator]]></title>
        <link>https://jobs.example.test/owwa</link>
        <description><![CDATA[<p>Operate &amp; maintain treatment systems.</p>]]></description>
        <job-location><![CDATA[Toronto, Ontario]]></job-location>
        <pubDate>Tue, 01 Dec 2026 12:00:00 GMT</pubDate>
      </item></channel></rss>`;
    const atom = `<?xml version="1.0"?>
      <feed xmlns="http://www.w3.org/2005/Atom">
        <entry>
          <title><![CDATA[Water Treatment Operator]]></title>
          <link rel="self" href="https://jobs.example.test/api/1"/>
          <link rel="alternate" href="https://jobs.example.test/1?a=1&amp;b=2"/>
          <summary><![CDATA[<strong>Employer:</strong> City Water<br/>
            <strong>Location:</strong> Calgary, Alberta<br/>
            <strong>Salary:</strong> $35 hourly<br/>
            Closing: 2026-12-15]]></summary>
          <published>2026-12-01T10:00:00Z</published>
        </entry>
        <entry>
          <title>Wastewater &amp; Distribution Operator</title>
          <link href="https://jobs.example.test/2"/>
          <summary>Maintain water systems.</summary>
          <published>2026-11-30T09:00:00Z</published>
        </entry>
      </feed>`;
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url === "https://owwa.ca/feed/?post_type=job_listing") return new Response(rss);
      if (url.startsWith("https://www.jobbank.gc.ca/jobsearch/feed/jobSearchRSSfeed?")) return new Response(atom);
      throw new Error("Unexpected feed URL; live fetch is forbidden");
    });
    vi.stubGlobal("fetch", fetchMock);
    const upsertJob = vi.fn().mockResolvedValue(undefined);

    const result = await ingestRss(upsertJob);

    expect(fetchMock).toHaveBeenCalledTimes(7);
    expect(result).toMatchObject({ errors: [], totalFetched: 3, successfulSources: 7, failedSources: 0 });
    expect(upsertJob).toHaveBeenCalledTimes(3); // Atom jobs repeat across six feeds.
    expect(upsertJob).toHaveBeenCalledWith(expect.objectContaining({
      title: "Water & Wastewater Operator",
      sourceUrl: "https://jobs.example.test/owwa",
      description: "Operate & maintain treatment systems.",
      location: "Toronto, Ontario",
      province: "ON",
      sourceName: "OWWA",
      postedAt: new Date("2026-12-01T12:00:00Z"),
    }));
    expect(upsertJob).toHaveBeenCalledWith(expect.objectContaining({
      title: "Water Treatment Operator",
      sourceUrl: "https://jobs.example.test/1?a=1&b=2",
      company: "City Water",
      location: "Calgary, Alberta",
      province: "AB",
      salary: "35 hourly",
      postedAt: new Date("2026-12-01T10:00:00Z"),
      closingAt: new Date("2026-12-15T23:59:59.999Z"),
    }));
    expect(upsertJob).toHaveBeenCalledWith(expect.objectContaining({
      title: "Wastewater & Distribution Operator",
      sourceUrl: "https://jobs.example.test/2",
      postedAt: new Date("2026-11-30T09:00:00Z"),
    }));
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import { ingestRss } from "./scripts/fetchJobsRss.mjs";

afterEach(() => vi.unstubAllGlobals());

async function ingestItem(fields: string) {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => new Response(
    url.includes("owwa.ca")
      ? `<rss xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel><item><title>Water Operator</title><link>https://fixture.echelon.test/job/operator</link><description>Water treatment opportunity.</description>${fields}</item></channel></rss>`
      : "<feed></feed>",
    { status: 200 },
  )));
  const collect = vi.fn();
  await ingestRss(collect);
  expect(collect).toHaveBeenCalledTimes(1);
  return collect.mock.calls[0][0];
}

describe("OWWA full vacancy province evidence", () => {
  it("uses explicit province beyond both RSS summary and stored description limit", async () => {
    const job = await ingestItem(`<content:encoded><![CDATA[<p>${"Water operations. ".repeat(40)}Work in Alberta.</p>]]></content:encoded>`);
    expect(job.province).toBe("AB");
    expect(job.description).toBe("Water treatment opportunity.");
    expect(job.location).toBeNull();
  });
  it("keeps structured location ahead of full-content prose", async () => {
    expect((await ingestItem("<job-location>Toronto, ON</job-location><content:encoded>Supplier in Alberta.</content:encoded>")).province).toBe("ON");
  });
  it("preserves the existing Ontario fallback with no regional evidence", async () => {
    expect((await ingestItem("")).province).toBe("ON");
  });
  it("uses full province names only for prose, not ordinary on or ab text", async () => {
    expect((await ingestItem("<content:encoded>Work on equipment with AB testing.</content:encoded>")).province).toBe("ON");
  });
  it("retains valid regional evidence when optional body has an invalid code point", async () => {
    expect((await ingestItem("<content:encoded><![CDATA[Work in Alberta. &#x110000;]]></content:encoded>")).province).toBe("AB");
  });
  it("does not erase province between encoded literal comparison signs", async () => {
    expect((await ingestItem("<content:encoded><![CDATA[Travel &lt;10% in Alberta; lifting &gt;20 kg.]]></content:encoded>")).province).toBe("AB");
  });
  it("ignores province names in markup attributes", async () => {
    expect((await ingestItem('<content:encoded><![CDATA[<p title="Ontario">Work in Alberta.</p>]]></content:encoded>')).province).toBe("AB");
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import { createUSOpeningsReader, parseUSOpenings } from "./usOperatorJobs";

const today = Date.parse("2026-12-24T12:00:00Z");
const example = {
  id: "744000000000001", name: "Water Treatment Plant Operator", visibility: "PUBLIC",
  company: { identifier: "Veolia" }, releasedDate: "2026-12-22T12:00:00Z",
  location: { country: "us", region: "CA", city: "Example City" },
  customField: [{ fieldId: "6386112d62c4f0198adaf06e", valueId: "muniWaterUS" }],
  typeOfEmployment: { label: "Full-time" },
  ref: "https://invalid.example/unsuitable", description: "Other fields must stay off the public response",
};
const plantId = "33959d55-4dfe-41b9-83ae-85589c057110";
const plant = {
  id: plantId, text: "Wastewater Treatment Operator (Trainee)", country: "US", createdAt: today - 12_000,
  categories: { team: "Water/Wastewater Plant Operations", commitment: "Part-time", location: "Example, NY" },
  hostedUrl: "https://jobs.lever.co/woodardcurran/" + plantId, applyUrl: "https://example.invalid/apply",
};
const asResponse = (payload: unknown) => new Response(JSON.stringify(payload));

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("US public employer postings", () => {
  it("sends only public metadata, deduplicates jobs and constructs safe employer links", () => {
    const recent = { ...example, id: "744000000000002", releasedDate: "2026-12-24T11:00:00Z" };
    const result = parseUSOpenings({ content: [example, recent, example] }, today);
    expect(result.map(job => job.id)).toEqual([example.id, recent.id]);
    expect(result[0]).toEqual({
      expires: Date.parse(example.releasedDate) + 21 * 86_400_000,
      id: example.id, title: example.name, state: "CA", city: "Example City", employer: "Veolia",
      schedule: "Full-time", stream: "water-treatment", posted: "2026-12-22T12:00:00.000Z",
      href: "https://jobs.smartrecruiters.com/Veolia/744000000000001",
    });
  });

  it("drops untrusted, out-of-scope, stale, future and closed positions", () => {
    const rejected = [
      { visibility: "INTERNAL" }, { company: { identifier: "Other" } }, { id: "../apply" }, { active: false },
      { customField: [] }, { name: "Senior Financial Analyst" }, { name: "Forklift Operator" },
      { location: { ...example.location, region: "ZZ" } }, { location: { ...example.location, country: "ca" } },
      { name: "<b>Water Operator</b>" }, { releasedDate: "2026-12-03T12:00:00Z" },
      { releasedDate: "2026-12-24T12:00:01Z" }, { expirationDate: "2026-12-24T12:00:00Z" },
    ];
    const content = [example, ...rejected.map((change, i) => ({ ...example, id: String(123456 + i), ...change }))];
    expect(parseUSOpenings({ content }, today).map(job => job.id)).toEqual([example.id]);
    expect(parseUSOpenings({ content: [] }, today)).toEqual([]);
    expect(() => parseUSOpenings({ content: [{ unknown: true }] }, today)).toThrow();
  });

  it.each([
    ["Operator I", null], ["Certified Water/Wastewater Plant Operator", null],
    ["Lead Water and Wastewater Operator", null],
    ["Collections System Technician", "wastewater-collection"],
    ["Wastewater Operator in Training", "wastewater-treatment"],
    ["Water Distribution Operator II", "water-distribution"],
    ["Water Treatment Plant Operator", "water-treatment"],
  ])("classifies %s only when the stream is identified", (name, stream) => {
    expect(parseUSOpenings({ content: [{ ...example, name }] }, today)[0].stream).toBe(stream);
  });

  it("only accepts unmodified employer destinations and US plant positions", () => {
    expect(parseUSOpenings([plant], today, "Woodard & Curran")[0]).toMatchObject({
      employer: "Woodard & Curran", stream: "wastewater-treatment", state: "NY", href: plant.hostedUrl,
    });
    expect(parseUSOpenings([
      { ...plant, createdAt: today + 1 },
      { ...plant, categories: { ...plant.categories, team: "IT" } },
      { ...plant, categories: { ...plant.categories, location: "Example, ZZ" } },
      { ...plant, hostedUrl: "https://example.invalid/apply" },
      { ...plant, country: "CA" }, { ...plant, id: "../redirect" },
    ], today, "Woodard & Curran")).toEqual([]);
  });

  it("coalesces requests, merges by recency and drops expired postings even on cache hits", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(today);
    const expiring = { ...example, expirationDate: new Date(today + 1000).toISOString() };
    const fetchFeed = vi.fn().mockResolvedValueOnce(asResponse({ content: [expiring] }))
      .mockResolvedValueOnce(asResponse([plant]));
    vi.stubGlobal("fetch", fetchFeed);
    const read = createUSOpeningsReader();
    const results = await Promise.all([read(), read(), read()]);
    expect(results.every(r => r.jobs.length === 2)).toBe(true);
    expect(results[0].jobs.map(job => job.id)).toEqual([plant.id, example.id]);
    expect(results[0].unavailable).toEqual([]);
    expect(results[0].jobs[0]).not.toHaveProperty("applyUrl");
    expect(results[0].jobs[1]).not.toHaveProperty("expires");
    expect(fetchFeed).toHaveBeenCalledWith(
      "https://api.smartrecruiters.com/v1/companies/Veolia/postings?country=us&custom_field.6386112d62c4f0198adaf06e=muniWaterUS&limit=100",
      expect.objectContaining({ redirect: "error" }),
    );
    expect(fetchFeed).toHaveBeenCalledWith("https://api.lever.co/v0/postings/woodardcurran?mode=json",
      expect.objectContaining({ redirect: "error" }));
    vi.setSystemTime(today + 1000);
    expect((await read()).jobs.map(job => job.id)).toEqual([plant.id]);
    expect(fetchFeed).toHaveBeenCalledTimes(2);
  });

  it("keeps working feeds, retires stale listings and backs off after full failure", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(today);
    const fetchFeed = vi.fn().mockResolvedValueOnce(asResponse({ content: [example] }))
      .mockRejectedValueOnce(new Error("transport detail")).mockRejectedValueOnce(new Error("first failed"))
      .mockRejectedValueOnce(new Error("second failed")).mockResolvedValueOnce(asResponse({ content: [] }))
      .mockResolvedValueOnce(asResponse([plant]));
    vi.stubGlobal("fetch", fetchFeed);
    const read = createUSOpeningsReader();
    expect((await read()).unavailable).toEqual(["Woodard & Curran"]);
    expect((await read()).jobs.map(job => job.id)).toEqual([example.id]);
    vi.setSystemTime(today + 300_000);
    await expect(read()).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE", message: "US job listings are temporarily unavailable." });
    await expect(read()).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE" });
    expect(fetchFeed).toHaveBeenCalledTimes(4);
    vi.setSystemTime(today + 330_000);
    expect((await read()).jobs[0].id).toBe(plant.id);
  });

  it("bounds upstream failures, including missing and misleading size headers", async () => {
    for (const response of [new Response("oops", { status: 502 }), new Response("invalid JSON"),
      new Response('{"content":[]}', { headers: { "content-length": "1000001" } }),
      new Response('{"content":[]}' + " ".repeat(1_000_000))]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(response).mockRejectedValueOnce(new Error("down")));
      await expect(createUSOpeningsReader()()).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE" });
    }
  });
});

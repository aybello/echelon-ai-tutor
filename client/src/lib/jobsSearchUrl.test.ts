import { describe, expect, it } from "vitest";
import { jobsQueryHref, readJobsQuery } from "./jobsSearchUrl";

const provinces = [null, "ON", "BC", "AB", "SK", "MB", "other"] as const;

describe("a jobs search kept in the page address", () => {
  it("reads nothing from a plain address", () => {
    expect(readJobsQuery("", provinces)).toEqual({ keyword: "", location: "", province: null, page: 1 });
  });

  it("reads a full search back exactly as it was written", () => {
    const query = { keyword: "treatment operator", location: "Thunder Bay", province: "ON", page: 3 };
    const href = jobsQueryHref("/jobs", "", query);
    expect(href).toBe("/jobs?q=treatment+operator&where=Thunder+Bay&province=ON&page=3");
    expect(readJobsQuery(href.split("?")[1], provinces)).toEqual(query);
  });

  it("keeps the older province links working, in either letter case", () => {
    expect(readJobsQuery("?province=on", provinces).province).toBe("ON");
    expect(readJobsQuery("?province=other", provinces).province).toBe("other");
  });

  it("falls back to the full list for anything malformed or ambiguous", () => {
    expect(readJobsQuery("?province=QC&page=0", provinces)).toEqual({ keyword: "", location: "", province: null, page: 1 });
    expect(readJobsQuery("?province=ON&province=BC&q=a&q=b", provinces)).toEqual({ keyword: "", location: "", province: null, page: 1 });
    expect(readJobsQuery("?page=2.5", provinces).page).toBe(1);
    expect(readJobsQuery("?page=-3", provinces).page).toBe(1);
    expect(readJobsQuery("?page=99999", provinces).page).toBe(1);
    expect(readJobsQuery(`?q=${"x".repeat(300)}`, provinces).keyword).toHaveLength(100);
  });

  it("leaves a cleared search with a clean address and keeps unrelated tags", () => {
    const empty = { keyword: "", location: "", province: null, page: 1 };
    expect(jobsQueryHref("/jobs", "?q=pump&where=Sudbury&province=ON&page=4", empty)).toBe("/jobs");
    expect(jobsQueryHref("/jobs", "?utm_source=newsletter&q=pump", empty)).toBe("/jobs?utm_source=newsletter");
    expect(jobsQueryHref("/jobs", "?utm_source=newsletter", { ...empty, keyword: " operator " }))
      .toBe("/jobs?utm_source=newsletter&q=operator");
  });

  it("does not write page 1 into the address", () => {
    expect(jobsQueryHref("/jobs", "", { keyword: "", location: "", province: "BC", page: 1 })).toBe("/jobs?province=BC");
  });
});

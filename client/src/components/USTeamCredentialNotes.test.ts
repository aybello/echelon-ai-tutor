import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { US_STATE_NAMES } from "@shared/usStateNames";
import { teamTierForStream } from "@/lib/usTeamCoverage";
import { USTeamCredentialNotes } from "./USTeamCredentialNotes";

beforeAll(() => { vi.stubGlobal("React", React); });
afterAll(() => { vi.unstubAllGlobals(); });
const render = (code: string, tier: string) => renderToStaticMarkup(React.createElement(USTeamCredentialNotes, { code, tier }));

it("links every state and stream to its local credential information without carrying form contents", () => {
  for (const { code, slug } of US_STATE_NAMES) {
    for (const [stream, tier] of Object.entries(teamTierForStream)) {
      const html = render(code, tier);
      expect(html).toContain('href="/us/states/' + slug + "?stream=" + stream + '#exam-details"');
      expect(html).toContain('rel="noopener noreferrer"');
    }
    expect(render(code, "all-access")).toContain('href="/us/states/' + slug + '#exam-details"');
  }
  expect(render("XX", "all-access")).toBe("");
  expect(render("NY", "unsupported")).toBe("");
});

it("explains voluntary or non-standalone qualifications without blocking practice", () => {
  expect(render("MI", "stream-wastewater-coll")).toContain("voluntary CWEA");
  expect(render("MI", "stream-water")).not.toContain("voluntary CWEA");
  for (const code of ["DE", "HI", "MT", "VA"]) {
    expect(render(code, "stream-wastewater-coll")).toContain("No separate class");
  }
  expect(render("VA", "stream-water-dist")).toContain("No separate class");
  expect(render("VA", "all-access").match(/No separate class/g)).toHaveLength(2);
});

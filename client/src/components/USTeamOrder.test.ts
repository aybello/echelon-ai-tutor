import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import type { TeamStreamTier } from "@shared/teamPricing";
import { USTeamOrder } from "./USTeamOrder";

vi.mock("@/lib/trpc", () => {
  const mutation = { useMutation: () => ({ isPending: false }) };
  return { trpc: {
    usTeam: { flexCheckout: mutation, requestCode: mutation, verifyCode: mutation },
    stripe: { createTeamCheckout: mutation },
  } };
});

afterEach(() => vi.unstubAllGlobals());

function order(search: string, tiers: TeamStreamTier[]) {
  vi.stubGlobal("React", React);
  vi.stubGlobal("window", { location: { search } });
  return renderToStaticMarkup(React.createElement(USTeamOrder, { offer: { tiers, manager: null } }));
}

function selected(html: string) {
  return (html.match(/<input[^>]*type="radio"[^>]*>/g) ?? [])
    .filter(input => input.includes("checked="))
    .map(input => input.match(/value="([^"]+)"/)?.[1]);
}

it.each([
  ["water-treatment", "stream-water"],
  ["water-distribution", "stream-water-dist"],
  ["wastewater-treatment", "stream-wastewater"],
  ["wastewater-collection", "stream-wastewater-coll"],
] as const)("uses the %s link for the plan, price and credential reference", (stream, tier) => {
  const html = order("?state=TX&stream=" + stream, ["all-access", tier]);
  expect(selected(html)).toEqual([tier]);
  expect(html).toContain("US$898 per year");
  expect(html).toContain("/us/states/texas?stream=" + stream + "#exam-details");
});

it("keeps the first available offer as the default only for a link without a stream", () => {
  expect(selected(order("?state=TX", ["stream-water-dist", "all-access"]))).toEqual(["stream-water-dist"]);
});

it.each([
  "?stream=wastewater-collection",
  "?stream=water-treatment&stream=wastewater-collection",
  "?stream=unknown",
  "?stream=",
])("requires an explicit choice instead of substituting a plan for %s", search => {
  const html = order(search, ["stream-water", "all-access"]);
  expect(selected(html)).toEqual([]);
  expect(html).toContain("Choose an available plan to continue.");
  expect(html).not.toContain("per year");
  expect(html).not.toContain("<details");
  expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled/);
});

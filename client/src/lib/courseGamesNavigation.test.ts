import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { interactiveCatalogResponseSchema } from "@shared/interactiveSessions";
import { mockStudyState, usMockFormat } from "@shared/usMockFormat";
import { matchedUSCourses, US_STATE_CONFIGS } from "@shared/usExamRouting";
import GamesCard from "@/components/GamesCard";
import GamesPassButton from "@/components/GamesPassButton";
import { catalogHasEnoughGames, GAMES_MIN_ITEMS } from "./courseGames";
import { courseGamesShortcut } from "./courseNavigation";

vi.mock("wouter", () => ({
  useSearch: () => window.location.search,
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => React.createElement("a", { href }, children),
}));
vi.mock("@/lib/trpc", () => ({ trpc: { useUtils: () => ({ client: {} }) } }));

const host = "echelonpass.com";
const treatment = "us-class1-water";
const distribution = "us-class1-water-dist";
const active = new Date("2027-01-01T06:00:00Z");
const games = (key: string) => "/courses/" + key + "/interactive";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(active);
  vi.stubGlobal("React", React);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function playLink(courseKey: string, search: string, dashboard: boolean, count = GAMES_MIN_ITEMS) {
  vi.stubGlobal("window", { location: { host, search } });
  const client = new QueryClient();
  const catalog = interactiveCatalogResponseSchema.parse({
    courseKey, available: true, locked: false, version: "fixture",
    modes: [{ mode: "rapid-swipe", totalCount: count, topics: [], difficulties: [] }],
  });
  client.setQueryData(["games-available", courseKey], catalogHasEnoughGames(catalog));
  const button = dashboard ? React.createElement(GamesCard, { courseKey }) : React.createElement(GamesPassButton, { courseKey });
  const html = renderToStaticMarkup(React.createElement(QueryClientProvider, { client }, button));
  client.clear();
  return html.match(/href="([^"]+)"/)?.[1].replaceAll("&amp;", "&");
}

it.each([
  [treatment, "MO"], [treatment, "HI"], [distribution, "HI"], [treatment, "SD"], [distribution, "SD"],
  [treatment, "AZ"], [distribution, "AZ"], [treatment, "OH"], [distribution, "OH"],
])("keeps %s games in the %s mock context from dashboard, account and receipt", (key, state) => {
  const market = "country=US&state=" + state;
  const query = market + "&token=private&next=/other";
  for (const href of [
    playLink(key, "course=" + key + "&" + query, true),
    playLink(key, query, true),
    playLink(key, query, false),
    playLink(key, "billingCourse=" + key + "&" + query, false),
  ]) {
    expect(href).toBe(games(key) + "?" + market);
    expect(usMockFormat(key, mockStudyState(href!.split("?")[1]))).toMatchObject({ count: 110, scoredCount: 100, pretestState: state });
  }
});

it("returns only the eligible Missouri passes to their regional games at the local cutover", () => {
  const market = "country=US&state=MO";
  const matches = matchedUSCourses(US_STATE_CONFIGS.MO);
  expect(matches).toHaveLength(11);
  for (const { courseKey: key } of matches) {
    vi.setSystemTime(new Date(active.getTime() - 1));
    expect(playLink(key, market, false)).toBe(games(key));
    vi.setSystemTime(active);
    expect(playLink(key, market, false)).toBe(games(key) + "?" + market);
  }
  expect(playLink(distribution, market, false)).toBe(games(distribution));
});

it("respects inventory and the Missouri Class I treatment-only transition", () => {
  const market = "country=US&state=MO";
  for (const key of [treatment, distribution]) {
    const search = "course=" + key + "&" + market;
    expect(playLink(key, search, true, GAMES_MIN_ITEMS - 1)).toBeUndefined();
    vi.setSystemTime(new Date(active.getTime() - 1));
    expect(playLink(key, search, true)).toBe(games(key));
    vi.setSystemTime(active);
    expect(playLink(key, search, true)).toBe(games(key) + (key === treatment ? "?" + market : ""));
  }
});

it("does not move a regional format to another pass or use conflicting hints", () => {
  const market = "country=US&state=HI";
  for (const extra of ["&country=US", "&state=SD", "&province=ON", "&course=" + distribution,
    "&billingCourse=" + distribution, "&billingCourse=" + treatment + "&course=" + treatment]) {
    expect(courseGamesShortcut(treatment, market + extra, host)).toBe(games(treatment));
  }
  expect(courseGamesShortcut(treatment, market, "echeloninstitute.ca")).toBe(games(treatment));
  expect(courseGamesShortcut(treatment, market + "&billingCourse=" + treatment, "echeloninstitute.ca")).toBe(games(treatment));
  expect(courseGamesShortcut(treatment, "country=US&state=AK", host)).toBe(games(treatment));
  expect(courseGamesShortcut(treatment, "country=US&state=AK&billingCourse=" + treatment, host)).toBe(games(treatment) + "?country=US&state=AK");
  expect(courseGamesShortcut(treatment, "country=CA&course=" + treatment, host)).toBe(games(treatment));
  expect(courseGamesShortcut("class1-water", market, host, true)).toBe(games("class1-water"));
});

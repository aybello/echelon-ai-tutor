import { marketingRegion, regionalDiscoverySearch } from "@shared/sitePolicy";
import { US_STATE_NAMES } from "@shared/usStateNames";

export function articleTags(value?: string | null) {
  return [...new Set((value ?? "").split(",").map(tag => tag.trim()).filter(Boolean))];
}

function articleState(tags: string[]) {
  return US_STATE_NAMES.find(state => tags.includes(state.name));
}

export function isUSArticle(tags: string[]) {
  return tags.includes("United States") || tags.includes("US") || !!articleState(tags);
}

/** A tag can choose a public state page. It never selects a paid grade or carries arbitrary query data. */
export function blogNavigation(hostname: string | undefined, search: string, rawTags?: string | null) {
  const tags = articleTags(rawTags);
  const usSite = marketingRegion(hostname, "/blog") === "US";
  const us = usSite || isUSArticle(tags);
  const state = articleState(tags);
  const context = usSite ? regionalDiscoverySearch("/blog", search) : "";
  const courses = state ? `/us/states/${state.slug}` : us ? `/us/courses${context}` : "/#find-course";
  const teams = us ? "/us/teams" : "/teams";
  return { usSite, us, state, context, courses, teams, employer: tags.includes("Employer Resources") };
}

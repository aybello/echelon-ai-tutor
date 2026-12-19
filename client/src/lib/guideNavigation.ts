import { regionalDiscoverySearch, siteForHostname } from "@shared/sitePolicy";
import { readUSStudyContext } from "@shared/usStudyContext";

/** Preserve just the public US finder context, never arbitrary link parameters. */
export function guideNavigation(search: string, hostname?: string) {
  const isUS = readUSStudyContext(search).isUS || siteForHostname(hostname)?.region === "US";
  const context = new URLSearchParams(isUS ? regionalDiscoverySearch("/guides", search) : "");
  if (isUS) context.set("country", "US");
  const link = (route: string, resume = false, step?: string) => {
    const query = new URLSearchParams(context);
    if (resume || step) query.set("resume", "1");
    if (step) query.set("step", step);
    return query.size ? route + "?" + query : route;
  };
  return { isUS, link, state: readUSStudyContext(context.toString()).state };
}

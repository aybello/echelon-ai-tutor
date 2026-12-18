import { hostnameFromAuthority, marketingRegion, siteForHostname } from "@shared/sitePolicy";
import { resolveCourseKey } from "@shared/courseRegistry";
import { readUSStudyContext } from "@shared/usStudyContext";
import { getCourseForPath } from "@/lib/courseNavigation";

/** Branding returns to the regional homepage, never to a workspace or Teams. */
export function siteHomeHref(
  currentPath = typeof window === "undefined" ? "/" : window.location.pathname,
  search = typeof window === "undefined" ? "" : window.location.search,
  hostname = typeof window === "undefined" ? undefined : hostnameFromAuthority(window.location.host),
): string {
  // On the US domain the root already renders the US homepage.
  if (siteForHostname(hostname)?.region === "US") return "/";
  const [path, embeddedSearch] = currentPath.split("#")[0].split("?");
  const query = search || embeddedSearch || "";
  const courseSlug = /^\/courses\/([^/]+)(?:\/interactive)?\/?$/.exec(path)?.[1];
  const course = getCourseForPath(path, query) ?? resolveCourseKey(courseSlug ?? "") ??
    (path === "/dashboard" ? resolveCourseKey(new URLSearchParams(query).get("course") ?? "") : undefined);
  const usCourse = course?.examFamily === "us-wpi" || course?.examFamily === "us-state" ||
    (course?.examFamily === "western" && readUSStudyContext(query).isUS);
  return marketingRegion(hostname, path) === "US" || usCourse ? "/us" : "/";
}

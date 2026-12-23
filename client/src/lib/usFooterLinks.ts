import { usMarketingCatalogueHref } from "@/components/SiteNav";
import type { USFooterLinks } from "@/components/SiteFooter";
import { regionalDiscoverySearch } from "@shared/sitePolicy";

/** Footer links that keep the state and stream a learner is looking at. */
export function usFooterLinks(path: string, search: string): USFooterLinks {
  const context = regionalDiscoverySearch(path, search);
  return {
    courses: usMarketingCatalogueHref(path, search) ?? "/us/courses",
    states: `/us/states${context}`,
    resources: `/us/resources${context}`,
  };
}

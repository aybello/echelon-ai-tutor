import type { AnchorHTMLAttributes } from "react";
import { useSiteLanguage } from "@/lib/siteLanguage";
import { siteHomeHref } from "@/lib/siteHome";

type SiteHomeLinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  currentPath?: string;
  search?: string;
};

/** A real document navigation also works from nested routers and failed shells. */
export default function SiteHomeLink({ currentPath, search, onClick, ...props }: SiteHomeLinkProps) {
  const { language, setLanguage } = useSiteLanguage();
  return <a {...props} href={siteHomeHref(currentPath, search)} onClick={event => {
    onClick?.(event);
    // Quebec's implicit French choice must survive leaving the Quebec path,
    // just like an explicit EN/FR choice. The provider handles blocked storage.
    if (!event.defaultPrevented) setLanguage(language);
  }} />;
}

import { useLocation, useSearch } from "wouter";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import { usFooterLinks } from "@/lib/usFooterLinks";
import { wastewaterEdition, wastewaterStreams, wastewaterStudyHref } from "@shared/wastewaterPaths";
import WastewaterCourse from "./WastewaterCourse";

/**
 * The wastewater Study Pass inside the shared site header. The state chooser
 * also ends with the site footer. An open course does not, like other study tools.
 */
export default function USWastewaterStudy() {
  const [location] = useLocation();
  const search = useSearch();
  const path = location.replace(/\/$/, "");
  const stream = wastewaterStreams.find(s => wastewaterStudyHref(s) === path);
  const states = new URLSearchParams(search).getAll("state");
  const open = stream && states.length === 1 && wastewaterEdition(stream, states[0]);
  return <>
    <SiteNav currentPath={path} variant={open ? "learning" : "marketing"} courseTools={false} />
    <WastewaterCourse />
    {!open && <SiteFooter currentPath={path} search={search} us={usFooterLinks(path, search)} />}
  </>;
}

import { getCourseSeoPage } from "./seoCatalog";
import { SITE_ORIGINS } from "./sitePolicy";
import { usPricedProduct, getActiveIndividualProductByKey } from "./products";
import { getReleasedUSProduct } from "./usCommercialRelease";
import { usCatalogueCourses, type USStateConfig, type USStreamKey } from "./usExamRouting";
import type { USStateCode } from "./usStateNames";

export const US_COURSES_META = {
  path: "/us/courses",
  title: "US Water & Wastewater Operator Exam Courses | Echelon Institute",
  description:
    "Find water and wastewater operator exam prep by state and stream. Review WPI Classes I–IV, state-specific courses and independent practice before you choose.",
  h1: "US Water and Wastewater Operator Exam Courses",
};

export const US_STATE_DIRECTORY_META = {
  title: "Water & Wastewater Operator Exam Prep by State | Echelon Institute",
  description:
    "Find your state’s water and wastewater operator exams. Compare local grades, check official sources and explore available courses and practice.",
  h1: "Water and Wastewater Operator Exam Prep by State",
};

// Examples come from the local levels and sources in usExamResearch. These
// describe the credentials to look for, never a course match or sales status.
const stateFocus: Record<USStateCode, string> = {
  AL: "Compare Grade I water distribution with Grade II groundwater treatment.",
  AK: "Check Levels 1–4 and the separate wastewater stabilization pond exam.",
  AZ: "Find the right ADEQ grade from 1 to 4 for treatment, distribution or collections.",
  AR: "Check your treatment license grade or municipal wastewater class, from Apprentice to Class IV.",
  CA: "Compare treatment T1–T5, distribution D1–D5, wastewater I–V and collection 1–4.",
  CO: "Check treatment Classes D through A and distribution and collection Classes 1–4.",
  CT: "Compare water treatment Classes I–IV, distribution Classes I–III and NEWEA collection grades.",
  DE: "Check water supply endorsements, distribution licensing and wastewater Levels I–IV.",
  FL: "Compare Class C water treatment, Level 3 distribution and domestic wastewater Classes D through A.",
  GA: "Check public water supply and biological wastewater classes against your Georgia exam notice.",
  HI: "Check the Grade 1–4 requirements for treatment plant and distribution system operators.",
  ID: "Compare Operator-in-Training, Class I Restricted and Class I credentials.",
  IL: "Check water supply Classes A through D and municipal wastewater Classes 4 through 1.",
  IN: "Find your WT treatment class or check how system size affects your distribution exam.",
  IA: "Check Grades I–IV for drinking water and the separate Grade IL wastewater lagoon credential.",
  KS: "Compare Small System and Class I–IV credentials with voluntary distribution and collection exams.",
  KY: "Check whether your treatment credential is IA-D or IB-D, or look up Class ID distribution.",
  LA: "Check Class 1 treatment, distribution and collection requirements for your system.",
  ME: "Compare drinking water Classes I–IV with biological and physical/chemical wastewater grades.",
  MD: "Check treatment classes by plant process and the D1 water distribution credential.",
  MA: "Compare T1 treatment, D1 distribution and industrial and municipal wastewater grades.",
  MI: "Check F and D treatment grades, S distribution grades and municipal wastewater classes.",
  MN: "Compare water supply Classes A through E with Type S wastewater collection classes.",
  MS: "Check Class D water treatment, Class E distribution and voluntary collection Classes I-C and II-C.",
  MO: "Compare treatment Classes D through A and Distribution System 1, 2 and 3 exams.",
  MT: "Check A and B classes for water distribution and treatment and 1C or 3C for municipal wastewater.",
  NE: "Check public water system grades and separate municipal and industrial wastewater classes.",
  NV: "Compare drinking water Grades 1–4 with wastewater treatment and voluntary collection exams.",
  NH: "Check Grades I–IV and the separate Grade I-A small water system credential.",
  NJ: "Look up your T, W, S or C license series for treatment, distribution or collection.",
  NM: "Check WS1 water supply, DS1 distribution, WW1 wastewater and CS1 collection credentials.",
  NY: "Compare Grade 1 and 1A wastewater treatment, Grade D distribution and other local grades.",
  NC: "Check C-Surface, D-Well and D-Distribution credentials and biological wastewater grades.",
  ND: "Compare Grade I drinking water credentials with Grade IA wastewater treatment and collection.",
  OH: "Check the Ohio EPA class for water supply, reclamation, distribution or collection.",
  OK: "Compare Class D treatment with the combined distribution and collection credentials.",
  OR: "Check water Levels 1–4, wastewater Grades I–IV and the small wastewater system exam.",
  PA: "Check treatment Classes A through D and the Class E distribution and collection credentials.",
  RI: "Compare Grade 1 treatment (1T), Grade 1 distribution (1D) and NEWEA collection grades.",
  SC: "Check biological and physical/chemical wastewater classes and trainee water credentials.",
  SD: "Check Class I treatment and distribution and the separate stabilization pond credential.",
  TN: "Compare Grade I water treatment and distribution with Grade I and II wastewater collection.",
  TX: "Compare TCEQ water and wastewater Classes D through A and wastewater collection Classes I–III.",
  UT: "Check T1 treatment, D1 distribution and the Small Lagoon System credential.",
  VT: "Check Class D distribution, domestic wastewater grades and NEWEA collection exams.",
  VA: "Check how Waterworks and Wastewater Works Classes 1–4 correspond to WPI exams.",
  WA: "Compare WTPO treatment levels, WDS and WDM distribution credentials and wastewater Groups I–IV.",
  WV: "Check Operator-in-Training, Class I water treatment and Class C collection requirements.",
  WI: "Check Grade T and Grade 1 waterworks credentials and Basic and Advanced wastewater levels.",
  WY: "Compare treatment Levels 1–4 with Levels 1 and 2 for distribution and collection.",
};

export function usStateSeo(state: USStateConfig) {
  const focus = stateFocus[state.code];
  return {
    title: `${state.name} Water & Wastewater Operator Exam Prep | Echelon Institute`,
    description: `Prepare for ${state.name} water and wastewater operator exams. ${focus}`,
    h1: `${state.name} Water and Wastewater Operator Exam Prep`,
    focus,
  };
}

// Only use the catalogue's actual course key. Local grades can differ from WPI
// classes. Even on legacy .ca/us pages, send readers to the USD course details.
export function usCourseDetailHref(courseKey: string, state?: USStateConfig, stream?: USStreamKey) {
  const page = getCourseSeoPage(courseKey);
  if (!page || !(usPricedProduct(getActiveIndividualProductByKey(courseKey)) ?? getReleasedUSProduct(courseKey)))
    return;
  const selectedStream = stream && usCatalogueCourses(state, stream).some(course => course.courseKey === courseKey)
    ? stream : undefined;
  const query = new URLSearchParams();
  if (state || selectedStream) query.set("country", "US");
  if (state) query.set("state", state.code);
  if (selectedStream) query.set("stream", selectedStream);
  return SITE_ORIGINS.US + page.path + (query.size ? `?${query}` : "");
}

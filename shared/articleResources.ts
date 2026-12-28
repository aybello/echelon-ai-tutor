import {
  regionalDiscoverySearch,
  SITE_ORIGINS,
  type SiteRegion,
} from "./sitePolicy";

type Resource = { label: string; href: string };
type Reading = {
  heading: string;
  links: Resource[];
  region: SiteRegion;
  usAlternative?: "teams" | "courses" | "water" | "wastewater";
};
const course = (key: string, label: string): Resource => ({
  label,
  href: `/courses/${key}`,
});
const ontario = { label: "Ontario exam preparation", href: "/canada/ontario" };
const jobs = { label: "Canadian water and wastewater jobs", href: "/jobs" };
const provinces = {
  label: "Certification by province",
  href: "/blog/canadian-water-operator-certification-by-province",
};
const oitWater = course("oit", "Ontario OIT water treatment");
const oitWastewater = course("oit-ww", "Ontario OIT wastewater");
const classOneWater = course("class1-water", "Ontario Class 1 water treatment");
const classOneWastewater = course(
  "class1-ww",
  "Ontario Class 1 wastewater treatment"
);
const wpiWater = course("wpi-class1-water", "WPI Class I water treatment");
const wpiWastewater = course(
  "wpi-class1-wastewater",
  "WPI Class I wastewater treatment"
);

function canada(heading: string, ...links: Resource[]): Reading {
  return { heading, links, region: "CA" };
}
function province(name: string, slug: string) {
  return canada(`Check which exam fits your role in ${name}`, {
    label: `${name} operator exam guide`,
    href: `/canada/${slug}`,
  });
}
const employer: Reading = {
  ...canada("Plan training for your operators", {
    label: "Team training options",
    href: "/teams",
  }),
  usAlternative: "teams",
};
const studyPlan: Reading = {
  ...canada("Choose the exam you’re preparing for", ontario, {
    label: "WPI exam preparation",
    href: "/wpi",
  }),
  usAlternative: "courses",
};
const chooseOit = canada(
  "Choose your Ontario OIT practice",
  oitWater,
  oitWastewater
);

// A direct course link is an editorial choice. A grade number alone cannot
// establish which exam a province or state requires.
export const ARTICLE_RESOURCES = new Map<string, Reading>([
  ["ontario-oit-module-choice", chooseOit],
  ["ontario-class-1-study-outline", canada("Explore Ontario Class 1 exams", ontario)],
  ["alberta-operator-experience-record", province("Alberta", "alberta")],
  ["eocp-2027-application-and-booking", canada("Explore opportunities in Canada", jobs)],
  [
    "document-water-wastewater-operator-experience-ontario",
    canada("Plan your next Ontario exam", ontario),
  ],
  [
    "transfer-water-wastewater-certification-to-ontario",
    canada("Compare Ontario exam streams", ontario),
  ],
  [
    "ontario-operator-exam-results-validity-retake-plan",
    canada("Find practice for your next attempt", ontario),
  ],
  [
    "ontario-309a-electrician-exam-study-guide",
    canada("Practise Ontario 309A exam questions", {
      label: "Free 309A electrician practice",
      href: "/electrician-309a",
    }),
  ],
  [
    "texas-class-d-water-operator-license-exam-study-guide",
    {
      heading: "Practice for the Texas Class D exam",
      region: "US",
      links: [
        course("us-texas-class-d-water", "Texas Class D water operator prep"),
      ],
    },
  ],
  [
    "nova-scotia-water-wastewater-operator-certification-guide",
    canada("Compare certification and job requirements", provinces, jobs),
  ],
  ["retiring-operator-knowledge-transfer-utility-checklist", employer],
  ["failed-operator-exam-what-to-change-before-retake", studyPlan],
  [
    "first-operator-job-after-oit-certification-ontario",
    canada("Find your first operator role", jobs),
  ],
  ["water-operator-training-programs-municipal-manager-checklist", employer],
  ["utilities-build-certification-ready-operator-workforce", employer],
  [
    "water-operator-certification-reciprocity-canada",
    canada("Check the rules where you plan to work", provinces),
  ],
  ["how-long-study-water-operator-certification-exam", studyPlan],
  [
    "class-1-wastewater-treatment-practice-questions-study-guide",
    {
      ...canada(
        "Choose your wastewater treatment exam",
        classOneWastewater,
        wpiWastewater
      ),
      usAlternative: "wastewater",
    },
  ],
  [
    "class-1-water-treatment-practice-questions-study-guide",
    {
      ...canada("Choose your water treatment exam", classOneWater, wpiWater),
      usAlternative: "water",
    },
  ],
  ["ontario-oit-exam-eligibility-format-fees-study-plan", chooseOit],
  ["how-to-become-water-wastewater-operator-ontario", chooseOit],
  [
    "water-operator-salary-canada-by-province-2026",
    canada("Compare current openings and requirements", jobs),
  ],
  [
    "owwco-wastewater-operator-certification-ontario-guide",
    canada(
      "Practise for your Ontario wastewater exam",
      oitWastewater,
      classOneWastewater
    ),
  ],
  [
    "ontario-water-operator-exam-math-formulas-cheat-sheet",
    canada(
      "Apply the formulas to Ontario treatment questions",
      classOneWater,
      classOneWastewater
    ),
  ],
  [
    "water-treatment-chlorination-guide-ontario-operators",
    canada("Practise chlorine dosing and treatment decisions", classOneWater),
  ],
  [
    "ontario-class-1-vs-class-2-water-operator-differences",
    canada(
      "Compare Ontario water treatment practice",
      classOneWater,
      course("class2-water", "Ontario Class 2 water treatment")
    ),
  ],
  [
    "how-to-pass-ontario-oit-water-exam",
    canada("Start with water treatment questions", oitWater),
  ],
  [
    "canadian-water-operator-certification-by-province",
    canada("Compare operator exam programs", ontario, {
      label: "WPI exam preparation",
      href: "/wpi",
    }),
  ],
  [
    "manitoba-water-operator-certification-guide",
    province("Manitoba", "manitoba"),
  ],
  [
    "saskatchewan-water-operator-certification-guide",
    province("Saskatchewan", "saskatchewan"),
  ],
  [
    "awwoa-level-1-exam-prep-alberta",
    canada("Preparing for WPI Class I treatment?", wpiWater, wpiWastewater),
  ],
  [
    "alberta-water-operator-certification-guide",
    province("Alberta", "alberta"),
  ],
  [
    "eocp-exam-study-tips-bc",
    canada("Preparing for WPI Class I treatment?", wpiWater, wpiWastewater),
  ],
  [
    "bc-water-operator-certification-guide",
    province("British Columbia", "british-columbia"),
  ],
]);

const frenchReadings = new Map<string, Reading>([
  ["ontario-oit-module-choice", canada("Préparez votre examen d’EF en Ontario",
    { ...oitWater, label: "Traitement de l’eau" },
    { ...oitWastewater, label: "Traitement des eaux usées" })],
  ["ontario-class-1-study-outline", canada("Examens ontariens de catégorie 1",
    { ...ontario, label: "Préparation aux examens de l’Ontario" })],
  ["alberta-operator-experience-record", canada("Préparez votre examen en Alberta",
    { label: "Guide de l’Alberta", href: "/canada/alberta" })],
  ["eocp-2027-application-and-booking", canada("Possibilités de carrière au Canada",
    { ...jobs, label: "Emplois au Canada" })],
]);

/** Shared by the crawlable article and the interactive reading view. */
export function articleResources(slug: string, usSite: boolean, search = "", language: "en" | "fr" = "en") {
  const reading = (language === "fr" && frenchReadings.get(slug)) || ARTICLE_RESOURCES.get(slug);
  if (!reading) return;
  if (usSite && reading.usAlternative) {
    const context = regionalDiscoverySearch("/blog", search);
    const links = [
      { label: "Find your US exam", href: `/us/courses${context}` },
    ];
    if (reading.usAlternative === "teams") {
      return {
        heading: reading.heading,
        links: [{ label: "US team training options", href: "/us/teams" }],
      };
    }
    if (reading.usAlternative === "water") {
      links.push(course("us-class1-water", "US Class I water treatment"));
    } else if (reading.usAlternative === "wastewater") {
      links.push(wpiWastewater);
    }
    return { heading: reading.heading, links };
  }
  const sameRegion = reading.region === (usSite ? "US" : "CA");
  return {
    heading: reading.heading,
    links: reading.links.map(({ label, href }) => ({
      label,
      href: sameRegion ? href : SITE_ORIGINS[reading.region] + href,
    })),
  };
}

// Authored Canadian links in both languages. A bookmark on the US host
// otherwise resolves these same paths to US jobs, Teams or the US finder.
// Match exact anchors only, leaving archive and external links alone.
const canadianJournalLinks = new Map([
  ["ontario-oit-module-choice", "/jobs"],
  ["alberta-operator-experience-record", "/teams"],
  ["eocp-2027-application-and-booking", "/#find-course"],
  ["ontario-class-1-study-outline", "/#find-course"],
]);

export function articleBody(content: string, title: string, slug = "", usSite = false) {
  // Some older posts start with an article wrapper and repeat the displayed title.
  const body = content.replace(
    /^(\s*(?:<article\b[^>]*>\s*)?)<h1\b[^>]*>([^<]*)<\/h1>/i,
    (match, prefix: string, heading: string) =>
      heading.trim().replace(/&amp;/g, "&") === title.trim() ? prefix : match
  );
  const href = usSite && canadianJournalLinks.get(slug);
  return href
    ? body.replaceAll(`<a href="${href}">`, `<a href="${SITE_ORIGINS.CA}${href}">`)
    : body;
}

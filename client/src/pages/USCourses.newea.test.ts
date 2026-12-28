import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { neweaGrades, neweaHref } from "@/lib/newea";
import { mockCourses } from "@/lib/usMockFinder";
import { US_STATE_CONFIGS } from "@shared/usExamRouting";
import { hasNeweaPractice, neweaStudyGrade } from "@shared/neweaStudyGrade";
import { wastewaterPaths, wastewaterPassHref } from "@shared/wastewaterPaths";
import USCourses from "./USCourses";
import USStatePage from "./USStatePage";

let owned = true;
let listed = true;
const checkout = vi.fn();
vi.mock("@/components/LandingNav", () => ({ default: () => null }));
vi.mock("@/components/SiteNav", async original => ({ ...await original<object>(), default: () => null }));
vi.mock("@/components/USMockFinder", () => ({
  default: ({ grade }: { grade?: string }) => createElement("div", { "data-finder-grade": grade }),
}));
vi.mock("@/hooks/usePageMeta", () => ({ usePageMeta: vi.fn() }));
vi.mock("wouter", () => ({
  Link: ({ children, ...props }: { children: React.ReactNode; href: string }) => createElement("a", props, children),
  useLocation: () => [window.location.pathname, vi.fn()],
  useSearch: () => window.location.search.slice(1),
  useParams: () => ({ slug: window.location.pathname.split("/").at(-1) }),
}));
vi.mock("@/components/adoption/ReferralCheckout", () => ({ useReferralCheckout: () => ({}) }));
vi.mock("@/lib/trpc", () => ({ trpc: {
  auth: { me: { useQuery: () => ({ data: null }) } },
  stripe: {
    getCommercialAvailability: { useQuery: () => ({ data: { products: listed
      ? [{ key: "us-ww-collection", questionCount: 617 }, { key: "us-ww-treatment", questionCount: 572 }] : [] } }) },
    checkAccess: { useQuery: () => ({ data: { hasAccess: owned } }) },
    createCheckoutSession: { useMutation: () => ({ mutate: checkout }) },
  },
} }));

beforeEach(() => {
  owned = true;
  listed = true;
  vi.stubGlobal("React", React);
});
afterEach(() => {
  vi.unstubAllGlobals();
  expect(checkout).not.toHaveBeenCalled();
});

function render(path: string) {
  const location = new URL(path, "https://echelonpass.com");
  vi.stubGlobal("window", { location });
  return renderToStaticMarkup(createElement(location.pathname === "/us/courses" ? USCourses : USStatePage))
    .replaceAll("&amp;", "&");
}

it.each(["CT", "MA", "ME", "RI"] as const)("keeps an explicit %s NEWEA grade on return from the free guide", state => {
  const collection = "wastewater-collection";
  const config = US_STATE_CONFIGS[state];
  const [course] = mockCourses(config, collection);
  for (const grade of neweaGrades) {
    const guide = render(neweaHref(state, grade));
    const root = `/us/wastewater/collection?state=${state}`;
    const practice = `href="${root}&tab=practice&grade=${grade}"`;
    expect(guide).toContain(practice);
    const details = `/us/states/${config.slug}?stream=${collection}&grade=${grade}`;
    expect(guide).toContain(`href="${details}"`);
    const statePage = render(details);
    expect(statePage).toContain(`data-finder-grade="${grade}"`);
    expect(course.choices.map(c => c.href)).toContain(`${root}&tab=mock&grade=${grade}`);
    const catalogue = `/us/courses?state=${state}&stream=${collection}`;
    expect(statePage).toContain(`href="${catalogue}&grade=${grade}#course-prices"`);
    const pass = `${catalogue}&usProduct=us-ww-collection&grade=${grade}#course-prices`;
    expect(statePage).toContain(`href="${pass}"`);
    expect(render(pass)).toContain(practice);
    expect(statePage).not.toContain("usProduct=us-ww-treatment&grade=");
  }
});

it("does not turn a default grade, another course or an ambiguous guide into a signed grade", () => {
  const search = "state=MA&stream=wastewater-collection";
  for (const tail of ["", "&grade=iii", "&grade=V", "&grade=III&grade=II", "&grade=III&country=CA",
    "&grade=III&province=ON", "&grade=III&country=US&country=US"]) {
    const html = render("/us/courses?" + search + tail);
    expect(html).toContain('href="/us/wastewater/collection?state=MA&tab=practice"');
    expect(html).not.toMatch(/href="\/us\/states\/massachusetts\?[^"]*grade=/);
  }
  for (const extra of ["&state=MA", "&state=ME", "&stream=wastewater-treatment", "&lesson=1",
    "&course=us-ww-treatment", "&product=us-ww-treatment", "&usProduct=us-ww-treatment",
    "&usProduct=us-ww-collection&usProduct=us-ww-collection"]) {
    expect(neweaStudyGrade("MA", new URLSearchParams(search + "&grade=III" + extra))).toBeUndefined();
  }
  const stateGuide = new URLSearchParams("stream=wastewater-collection&grade=III");
  expect(neweaStudyGrade("MA", stateGuide)).toBeUndefined();
  for (const slug of ["vermont", "new-hampshire", "wyoming", "massachusetts"]) {
    const conflict = slug === "massachusetts" ? "&state=CT" : "";
    const page = render(`/us/states/${slug}?${stateGuide}${conflict}`);
    expect(page).not.toContain("data-finder-grade");
    expect(page).not.toContain("grade=III#course-prices");
  }
});

it("keeps other owner routes unchanged and discards unrelated values", () => {
  const ma = "/us/courses?state=MA&stream=wastewater-collection&grade=IV&country=US&token=opaque&next=/admin";
  expect(render(ma)).toContain('href="/us/wastewater/collection?state=MA&tab=practice&grade=IV"');
  expect(render("/us/courses?state=MA&stream=wastewater-treatment&grade=IV"))
    .toContain('href="/us/wastewater/treatment?state=MA&tab=practice"');
  expect(render("/us/courses?state=NY&stream=wastewater-collection&grade=4"))
    .toContain('href="/us/wastewater/collection?state=NY&tab=practice&grade=4"');
});

it("does not infer a pass from free practice or change availability for non-owners", () => {
  owned = false;
  const html = render(neweaHref("MA", "III"));
  expect(html).toContain('data-purchase-status="available"');
  expect(html).not.toContain("/us/wastewater/collection?state=MA");
  listed = false;
  const page = render("/us/states/massachusetts?stream=wastewater-collection&grade=III");
  expect(page).toContain('href="/us/courses?state=MA#course-prices"');
  expect(page).toContain(neweaHref("MA", "III"));
  expect(page).not.toContain("usProduct=us-ww-collection");
});

it.each([
  ["MA", "treatment", "50 or 100 questions by grade"],
  ["MD", "treatment", "Class 5A mock with 125 questions"],
  ["SD", "treatment", "50-question stabilization pond mock"],
  ["SD", "collection", "110 questions including 10 unscored"],
  ["TN", "treatment", "110 questions including 10 unscored"],
  ["WY", "treatment", "110 questions including 10 unscored"],
  ["WY", "collection", "110 questions including 10 unscored"],
  ...["CT", "MA", "ME", "RI"].map(state => [state, "collection", "100 questions per voluntary NEWEA grade"]),
])("distinguishes the general and grade mocks on the %s %s pass", (state, stream, detail) => {
  owned = false;
  const page = render(`/us/courses?state=${state}&stream=wastewater-${stream}&usProduct=us-ww-${stream}`);
  const offer = page.split('data-us-purchase="us-ww-' + stream + '"')[1].split("</ul>")[0];
  expect(offer).toContain("100-question general mock");
  expect(offer).toContain(detail);
  if (state === "SD") expect(offer).toContain("110 questions including 10 unscored");
  if (stream === "collection") expect(offer).not.toContain("stabilization pond");
});

it("agrees with the mock finder on the study options in all 35 editions", () => {
  owned = false;
  expect(wastewaterPaths).toHaveLength(35);
  for (const { code, stream } of wastewaterPaths) {
    const html = render(wastewaterPassHref(stream, code));
    const offer = html.split('data-us-purchase="us-ww-' + stream + '"')[1].split("</ul>")[0];
    const [course] = mockCourses(US_STATE_CONFIGS[code], stream === "treatment" ? "wastewater-treatment" : "wastewater-collection");
    const [general, ...grades] = course.choices;
    expect(offer).toContain(general.parts[0].questions + "-question general mock");
    expect(offer).toContain("500 practice questions per edition");
    if (code === "NY") {
      expect(offer).toContain("Three-hour grade mocks scored out of 100");
      expect(grades.every(g => g.parts[0].questions - g.parts[0].unscored === 100)).toBe(true);
      continue;
    }
    for (const grade of grades) {
      const { questions, unscored } = grade.parts[0];
      expect(offer).toContain(String(questions));
      if (unscored) expect(offer).toContain(questions + " questions including " + unscored + " unscored");
    }
    if (!grades.length) expect(offer).not.toMatch(/by grade|NEWEA|unscored|stabilization pond|Class 5A/);
  }
});

it.each([
  ["MD", "treatment", "5A"], ["MA", "treatment", "6C"], ["TN", "treatment", "II"],
  ["WY", "treatment", "2"], ["WY", "collection", "2"], ["SD", "treatment", "SP"],
  ["SD", "collection", "all"], ["SD", "collection", "general"],
] as const)("keeps %s %s %s through free practice and back to a verified pass", (state, stream, grade) => {
  const choice = `stream=wastewater-${stream}&editionGrade=${grade}`;
  const guide = `/us/courses?state=${state}&${choice}`;
  const details = `/us/states/${US_STATE_CONFIGS[state].slug}?${choice}`;
  const open = `/us/wastewater/${stream}?state=${state}&tab=practice&grade=${grade}`;
  const offer = wastewaterPassHref(stream, state).replace("#", `&editionGrade=${grade}#`);
  const html = render(guide);
  expect(html.includes(`href="${open}"`)).toBe(true);
  expect(html.includes(`href="${guide}&practice=guide-1"`)).toBe(true);
  expect(html.includes(`href="${details}"`)).toBe(true);
  const page = render(details);
  expect(page.includes(`data-finder-grade="${grade}"`)).toBe(true);
  expect(page.includes(`href="${guide}#free-study"`)).toBe(true);
  expect(page.includes(`href="${offer}"`)).toBe(true);
  expect(render(offer).includes(`href="${open}"`)).toBe(true);
  expect(render(guide + "&editionGrade=" + grade)).not.toContain("tab=practice&grade=");
  owned = false;
  expect(render(guide)).not.toContain(`href="${open}"`);
});

it("maps every local finder selection back to its original graded mock", () => {
  const states = new Set<string>();
  for (const { code, stream } of wastewaterPaths) {
    if (code === "NY" || hasNeweaPractice(code, "wastewater-" + stream)) continue;
    const state = US_STATE_CONFIGS[code];
    const key = stream === "collection" ? "wastewater-collection" : "wastewater-treatment";
    const [course] = mockCourses(state, key);
    for (const choice of course.choices) {
      const grade = new URL(choice.href, "https://echelonpass.com").searchParams.get("grade");
      if (!grade) continue;
      states.add(code);
      const selection = `stream=${key}&editionGrade=${grade}`;
      const path = `/us/courses?state=${code}&${selection}`;
      const guide = render(path);
      const details = `/us/states/${state.slug}?${selection}`;
      expect(guide.includes(`href="${choice.href.replace("tab=mock", "tab=practice")}"`), path).toBe(true);
      expect(guide.includes(`href="${path}&practice=guide-1"`), path).toBe(true);
      expect(render(details).includes(`data-finder-grade="${grade}"`), details).toBe(true);
    }
  }
  expect([...states].sort()).toEqual(["MA", "MD", "SD", "TN", "WY"]);
});

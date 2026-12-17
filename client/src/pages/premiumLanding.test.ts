import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");
describe("premium homepage contracts", () => {
  const landing = read("client/src/pages/Landing.tsx");
  const css = read("client/src/pages/Landing.css");
  const teams = read("client/src/components/HomepageTeams.tsx");
  it("shows all three pillars without overstating current trade coverage", () => {
    const hero = read("client/src/components/CoursePathHero.tsx");
    expect(hero).toContain("Exam prep for skilled trades");
    expect(hero).toContain("Explore equipment in 3D, practise exam questions");
    expect(hero).toContain("AI Tutor");
    expect(landing).toContain('href="/continuing-education"');
    expect(landing).toContain("starting with water and wastewater. Canadian courses and supported US preparation");
    expect(hero).toContain("See how it works.");
    expect(hero).toContain("Master the exam.");
    expect(landing).not.toContain("guaranteed pass");
  });
  it("puts course discovery ahead of feature explanations and keeps its attribution", () => {
    expect(landing.indexOf('id="courses"')).toBeLessThan(landing.indexOf('id="tools"'));
    expect(landing).toContain('<HomepageCourseDiscovery initialProvince={finderProvince} onProvinceSelected={handleProvinceSelect} onCourseSelected={recordCourseBrowse} />');
    expect(landing).toContain('event: "course_browsed"');
    expect(landing).toContain('getMarketingAttribution("/")');
    expect(landing).not.toContain("<ProvinceBanner");
    expect(landing).not.toContain('className="homepage-proof-strip"');
  });
  it("groups preparation into meaningful stages with accurate game scope", () => {
    for (const phrase of ["More than a question bank", "01 / Understand", "02 / Practise by doing", "03 / Rehearse the exam", "AI tutor follow-up questions", "Interactive learning games", "progress tracking"]) expect(landing).toContain(phrase);
    expect(teams).toContain("see who is ready and who has stalled");
    expect(landing).toContain("Water OIT and Ontario Class 1 Water also include five deeper games");
    expect(landing).toContain("Ontario 309A offers free practice and mock exams, not interactive games");
    expect(landing).toContain('href="/courses/oit/interactive"');
    expect(landing).toContain('className="homepage-learning-stages"');
  });
  it("gives continuing education its own catalogue section and non-credit disclosure", () => {
    expect(landing).toContain('id="continuing-education"');
    expect(landing).toContain("{CEU_COURSES.length} self-paced operator courses");
    expect(landing).toContain("Browse ${CEU_COURSES.length} courses");
    expect(landing).toContain("Available now as non-credit pilot courses");
    expect(landing).toContain("No approved CEUs, accreditation or regulatory recognition are awarded");
    expect(landing).toContain('href={`/continuing-education/${course.key}`}');
    for (const key of ["ceu-basic-hydraulics", "ceu-chlorination-principles", "ceu-supervisor-essentials"]) expect(landing).toContain(key);
  });
  it("keeps preview allowances contextual and employer contact separate", () => {
    expect(landing).toContain('href="#find-course"');
    expect(landing).toContain('href="/teams" className="homepage-secondary-button"');
    expect(landing).toContain('aria-controls="oit-preview-choice"');
    expect(landing).toContain('href="/quiz" className="homepage-preview-path"');
    expect(landing).toContain('href="/oit-ww" className="homepage-preview-path"');
    expect(landing).toContain("the OIT preview adds 50 flashcards and 30 mock questions");
    // The employer band lives in HomepageTeams: its own contact, team links only, and a clearly labelled sample.
    expect(landing).toContain("<HomepageTeams />");
    expect(teams).toContain("Employer%20training%20enquiry");
    expect(teams).not.toMatch(/href="\/(?:pricing|quiz|oit-ww)"/);
    expect(teams).toContain('"Sample data"');
  });
  it("keeps one canonical customer strip and useful existing sections", () => {
    expect(landing.match(/<TrustedOrganizations \/>/g)).toHaveLength(1);
    expect(landing).not.toContain('className="homepage-customer-proof"');
    expect(teams).toContain('id="teams"');
    for (const text of ['id="courses"', 'id="tools"', 'id="faq"', "<BlogPreviewSection />", "<ContactSection />", "<HomepageProductDemo />"]) expect(landing).toContain(text);
    expect(css).toContain(".homepage-learning-stages");
    expect(css).toContain("@media (max-width: 640px)");
  });
});

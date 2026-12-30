import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { inventoryDate, operatorInventory } from "@shared/operatorInventory";

const read = (file: string) => readFileSync(resolve(process.cwd(), file), "utf8");

describe("Echelon technical visual identity", () => {
  it("loads the approved full-site type system without retired serif faces", () => {
    const html = read("client/index.html");
    const system = read("client/src/styles/FullSiteRedesign.css");
    const study = read("client/src/styles/StudyDesign.css");
    const admin = read("client/src/pages/admin.css");

    // The site serves its own font files; the page preloads the common ones.
    const fonts = read("client/src/styles/fonts.css");
    for (const family of ["Manrope", "Source Sans 3", "IBM Plex Mono", "Sora"]) {
      expect(fonts).toContain(`font-family: "${family}"`);
    }
    expect(html).toContain('href="/src/assets/fonts/manrope-latin-wght-normal.woff2"');
    expect(html).toContain('href="/src/assets/fonts/source-sans-3-latin-wght-normal.woff2"');
    for (const source of [html, system, study, admin, fonts]) {
      expect(source).not.toMatch(/DM[ +]Serif|Fraunces|Georgia/);
    }
    expect(system).toContain('font-family: Manrope');
    expect(system).toContain('font-family: "Source Sans 3"');
    expect(system).toContain('font-family: "IBM Plex Mono"');
  });

  it("shares the technical canvas, surface, and accent tokens with administration", () => {
    const admin = read("client/src/pages/admin.css");
    const system = read("client/src/styles/FullSiteRedesign.css");
    for (const [role, token] of [
      ["canvas", "canvas"], ["surface", "surface"], ["ink", "ink"],
      ["border", "line"], ["sidebar", "navy"], ["mint", "teal"],
    ]) {
      expect(admin).toContain(`--admin-${role}: var(--echelon-${token})`);
    }
    expect(system).toContain("--echelon-navy: #000000");
    expect(system).toContain("--echelon-teal: #1757b8");
    expect(admin).not.toMatch(/#f5f3ed|#fffefa|#f4e1d6/i);
  });

  it("uses the approved high-contrast black text hierarchy on light surfaces", () => {
    const system = read("client/src/styles/FullSiteRedesign.css");
    const homepage = read("client/src/pages/Landing.css");
    const publicCss = read("client/src/styles/PublicRedesign.css");
    const learning = read("client/src/styles/LearningRedesign.css");
    const learner = read("client/src/styles/LearnerRedesign.css");
    const teams = read("client/src/styles/TeamsRedesign.css");
    const operations = read("client/src/styles/OperationsRedesign.css");

    expect(system).toContain("--echelon-ink: #000000");
    expect(system).toContain("--echelon-muted: #000000");
    expect(homepage).toContain("--home-ink: #000000");
    expect(homepage).toContain("--home-muted: #000000");
    expect(publicCss).toContain("--public-muted: #000000");
    expect(publicCss).toContain(".public-redesign-blog :is(.text-slate-500, .text-slate-600, .text-slate-700)");
    expect(learning).toContain("--lr-muted: #000000");
    expect(learner).toContain("--learner-muted: #000000");
    expect(teams).toContain("--teams-muted: #000000");
    expect(operations).toContain("--ops-muted: #000000");
  });

  it("applies the shared type system to regional pages without removing regional content", () => {
    const sharedLayout = read("client/src/components/USPageLayout.tsx");
    const sharedCss = read("client/src/components/USPageLayout.css");
    const publicCss = read("client/src/styles/PublicRedesign.css");
    const globalCss = read("client/src/index.css");

    expect(sharedLayout).toContain('import "./USPageLayout.css"');
    expect(globalCss).toContain('@import "./styles/PublicRedesign.css"');
    expect(sharedCss).toMatch(/font-family:\s*['"]Source Sans 3['"]/);
    expect(sharedCss).toContain("--us-display: Manrope");
    expect(publicCss).toContain('font-family: Manrope');
    expect(sharedLayout).toContain("<SiteFooter");
    // The shared header and footer stay outside the older US page styles.
    expect(sharedLayout).toContain('<div className="us-page">{children}</div>');
    // A province, a state and a course are built from the same parts.
    for (const name of ["SeoLandingPage", "USStatePage"]) {
      const page = read(`client/src/pages/${name}.tsx`);
      expect(page).toContain('from "@/components/CatalogueParts"');
      for (const part of ["CataloguePage", "RegionHero", "OfficialRequirements", "CourseGrid", "CourseCard"]) expect(page).toContain(`<${part}`);
    }
    expect(sharedLayout).toMatch(/<LandingNav\b[^>]*\bcurrentPath=\{path\}[^>]*\/>/);
    for (const name of ["Teams", "USTeams"]) expect(read(`client/src/pages/${name}.tsx`)).toContain("<TeamsHero");
    for (const name of ["USCourses", "USLanding", "USStates"]) {
      const page = read(`client/src/pages/${name}.tsx`);
      if (name !== "USLanding") expect(page).toContain('from "@/components/USPageLayout"');
      expect(page).toContain("usePageMeta");
      expect(page).toContain("/us/");
    }
  });

  it("uses published operator bank counts on Partnerships and counts shared banks only once", () => {
    const partnerships = read("client/src/pages/Partnerships.tsx");
    expect(read("client/src/hooks/useOperatorInventory.ts")).toContain("trpc.stripe.getCommercialAvailability.useQuery");
    expect(partnerships).toContain("useOperatorInventory()");
    expect(partnerships).not.toMatch(/18,000\+|24,100\+/);
    expect(operatorInventory([
      { key: "class1-water", questionCount: 1004 },
      { key: "class1", questionCount: 1004 },
      { key: "us-class1-water", questionCount: 200 },
      { key: "qc-opa", questionCount: 250 },
      { key: "electrician-309a", questionCount: 200 },
    ])).toMatchObject({ questions: 1454, canada: 1254, us: 200, banks: 3, live: true });
  });

  it("dates the verified catalogue snapshot when live inventory is unavailable or inconsistent", () => {
    const snapshot = operatorInventory(undefined);
    expect(snapshot).toMatchObject({ questions: 112645, banks: 189, live: false });
    expect(inventoryDate("en")).toBe("December 28, 2026");
    expect(read("client/src/pages/Partnerships.tsx")).toContain("inventoryDate(");
    expect(operatorInventory([])).toEqual(snapshot);
    expect(operatorInventory([{ key: "oit", questionCount: -1 }])).toEqual(snapshot);
    expect(operatorInventory([{ key: "unknown", questionCount: 1000 }])).toEqual(snapshot);
    expect(operatorInventory([
      { key: "class1-water", questionCount: 1004 },
      { key: "class1", questionCount: 850 },
    ])).toEqual(snapshot);
  });

  it("uses a professional study-guidance mark instead of a robot mascot for the Tutor", () => {
    const tutorMark = read("client/src/components/TutorGuideMark.tsx");
    const tutorSurfaces = [
      "client/src/components/AITutor.tsx",
      "client/src/components/MockExamShell.tsx",
      "client/src/components/ReviewAITutor.tsx",
      "client/src/pages/Pricing.tsx",
      "client/src/pages/StudentDashboard.tsx",
    ].map(read);

    expect(tutorMark).toContain("BookOpenCheck");
    expect(tutorMark).toContain("BrainCircuit");
    for (const source of tutorSurfaces) {
      expect(source).toContain("TutorGuideMark");
      expect(source).not.toContain("🤖");
    }
    // The shared-layout landing lists tools as text rather than rendering a tutor control.
    const usLanding = read("client/src/pages/USLanding.tsx");
    expect(usLanding).toContain("Try 10 free AI Tutor messages per course, with a daily allowance for active course-pass holders.");
    expect(usLanding).not.toContain("🤖");
  });

  it("keeps headings and header controls readable where one rule used to hide them", () => {
    const learning = read("client/src/styles/LearningRedesign.css");
    const learner = read("client/src/styles/LearnerRedesign.css");
    const publicCss = read("client/src/styles/PublicRedesign.css");
    const rulesFor = (css: string, selector: string) => css.split("}").filter(rule => rule.split("{")[0].includes(selector));

    // Incident Command is a light workspace: nothing may force its headings white.
    for (const rule of rulesFor(learning, ".command-page")) {
      expect(rule).not.toMatch(/(?:^|[;{\s])color:\s*(?:#fff\b|#ffffff|white|#f7fbfc)/i);
      expect(rule).not.toContain("--lr-deep");
    }
    // The 3D lab link is a white button with blue text, so no rule may fill it blue.
    for (const rule of rulesFor(learning, ".guide-nav__actions a")) expect(rule).not.toMatch(/background/);
    // Dark panels on learner pages keep white headings; the page rule would make them black.
    expect(learner).toContain(".learner-redesign .text-white :is(h1, h2, h3, h4, h5, h6) { color: inherit !important; }");
    // A page-wide link colour also recoloured the site header that sits inside the page.
    for (const page of ["faq", "legal", "refund", "pricing", "about", "contact"]) {
      expect(publicCss).not.toMatch(new RegExp(`\\.public-redesign-${page} a\\s*\\{[^}]*color`));
    }
  });
});

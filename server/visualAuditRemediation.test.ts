import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { TRADES } from "../shared/trades";

function source(relativePath: string): string {
  return readFileSync(resolve(process.cwd(), relativePath), "utf8");
}

describe("live visual-audit remediation", () => {
  it("keeps the 309A course public and discoverable", () => {
    const app = source("client/src/App.tsx");
    const mock = source("client/src/pages/Electrician309AMockExam.tsx");
    const flashcards = source("client/src/pages/Electrician309AFlashcards.tsx");
    const server = source("server/_core/index.ts");

    expect(app).toContain('<Route path={"/electrician-309a"}');
    const pageSsr = source("server/pageSsr.ts");

    // The menu and the homepage both read the list of trades.
    const electrician = TRADES.find(trade => trade.id === "electrician")!;
    expect(electrician.start).toBe("/courses/electrician-309a");
    expect(electrician.links.map(link => link.href)).toContain("/electrician-309a");
    expect(mock).not.toContain("noindex");
    expect(flashcards).not.toContain("noindex: true");
    expect(server).not.toContain('"X-Robots-Tag", "noindex, nofollow"');
    expect(pageSsr).toContain('path: "/electrician-309a"');
  });

  it("uses accurate public trust and free-preview copy", () => {
    const landing = source("client/src/pages/Landing.tsx");
    const about = source("client/src/pages/About.tsx");
    const us = source("client/src/pages/USLanding.tsx");
    const usLayout = source("client/src/components/USPageLayout.tsx") + source("client/src/components/SiteFooter.tsx");
    const discovery = source("client/src/components/HomepageCourseDiscovery.tsx");
    const finder = source("client/src/components/CourseFinder.tsx");

    expect(landing).not.toContain("Not affiliated with MOECP, OWWCO, EOCP, WPI");
    expect(landing).toContain("All rights reserved.");
    expect(landing).toContain("15 practice questions and 10 AI Tutor messages");
    expect(landing).not.toContain("{passPriceLabel}");
    expect(landing).toContain('section id="faq"');
    expect(landing).toContain('<Link href="/refund">{t("Refund policy", "Politique de remboursement")}</Link>');
    expect(landing).toContain('aria-invalid={Boolean(fieldErrors.email)}');
    expect(landing).toContain("Enter a valid email address.");
    expect(landing).toContain("Enter at least 10 characters so we can help.");
    expect(about).toContain("15 practice questions and 10 AI Tutor messages");
    expect(about).not.toContain("FDEP exam in Florida");
    expect(about).not.toContain("Master's student");
    // The shared-layout redesign replaces the old statistics with the shared finder and a course-first hero.
    expect(us).toContain("Exam providers and local grades differ by state");
    expect(us).toContain('<HomepageCourseDiscovery defaultCountry="us" />');
    expect(discovery).toContain('<CourseFinder country="us" />');
    expect(finder).toContain("US_STATE_NAMES.map");
    expect(us).toContain("Classes I–IV across the four streams");
    expect(us).toContain("Dedicated US Class I courses cover water treatment and water distribution in US customary units");
    expect(us).toContain("Match the course to your state approval.");
    expect(us).toContain("Study tools vary by course");
    expect(us).toMatch(/<USPageLayout\b[^>]*>/);
    expect(usLayout).toContain("Not affiliated with or endorsed by WPI, ABC or a state certification authority");
    expect(usLayout).toContain("State rules, exam versions and local grade names can differ");
    expect(usLayout).toContain("Confirm your exam before choosing a course");
    expect(us).not.toMatch(/132400|10700|58,260/);
    expect(us).not.toContain("const TESTIMONIALS");
  });

  it("explains active graduated pricing and approved Teams checkout", () => {
    const pricing = source("client/src/pages/Pricing.tsx");
    const teams = source("client/src/pages/Teams.tsx");

    expect(pricing).toContain("Graduated discounts apply only to seats inside each volume band");
    expect(pricing).toMatch(/Average [Pp]er [Oo]perator/);
    expect(pricing).toContain("off those seats");
    expect(teams).toContain("Stripe checkout and paid invoice");
    expect(teams).toContain("createTeamCheckout.mutate");
    expect(teams).toContain("Each operator gets 6 months of access to one course. Combine courses in one order.");
    expect(teams).toContain("Blended discount:");
  });

  it("does not nest buttons inside links on audited public surfaces", () => {
    const auditedFiles = [
      "client/src/pages/Landing.tsx",
      "client/src/pages/Pricing.tsx",
      "client/src/pages/USLanding.tsx",
      "client/src/pages/About.tsx",
      "client/src/pages/Teams.tsx",
      "client/src/components/QuizShell.tsx",
      "client/src/components/FlashcardShell.tsx",
    ];

    for (const file of auditedFiles) {
      expect(source(file), file).not.toMatch(/<(?:Link|a)\b[^>]*>\s*<button\b/s);
    }
  });

  it("loads the homepage without an extra lazy-route round trip", () => {
    const app = source("client/src/App.tsx");
    expect(app).toContain('import Landing from "./pages/Landing";');
    expect(app).not.toContain('const Landing = lazy(() => import("./pages/Landing"))');
  });

  it("shows the Google review request only after course access is restored", () => {
    const account = source("client/src/pages/Account.tsx");
    expect(account).toContain("{hasActiveAccess && <div");
    expect(account).toContain("Rate Echelon on Google");
  });
});

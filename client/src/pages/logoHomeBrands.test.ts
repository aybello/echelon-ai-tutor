import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = (file: string) => readFileSync(new URL(file, import.meta.url), "utf8");

describe("page-specific logo home links", () => {
  it("uses SiteHomeLink for the Landing footer logo and name", () => {
    const landing = source("./Landing.tsx");
    expect(landing).toContain('import SiteHomeLink from "@/components/SiteHomeLink"');
    const brand = landing.match(/<SiteHomeLink\b[^>]*className="homepage-footer-brand"[^>]*>([\s\S]*?)<\/SiteHomeLink>/);
    expect(brand).not.toBeNull();
    expect(brand![0]).toContain('aria-label={t("Echelon Institute home", "Accueil Echelon Institute")}');
    expect(brand![1]).toContain("src={ECHELON_LOGO_URL}");
    expect(brand![1]).toContain("<strong>Echelon Institute</strong>");
  });

  it("links the Admin logo and name but leaves its close control outside the anchor", () => {
    const admin = source("./Admin.tsx");
    expect(admin).toContain('import SiteHomeLink from "@/components/SiteHomeLink"');
    const brand = admin.match(/<div className="admin-sidebar-brand">\s*(<button[^>]*className="admin-sidebar-close"[^\n]*<\/button>)\s*<SiteHomeLink\b[^>]*className="admin-sidebar-brand-link"[^>]*>([\s\S]*?)<\/SiteHomeLink>/);
    expect(brand).not.toBeNull();
    const [, closeButton, logo] = brand!;
    expect(logo).toContain("src={ECHELON_LOGO_URL}");
    expect(logo).toContain("<strong>Echelon Institute</strong>");
    expect(logo).not.toMatch(/<button\b/);
    expect(closeButton).toContain('aria-label="Close navigation"');
    expect(closeButton).toContain("onClick={() => setNavigationOpen(false)}");
  });
});

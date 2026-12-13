/** Regional hreflang emission and Organization sameAs population. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { injectSeoIntoTemplate, STATIC_PAGE_META } from "./pageSsr";

const template = readFileSync("client/index.html", "utf8");
function render(path: string) {
  const meta = STATIC_PAGE_META.find(page => page.path === path);
  if (!meta) throw new Error(`Missing public metadata for ${path}`);
  return injectSeoIntoTemplate(template, meta);
}

describe("Organization JSON-LD", () => {
  it("populates sameAs with the LinkedIn company page", () => {
    const homepage = STATIC_PAGE_META.find(m => m.path === "/");
    expect(homepage?.jsonLd).toBeDefined();
    expect(homepage!.jsonLd).toContain("https://www.linkedin.com/company/echeloninstitute");
  });
});

describe("hreflang pairs", () => {
  it.each(["/", "/us"])("emits the exact cross-domain homepage language pair on %s", path => {
    const html = render(path);
    expect(html.match(/rel="alternate" hreflang=/g)).toHaveLength(3);
    expect(html).toContain('hreflang="en-CA" href="https://echeloninstitute.ca/"');
    expect(html).toContain('hreflang="en-US" href="https://echelonpass.com/"');
    expect(html).toContain('hreflang="x-default" href="https://echeloninstitute.ca/"');
    expect(html).not.toContain('hreflang="en-US" href="https://echeloninstitute.ca/us"');
  });

  it.each(["/wpi", "/us/courses", "/us/states"])("does not claim non-equivalent catalogues are translations on %s", path => {
    expect(render(path)).not.toContain("hreflang=");
  });

  it.each([
    ["/", "https://echeloninstitute.ca/", "en_CA"],
    ["/us", "https://echelonpass.com/", "en_US"],
    ["/us/courses", "https://echelonpass.com/us/courses", "en_US"],
    ["/wpi", "https://echeloninstitute.ca/wpi", "en_CA"],
  ])("keeps canonical and Open Graph locale regional on %s", (path, canonical, locale) => {
    const html = render(path);
    expect(html.match(/rel="canonical"/g)).toHaveLength(1);
    expect(html).toContain(`rel="canonical" href="${canonical}"`);
    expect(html).toContain(`property="og:url" content="${canonical}"`);
    expect(html).toContain(`property="og:locale" content="${locale}"`);
  });
});

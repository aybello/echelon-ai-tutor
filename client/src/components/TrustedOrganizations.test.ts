import { createHash } from "node:crypto";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TrustedOrganizations from "./TrustedOrganizations";
import { customers } from "@/lib/trustedOrganizations";

beforeEach(() => vi.stubGlobal("React", React));
afterEach(() => vi.unstubAllGlobals());

const render = () => renderToStaticMarkup(React.createElement(TrustedOrganizations));
const css = readFileSync(new URL("./TrustedOrganizations.css", import.meta.url), "utf8");
const source = readFileSync(new URL("./TrustedOrganizations.tsx", import.meta.url), "utf8");
const customerLists = (html: string) => [...html.matchAll(/<ul\b[^>]*>([\s\S]*?)<\/ul>/g)];

describe("homepage trusted organizations", () => {
  it("lists exactly the four requested customer organizations in the original list", () => {
    expect(customers.map(item => item.name)).toEqual([
      "Utilities Kingston", "City of Winnipeg", "City of Quinte West", "Clearford",
    ]);
    const html = render();
    const customerGroup = html.split('class="trusted-organizations-customers"')[1].split('class="trusted-organizations-supporter"')[0];
    expect(customerGroup).toContain('aria-labelledby="trusted-organizations-title"');
    expect(customerGroup).toContain(">Used by operators at</h2>");
    expect(customerGroup).toContain(`--customer-count:${customers.length}`);
    expect(customerGroup).not.toContain("Trusted by");
    expect(customerGroup).not.toContain("<p>");
    const [original] = customerLists(customerGroup);
    expect(original[0]).not.toContain("aria-hidden");
    expect(original[1].match(/<li>/g)).toHaveLength(customers.length);
    for (const customer of customers) expect(original[1]).toContain(`<figcaption>${customer.name}</figcaption>`);
    expect(customerGroup).not.toContain("Black Entrepreneurship Alliance");
  });

  it("duplicates only customers in an identical non-interactive, aria-hidden presentation list", () => {
    const lists = customerLists(render());
    expect(lists).toHaveLength(2);
    const [original, clone] = lists;
    expect(clone[0]).toContain('aria-hidden="true" role="presentation"');
    expect(clone[1]).toBe(original[1]);
    expect(clone[1].match(/<li>/g)).toHaveLength(customers.length);
    expect(clone[1]).not.toMatch(/<(?:a|button|input|select|textarea)\b|tabindex|\bid=/i);
  });

  it("removes BEA and the supporter section entirely", () => {
    expect(render()).not.toMatch(/Black Entrepreneurship Alliance|bea_560997bf|Supported by|trusted-organizations-supporter/);
    expect(render()).toContain('aria-label="Customer organizations"');
    const data = readFileSync(new URL("../lib/trustedOrganizations.json", import.meta.url), "utf8");
    expect(data).not.toMatch(/black-entrepreneurship-alliance|bea_560997bf/);
    expect(render()).not.toMatch(/endorsed|official partner|funded by|applied to|Startup Canada|Black Founders Network/i);
  });

  it("uses official assets with meaningful alt text, dimensions and persistent labels", () => {
    const html = render();
    expect(html.match(/<img /g)).toHaveLength(2 * customers.length);
    for (const organization of customers) {
      if (organization.slug === "clearford") {
        expect(organization.runtimeUrl).toBe(`/organizations/clearford-${organization.sha256.slice(0, 8)}.png`);
        const png = readFileSync(new URL(`../../public${organization.runtimeUrl}`, import.meta.url));
        expect(createHash("sha256").update(png).digest("hex")).toBe(organization.sha256);
        expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([organization.width, organization.height]);
      } else {
        expect(organization.runtimeUrl).toMatch(/^\/manus-storage\/[\w.-]+$/);
      }
      expect(organization.sourcePage).toMatch(/^https:\/\//);
      expect(organization.sourceAsset).toMatch(/^https:\/\//);
      expect(organization.sha256).toMatch(/^[a-f0-9]{64}$/);
      expect(organization.width).toBeGreaterThan(0);
      expect(organization.height).toBeGreaterThan(0);
      expect(organization.logoDisplayAllowed).toBe(true);
      expect(Object.keys(organization).sort()).toEqual([
        "height", "logoDisplayAllowed", "name", "runtimeUrl", "sha256", "slug", "sourceAsset", "sourcePage", "width",
      ]);
      expect(html).toContain(`src="${organization.runtimeUrl}"`);
      expect(html).toContain(`alt="${organization.name} logo"`);
      expect(html).toContain(`width="${organization.width}" height="${organization.height}"`);
      expect(html).toContain(`<figcaption>${organization.name}</figcaption>`);
    }
    expect(html.match(/loading="eager" decoding="async"/g)).toHaveLength(2 * customers.length);
    expect(html).not.toContain("<a ");
    expect(source).not.toMatch(/onError|useEffect|IntersectionObserver|ResizeObserver|setTimeout|setInterval|requestAnimationFrame|carousel|scrollIntoView/);
  });

  it.each(
    ["city-of-winnipeg", "clearford"].flatMap(slug =>
      [false, undefined, "true"].map(flag => ({ slug, flag })),
    ),
  )("withholds original and cloned marks unless the display flag is strict true ($slug, $flag)", ({ slug, flag }) => {
    const organization = customers.find(item => item.slug === slug)!;
    const allowed = organization.logoDisplayAllowed;
    try {
      Object.assign(organization, { logoDisplayAllowed: flag });
      const html = render();
      expect(html.match(/<img /g)).toHaveLength(2 * (customers.length - 1));
      expect(html).not.toContain(`src="${organization.runtimeUrl}"`);
      for (const list of customerLists(html)) expect(list[1]).toContain(`<figcaption>${organization.name}</figcaption>`);
      expect(html).not.toMatch(/permission|pending|written|legal/i);
    } finally {
      organization.logoDisplayAllowed = allowed;
    }
  });

  it("removes the visible pause control while retaining reduced-motion support", () => {
    expect(render()).not.toMatch(/<button|Pause logo animation|Resume logo animation|data-paused/);
    expect(source).not.toContain("useState");
    expect(css).toContain(".trusted-organizations-customers:hover .trusted-organizations-list");
    expect(css).toContain(".trusted-organizations-customers:focus-within .trusted-organizations-list");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
  });

  it("uses equal viewport-filling groups and a transform-only 24-second seamless loop", () => {
    expect(css).toContain(".trusted-organizations-track { display: flex; width: 100%; }");
    expect(css).toMatch(/\.trusted-organizations-list\s*\{[^}]*grid-template-columns: repeat\(var\(--customer-count\), minmax\(120px, 1fr\)\)/);
    expect(css).toMatch(/\.trusted-organizations-list\s*\{[^}]*gap: 28px;[^}]*flex-shrink: 0;[^}]*min-width: 100%;[^}]*width: max-content;[^}]*padding: 0 28px 0 0;/);
    expect(css).toContain("animation: trusted-organizations-marquee 24s linear infinite");
    expect(css).toContain("from { transform: translateX(0); }");
    expect(css).toContain("to { transform: translateX(-100%); }");
    expect(css).toContain("@media (prefers-reduced-motion: no-preference)");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain(".trusted-organizations-viewport { overflow: visible; }");
    expect(css).toContain(".trusted-organizations-list[aria-hidden=\"true\"] { display: none; }");
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*?animation: none;\s*transform: none;/);
  });

  it("fits the static Teams banner in one desktop row and two columns on phones", () => {
    const teams = ".teams-redesign--public .trusted-organizations .trusted-organizations-list";
    const rules = css.replace(/\s+/g, " ");
    expect(rules).toContain(`${teams} { grid-template-columns: repeat(var(--customer-count), minmax(0, 1fr));`);
    expect(rules).toContain(`@media (max-width: 780px) { ${teams} { grid-template-columns: repeat(2, minmax(0, 1fr));`);
  });

  it("keeps full-color contained marks on white without an empty supporter column", () => {
    expect(css).toContain("background: #fff");
    expect(css).toContain("color: #000");
    expect(css).toContain("object-fit: contain");
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*?grid-template-columns: repeat\(var\(--customer-count\), minmax\(0, 1fr\)\)/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*?@media \(max-width: 640px\)\s*\{\s*\.trusted-organizations-list\s*\{\s*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
    expect(css).not.toContain("li:last-child");
    expect(css).not.toContain("max-width: 360px");
    expect(css).toMatch(/\.trusted-organizations-inner\s*\{[^}]*grid-template-columns: minmax\(0, 1fr\)/);
    expect(css).toMatch(/\.trusted-organizations-logo\s*\{[^}]*height: 94px;/);
    expect(css).toMatch(/\.trusted-organizations-logo img\s*\{[^}]*max-height: 46px;/);
    expect(css).toMatch(/@media \(max-width: 640px\)[\s\S]*?\.trusted-organizations-logo\s*\{ height: 90px; \}\s*\.trusted-organizations-logo img\s*\{ max-height: 42px; \}/);
    expect(css).not.toContain(".trusted-organizations-mark--city-of-winnipeg");
    expect(css).not.toContain(".trusted-organizations-supporter");
    expect(css).not.toMatch(/(?:^|[;{])\s*(?:filter|opacity)\s*:/m);
    expect(css).not.toMatch(/object-fit:\s*cover/);
  });
});

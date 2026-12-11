import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync(new URL("./_core/index.ts", import.meta.url), "utf8");

describe("managed training media security policy", () => {
  it("permits same-origin media and only the verified storage redirect origin", () => {
    const directive = source.match(/mediaSrc:\s*\[([^\]]*)\]/)?.[1];
    expect(directive).toBeDefined();
    const origins = [...directive!.matchAll(/"([^"]*)"/g)].map(match => match[1]);
    expect(origins).toEqual(["'self'", "https://d36hbw14aib5lz.cloudfront.net"]);
  });

  it("keeps default, object, form and connection policy boundaries unchanged", () => {
    expect(source).toContain('defaultSrc: ["\'self\'"]');
    expect(source).toContain('objectSrc: ["\'none\'"]');
    expect(source).toContain('formAction: ["\'self\'", "https://checkout.stripe.com"]');
    const connections = source.match(/connectSrc:\s*\[([\s\S]*?)\]/)?.[1];
    expect(connections).not.toContain("cloudfront");
    expect(source).not.toMatch(/mediaSrc:\s*\[[^\]]*(?:"\*"|"https:"|"https:\/\/\*\.)/);
  });
});

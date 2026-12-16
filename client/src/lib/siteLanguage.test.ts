import { describe, expect, it } from "vitest";
import { defaultSiteLanguage } from "./siteLanguage";

describe("starting site language", () => {
  it("starts the Quebec section in French", () => {
    expect(defaultSiteLanguage("/quebec", ["en-CA"])).toBe("fr");
    expect(defaultSiteLanguage("/quebec/pratique/qc-opa", ["en-US"])).toBe("fr");
  });
  it("follows a French browser elsewhere and stays English otherwise", () => {
    expect(defaultSiteLanguage("/", ["fr-CA", "en"])).toBe("fr");
    expect(defaultSiteLanguage("/", ["en-CA", "fr-CA"])).toBe("en");
    expect(defaultSiteLanguage("/pricing", [])).toBe("en");
    // A path that only starts with the same letters is not the Quebec section.
    expect(defaultSiteLanguage("/quebecois-guide", ["en"])).toBe("en");
  });
});

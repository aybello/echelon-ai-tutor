import React from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import FeatureAnnouncements, { FeatureAnnouncements as NamedFeatureAnnouncements, FeatureAnnouncementNewLabel } from "./FeatureAnnouncements";

beforeEach(() => { vi.stubGlobal("React", React); });
afterEach(() => { vi.unstubAllGlobals(); });
const manager = { audience: "manager" as const, identityKey: "manager@example.test", organizationId: 7 };

describe("announcement SSR and public component contract", () => {
  it("exports the main component both ways and the optional non-interactive label", () => {
    expect(NamedFeatureAnnouncements).toBe(FeatureAnnouncements);
    expect(renderToString(React.createElement(FeatureAnnouncementNewLabel))).toContain(">New</span>");
  });

  it("renders no scoped UI without a resolved account and organization", () => {
    expect(renderToString(React.createElement(FeatureAnnouncements, { ...manager, identityKey: undefined, available: true }))).toBe("");
    expect(renderToString(React.createElement(FeatureAnnouncements, { ...manager, organizationId: null, available: true }))).toBe("");
    expect(renderToString(React.createElement(FeatureAnnouncements, { ...manager, audience: "applicant" as "manager", available: true }))).toBe("");
  });

  it("needs no query provider or storage during SSR and suppresses the card before scoped hydration", () => {
    vi.stubGlobal("window", { get localStorage() { throw Error("must not read during SSR"); } });
    const html = renderToString(React.createElement(FeatureAnnouncements, { ...manager, available: true }));
    expect(html).toContain("new");
    expect(html).not.toContain("Give your team");
    expect(html).not.toContain("/team?view=desk");
    expect(html).not.toContain("manager@example.test");
  });

  it("keeps a permanent history trigger without advertising an unready or invented learner feature", () => {
    for (const props of [manager, { ...manager, available: false }, { audience: "learner" as const, identityKey: "learner@example.test", available: true }]) {
      const html = renderToString(React.createElement(FeatureAnnouncements, props));
      expect(html).toContain("new");
      expect(html).not.toContain("Training Desk");
      expect(html).not.toContain("/pricing");
      expect(html).toContain("min-h-11");
    }
  });
});

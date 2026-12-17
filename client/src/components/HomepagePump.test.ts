import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Router } from "wouter";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import HomepagePump from "./HomepagePump";

beforeAll(() => vi.stubGlobal("React", React));
afterAll(() => vi.unstubAllGlobals());

describe("homepage pump first presentation", () => {
  it("renders a stable 3D loading state, not a different pump drawing", () => {
    const html = renderToStaticMarkup(createElement(Router, { ssrPath: "/", children: createElement(HomepagePump, { active: true }) }));
    expect(html).toContain('data-pump-state="loading"');
    expect(html).toContain("Loading 3D pump");
    expect(html).not.toContain('class="pump-diagram"');
    expect(html).toContain("Impeller");
    expect(html).toContain('aria-label="Next part"');
    expect(html).toContain("/equipment-lab/centrifugal-pump?part=impeller");
  });
});

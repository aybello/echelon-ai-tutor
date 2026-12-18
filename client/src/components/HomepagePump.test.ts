import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Router } from "wouter";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import HomepagePump from "./HomepagePump";

beforeAll(() => vi.stubGlobal("React", React));
afterAll(() => vi.unstubAllGlobals());

describe("homepage pump first presentation", () => {
  it("shows the matching first frame and announces the interactive pump while loading", () => {
    const html = renderToStaticMarkup(createElement(Router, { ssrPath: "/", children: createElement(HomepagePump, { active: true }) }));
    expect(html).toContain('data-pump-state="loading"');
    expect(html).toContain('<img src="/images/homepage-pump-first-frame-v1.webp"');
    expect(html).toContain('role="status"><span>Preparing interactive pump</span>');
    expect(html).not.toContain('class="pump-diagram"');
    expect(html).toContain("Impeller");
    expect(html).toContain('aria-label="Next part"');
    expect(html).toContain("/equipment-lab/centrifugal-pump?part=impeller");
  });
});

import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it, vi } from "vitest";
import TrainingShowcase from "./TrainingShowcase";
import { TRAINING_EXAMPLES } from "@/lib/trainingExamples";

beforeAll(() => vi.stubGlobal("React", React));
const render = (compact = false) => renderToStaticMarkup(createElement(TrainingShowcase, { compact }));

describe("finished training showcase", () => {
  it("shows both Peel examples on home and all four finished examples on Partnerships", () => {
    const compact = render(true), full = render();
    expect(compact.match(/<video\b/g)).toHaveLength(2);
    expect(full.match(/<video\b/g)).toHaveLength(4);
    expect(compact).not.toContain("R.C. Harris");
    expect(compact).not.toContain("Dewatering centrifuge");
    for (const title of ["Arthur P. Kennedy", "Peel Region Wastewater Treatment"]) {
      expect(compact).toContain(title);
      expect(full).toContain(title);
    }
    expect(full).toContain("R.C. Harris");
    expect(full).toContain("Dewatering centrifuge");
  });

  it("uses native, inline, user-controlled video without auto-download or autoplay", () => {
    const html = render();
    expect(html.match(/controls=""/g)).toHaveLength(4);
    expect(html.match(/playsInline=""/g)).toHaveLength(4);
    expect(html.match(/crossorigin="anonymous"/gi)).toHaveLength(4);
    expect(html.match(/preload="none"/g)).toHaveLength(4);
    expect(html).not.toMatch(/autoplay|autoPlay|<iframe/);
    expect(html.match(/kind="captions"/g)).toHaveLength(4);
    expect(html.match(/srcLang="en"/g)).toHaveLength(4);
    expect(html).not.toContain('default=""');
  });

  it("keeps durable managed media, unique identities and measured video durations", () => {
    expect(new Set(TRAINING_EXAMPLES.map(item => item.id)).size).toBe(4);
    for (const item of TRAINING_EXAMPLES) {
      for (const field of [item.videoSrc, item.posterSrc, item.captionsSrc]) {
        expect(field).toMatch(/^\/manus-storage\/public\/[\w.-]+$/);
        expect(field).not.toMatch(/computer|localhost|127\.0\.0\.1|pending|-FINAL\./i);
        // Reject the retired Peel water video, poster and captions by upload suffix.
        expect(field).not.toMatch(/_(?:56c06889|a87c2fde|d530f8e3)\./);
      }
    }
    expect(TRAINING_EXAMPLES.map(item => item.durationLabel)).toEqual(["3:15", "3:17", "2:58", "3:56"]);
  });

  it("routes employer interest into the existing partnership contact form, never individual pricing", () => {
    expect(render(true)).toContain('href="/partnerships#contact"');
    expect(render(true)).toContain('href="/partnerships#training-examples"');
    expect(render()).toContain('href="#contact"');
    expect(render()).not.toMatch(/href="\/pricing|Individual Exam Pass|individual plan/i);
    expect(render()).toContain("Not commissioned or endorsed");
    expect(render()).toContain("not operating procedures");
  });

  it("keeps production model names and settings out of public copy and media filenames", () => {
    expect(JSON.stringify(TRAINING_EXAMPLES)).not.toMatch(/astra|openai|gpt|6_3|63max|63high|FINAL/i);
    expect(render()).not.toMatch(/astra|openai|gpt|reasoning effort/i);
  });

  it("mounts the component on both discovery surfaces and protects employer navigation", () => {
    const read = (file: string) => readFileSync(file, "utf8");
    expect(read("client/src/pages/Landing.tsx")).toContain("<TrainingShowcase compact");
    expect(read("client/src/pages/Partnerships.tsx")).toContain("<TrainingShowcase");
    expect(read("client/src/components/SiteNav.tsx")).toMatch(/isEmployerRoute[^\n]+"\/partnerships"/);
  });
});

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import PumpSound, { fillPumpSound } from "./PumpSound";

afterEach(() => vi.restoreAllMocks());

it("omits the optional sound control when Web Audio is unavailable", () => {
  const button = createElement(PumpSound, {
    speed: 100,
    cavitating: true,
    stopped: false,
  });
  expect(renderToStaticMarkup(button)).toBe("");
});

it("keeps the running motor audible independently of a decaying gravel impact", () => {
  // Centre the background noise and trigger a single impact on the first frame.
  vi.spyOn(Math, "random")
    .mockReturnValue(0.5)
    .mockReturnValueOnce(0.5)
    .mockReturnValueOnce(0);
  const motor = new Float32Array(1200);
  const gravel = new Float32Array(motor.length);
  fillPumpSound(motor, gravel);

  const peak = (samples: Float32Array) => Math.max(...samples.map(Math.abs));
  expect(peak(motor)).toBeLessThan(0.05);
  expect(peak(motor.subarray(800))).toBeGreaterThan(0.02);
  expect(peak(gravel.subarray(0, 80))).toBeGreaterThan(0.02);
  expect(peak(gravel.subarray(800))).toBeLessThan(0.0001);
});

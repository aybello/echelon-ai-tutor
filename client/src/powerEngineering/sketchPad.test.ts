import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { isSketch, SketchPad, type Sketch } from "./SketchPad";

const sample: Sketch = [
  [
    [0, 0],
    [0.5, 0.125],
    [1, 1],
  ],
  [[0, 1]],
];

describe("isSketch", () => {
  it("supports blank pads, individual dots, edges and fractional positions", () => {
    expect(isSketch([])).toBe(true);
    expect(isSketch(sample)).toBe(true);
    expect(isSketch(JSON.parse(JSON.stringify(sample)))).toBe(true);
  });

  it("rejects missing strokes, empty strokes, sparse arrays and malformed pairs", () => {
    for (const value of [
      null,
      false,
      {},
      [null],
      [[]],
      [0, 1],
      [[0, 1]],
      [[[]]],
      [[[0]]],
      [[[0, 0, 0]]],
      Array(1),
      [Array(1)],
      [[Array(2)]],
    ]) {
      expect(isSketch(value)).toBe(false);
    }
  });

  it("requires both coordinates to be finite numbers in the unit square", () => {
    for (const n of [
      -0.0001,
      1.0001,
      NaN,
      Infinity,
      -Infinity,
      "0",
      null,
      true,
    ]) {
      expect(isSketch([[[n, 1]]])).toBe(false);
      expect(isSketch([[[0, n]]])).toBe(false);
    }
  });

  it("enforces the individual and combined size limits inclusively", () => {
    const dot = [[0, 1]];
    const dots = Array(128).fill(dot);
    const line = Array(1024).fill([1, 0]);
    const lines = Array(8).fill(line);
    expect(isSketch(dots)).toBe(true);
    expect(isSketch([...dots, dot])).toBe(false);
    expect(isSketch([[...line, [0, 1]]])).toBe(false);
    expect(isSketch(lines)).toBe(true);
    expect(isSketch([...lines, dot])).toBe(false);
  });
});

describe("SketchPad synthetic rendering", () => {
  function render(value: Sketch, readOnly = false) {
    const onChange = vi.fn();
    const html = renderToStaticMarkup(
      createElement(SketchPad, { value, onChange, readOnly })
    );
    expect(onChange).not.toHaveBeenCalled();
    return html;
  }

  it("draws distinct strokes including a dot in normalized space", () => {
    const html = render(sample);
    expect(html).toContain('viewBox="0 0 1 1"');
    expect(html).toContain('d="M0,0 0.5,0.125 1,1 M0,1h0"');
    expect(html).toContain('aria-label="Sketch, 2 strokes"');
    expect(html).toContain("answer field");
    expect(html).toContain('data-drawable="true"');
    expect(html.match(/<button type="button"/g)).toHaveLength(2);
  });

  it("disables destructive controls before the first stroke", () => {
    const html = render([]);
    expect(html.match(/<button [^>]*disabled/g)).toHaveLength(2);
    expect(html).not.toContain("<path");
  });

  it("retains undo at capacity and stops accepting new drawing", () => {
    const html = render(Array(128).fill([[0, 0]]));
    expect(html).toContain('data-drawable="false"');
    expect(html).toContain("Sketch limit reached");
    expect(html).toContain(">Undo</button>");
    expect(html).not.toContain("disabled");
  });

  it("displays the same strokes without controls when locked", () => {
    const html = render(sample, true);
    expect(html).toContain('data-drawable="false"');
    expect(html).toContain("<path");
    expect(html).not.toContain("<button");
    expect(html).not.toContain("answer field");
  });

  it("does not emit malformed input as drawing data", () => {
    const html = render([[[Number.NaN, 0]]]);
    expect(html).toContain('role="alert"');
    expect(html).not.toContain("<svg");
  });
});

import { describe, it, expect } from "vitest";
import { calculate, expressionLimit } from "./calculation";

describe("Power Engineering scratch calculator", () => {
  it.each([
    ["3+4*5", 23],
    ["(3 + 4) × 5", 35],
    ["2^3^2", 512],
    ["-3^2", -9],
    ["-2^-2", -0.25],
    ["9÷3×2", 6],
    ["sqrt(9)+.5", 3.5],
    ["2.1E−4 × 1E4", 2.1],
    ["1E+2", 100],
    ["log(1000) + ln(1)", 3],
    ["atan(1)", 45],
    ["cos(180)", -1],
    ["acos(0)+asin(-1)", 0],
    ["tan(45)", 1],
    ["sin(390)", 0.5],
    ["Ans + Ans", 10],
    ["2*pi/π", 2],
  ] as const)("evaluates %s", (e, n) =>
    expect(calculate(e, "deg", 5)).toBeCloseTo(n, 11)
  );
  it("distinguishes angles and uses full internal precision", () => {
    expect(calculate("sin(pi/2)", "rad")).toBe(1);
    expect(calculate("asin(1)", "rad")).toBe(Math.PI / 2);
    expect(calculate("Ans*3", "deg", calculate("1/3", "deg"))).toBe(1);
    expect(calculate("cos(270)", "deg")).toBe(0);
  });
  it.each([
    "",
    "Ans",
    "2π",
    "1 0",
    "(2+1",
    "1+1)",
    "3%",
    "3..0",
    "1E",
    "2/0",
    "0^0",
    "sqrt(-1)",
    "log(0)",
    "ln(-1)",
    "acos(2)",
    "asin(-2)",
    "tan(90)",
    "tan(-270)",
    "1E309",
    "1E-400",
    "1E-300/1E100",
    "10^-500",
    "a(2)",
    "9".repeat(expressionLimit + 1),
  ])("rejects %s", e => expect(() => calculate(e, "deg")).toThrow());
  it("flags a vertical tangent in radians", () =>
    expect(() => calculate("tan(3*pi/2)", "rad")).toThrow(/undefined/));
});
it("handles full rotations near quadrant boundaries", () => {
  expect(() => calculate("tan(11*pi/2)", "rad")).toThrow(/undefined/);
  expect(calculate("sin(11*pi)", "rad")).toBe(0);
  expect(calculate("tan(90-0.000001)", "deg")).toBeGreaterThan(1e7);
  expect(calculate("sin(1E-17)", "rad")).toBeCloseTo(1e-17, 21);
});

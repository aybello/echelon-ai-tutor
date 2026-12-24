import { describe, expect, it } from "vitest";
import { founderFixture } from "../../../../prototypes/ui-ux-preview/founderFixture";
import { cash, comparison, plotValues, rankRegions } from "./founderCharts";
import { founderRegions } from "./founderRegions";

describe("Founder overview", () => {
  it("distinguishes missing baselines, small moves, losses and no change", () => {
    expect(comparison(20, 0)).toBeNull();
    expect(comparison(0, 10)).toBe("−100.0%");
    expect(comparison(20, 20)).toBe("0.0%");
    expect(comparison(10001, 10000)).toBe("+<0.1%");
    expect(cash(145123, "usd")).toBe("US$1,451.23");
    expect(cash(0, "cad")).toBe("CA$0.00");
  });
  it("provides a unique shape for each Canadian province, territory, state and DC", () => {
    const codes = new Set(founderRegions.map(r => r.code));
    expect(codes.size).toBe(64);
    expect(founderRegions).toHaveLength(codes.size);
    expect([...codes].filter(k => k.startsWith("CA-"))).toHaveLength(13);
    expect(codes.has("US-DC")).toBe(true);
    expect(founderRegions.every(r => r.path.startsWith("M"))).toBe(true);
  });
  it.each([7, 30, 90] as const)(
    "reconciles the map, trend, channel and course breakdowns across %i days",
    days => {
      const report = founderFixture(days);
      for (const currency of ["cad", "usd"] as const) {
        const points = report.trend[currency].points;
        expect(points.map(p => p.day)).toEqual(report.days);
        const rows = rankRegions(report.courses, currency);
        const gross = rows.reduce((sum, row) => sum + row.cents, 0);
        const sales = report.sales.filter(r => r.currency === currency);
        expect(sales.reduce((sum, r) => sum + r.sales, 0)).toBe(gross);
        expect(points.reduce((sum, p) => sum + p.cents, 0)).toBe(gross);
        const orders = plotValues(points, "orders");
        expect(orders.current.reduce((a, b) => a + b, 0)).toEqual(
          rows.reduce((sum, r) => sum + r.orders, 0)
        );
        expect(orders.tick % 1).toBe(0);
        expect(orders.x(0)).toBe(0);
        expect(orders.x(days - 1)).toBe(600);
        expect(
          orders.y(Math.max(...orders.current, ...orders.previous))
        ).toBeGreaterThanOrEqual(0);
        expect(orders.line(orders.current)).not.toMatch(/NaN|Infinity/);
      }
    }
  );
  it("keeps empty periods at zero without mixing currencies or showing a fake increase", () => {
    const plot = plotValues([], "sales");
    expect(plot.tick).toBeGreaterThan(0);
    expect(plot.y(0)).toBe(184);
    expect(plot.line([])).toBe("");
    expect(rankRegions([], "cad")).toEqual([]);
  });
});

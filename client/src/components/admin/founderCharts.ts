import type { readFounderReport } from "../../../../server/founderMetrics";

export type FounderData = Awaited<ReturnType<typeof readFounderReport>>;
export type LedgerCurrency = "cad" | "usd";
export type DailyPoint = FounderData["trend"]["cad"]["points"][number];

const dayFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "UTC",
  month: "short",
  day: "numeric",
});
export const dayLabel = (day: string) => dayFormatter.format(new Date(day));
export const cash = (value: number, currency: LedgerCurrency) =>
  (currency === "cad" ? "CA$" : "US$") +
  (value / 100).toLocaleString("en-CA", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export function comparison(current: number, previous: number) {
  if (!previous) return null;
  const delta = ((current - previous) / previous) * 100;
  if (delta !== 0 && Math.abs(delta) < 0.1)
    return delta < 0 ? "−<0.1%" : "+<0.1%";
  return (
    (delta > 0 ? "+" : delta < 0 ? "−" : "") + Math.abs(delta).toFixed(1) + "%"
  );
}

export function plotValues(points: DailyPoint[], mode: "sales" | "orders") {
  const current = points.map(p =>
    mode === "sales" ? p.cents / 100 : p.orders
  );
  const previous = points.map(p =>
    mode === "sales" ? p.previousCents / 100 : p.previousOrders
  );
  const max = Math.max(1, ...current, ...previous);
  const scale = Math.pow(10, Math.floor(Math.log10(max / 4)));
  const step = Math.max(
    mode === "orders" ? 1 : 0.01,
    ([1, 2, 2.5, 5, 10].find(m => m * scale >= max / 4) ?? 10) * scale
  );
  const tick =
    mode === "orders" ? Math.ceil(step) : Math.ceil(step * 100) / 100;
  const x = (i: number) => (i * 600) / Math.max(points.length - 1, 1);
  const y = (v: number) => 184 - (180 * v) / (tick * 4);
  // Cubic segments stay inside each pair of observations, including zero days.
  function line(values: number[]) {
    return values
      .map((v, i) => {
        if (i === 0) return "M0," + y(v);
        if (points.length > 40) return "L" + x(i) + "," + y(v);
        const middle = (x(i - 1) + x(i)) / 2;
        return (
          "C" +
          middle +
          "," +
          y(values[i - 1]) +
          " " +
          middle +
          "," +
          y(v) +
          " " +
          x(i) +
          "," +
          y(v)
        );
      })
      .join(" ");
  }
  return { current, previous, x, y, line, tick };
}

export function rankRegions(
  courses: FounderData["courses"],
  currency: LedgerCurrency
) {
  const rows = new Map<
    string,
    { code: string; orders: number; cents: number }
  >();
  for (const row of courses) {
    if (row.currency !== currency) continue;
    const value = rows.get(row.region) ?? {
      code: row.region,
      orders: 0,
      cents: 0,
    };
    value.orders += row.orders;
    value.cents += row.cents;
    rows.set(row.region, value);
  }
  return Array.from(rows.values()).sort(
    (a, b) => b.cents - a.cents || a.code.localeCompare(b.code)
  );
}

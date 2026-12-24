import { useId, useState } from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import {
  cash,
  comparison,
  dayLabel,
  plotValues,
  type DailyPoint,
  type LedgerCurrency,
} from "./founderCharts";

export function FounderTrend({
  points,
  currency,
}: {
  points: DailyPoint[];
  currency: LedgerCurrency;
}) {
  const [mode, setMode] = useState<"sales" | "orders">("sales");
  const [cursor, setCursor] = useState<number | null>(null);
  const [compare, setCompare] = useState(true);
  const gradient = useId().replace(/:/g, "");
  const chart = plotValues(points, mode);
  const sales = mode === "sales",
    count = points.length;
  if (!count) return <p>No recorded period.</p>;
  const value = (i: number, prior = false) =>
    sales
      ? cash(prior ? points[i].previousCents : points[i].cents, currency)
      : String(prior ? points[i].previousOrders : points[i].orders);
  const current = points.reduce((t, p) => t + (sales ? p.cents : p.orders), 0);
  const previous = points.reduce(
    (t, p) => t + (sales ? p.previousCents : p.previousOrders),
    0
  );
  const delta = comparison(current, previous);
  const active = cursor !== null && cursor < count ? cursor : null;
  const index = active ?? count - 1;
  const hints = [0, 1, 2, 3, 4].map(i => Math.round(((count - 1) * i) / 4));
  const formatTick = (v: number) =>
    (sales ? "$" : "") +
    v.toLocaleString("en-CA", {
      notation: v >= 10000 ? "compact" : "standard",
      maximumFractionDigits: 2,
    });
  const label =
    dayLabel(points[index].day) +
    " · " +
    value(index) +
    (compare
      ? " · " + dayLabel(points[index].previousDay) + " · " + value(index, true)
      : "");
  return (
    <section className="fi-card fi-trend" aria-label="Daily sales and orders">
      <div className="fi-row">
        <h2>Sales trend</h2>
        <div className="fi-tabs" role="group" aria-label="Chart metric">
          {(["sales", "orders"] as const).map(m => (
            <button
              type="button"
              key={m}
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
            >
              {m === "sales" ? "Revenue" : "Orders"}
            </button>
          ))}
        </div>
      </div>
      <div className="fi-total">
        <strong>
          {sales ? cash(current, currency) : current.toLocaleString("en-CA")}
        </strong>
        {compare &&
          (delta ? (
            <span
              className={
                current < previous
                  ? "fi-down"
                  : current > previous
                    ? "fi-up"
                    : ""
              }
            >
              <span className="sr-only">
                {current < previous
                  ? "Down "
                  : current > previous
                    ? "Up "
                    : "Unchanged "}
              </span>
              {current < previous ? (
                <ArrowDownRight size={14} />
              ) : current > previous ? (
                <ArrowUpRight size={14} />
              ) : null}
              {delta.replace(/^[+−]/, "")}
            </span>
          ) : (
            <small>No prior {sales ? "sales" : "orders"}</small>
          ))}
      </div>
      <div className="fi-legend">
        <span>
          <i />
          {dayLabel(points[0].day)} – {dayLabel(points.at(-1)!.day)}
        </span>
        <button
          type="button"
          aria-pressed={compare}
          aria-label="Compare previous period"
          onClick={() => setCompare(!compare)}
        >
          <i /> Previous {count} days
        </button>
      </div>
      <div className="fi-chart">
        <div
          className="fi-plot"
          role="slider"
          tabIndex={0}
          aria-label={
            sales
              ? "Daily revenue in " + currency.toUpperCase()
              : "Daily orders"
          }
          aria-valuemin={1}
          aria-valuemax={count}
          aria-valuenow={index + 1}
          aria-valuetext={label}
          onFocus={() => setCursor(c => c ?? count - 1)}
          onBlur={() => setCursor(null)}
          onKeyDown={e => {
            const next = (
              {
                ArrowLeft: index - 1,
                ArrowDown: index - 1,
                ArrowRight: index + 1,
                ArrowUp: index + 1,
                Home: 0,
                End: count - 1,
                Escape: null,
              } as Record<string, number | null>
            )[e.key];
            if (next !== undefined) {
              e.preventDefault();
              setCursor(
                next === null ? null : Math.max(0, Math.min(count - 1, next))
              );
            }
          }}
          onPointerLeave={e => {
            if (e.pointerType !== "touch") setCursor(null);
          }}
          onPointerMove={e => {
            const b = e.currentTarget.getBoundingClientRect();
            setCursor(
              Math.max(
                0,
                Math.min(
                  count - 1,
                  Math.round(((e.clientX - b.left) / b.width) * (count - 1))
                )
              )
            );
          }}
          onPointerDown={e => {
            const b = e.currentTarget.getBoundingClientRect();
            setCursor(
              Math.max(
                0,
                Math.min(
                  count - 1,
                  Math.round(((e.clientX - b.left) / b.width) * (count - 1))
                )
              )
            );
          }}
        >
          {[0, 1, 2, 3, 4].map(n => (
            <div
              key={n}
              style={{ top: chart.y(n * chart.tick) / 1.9 + "%" }}
              className="fi-gridline"
            >
              <span>{formatTick(n * chart.tick)}</span>
            </div>
          ))}
          <svg
            viewBox="0 0 600 190"
            aria-hidden="true"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                <stop stopColor="#228bfa" stopOpacity=".24" />
                <stop offset="100%" stopColor="#3795fb" stopOpacity=".02" />
              </linearGradient>
            </defs>
            <path
              d={chart.line(chart.current) + " L600 184 H0 Z"}
              fill={"url(#" + gradient + ")"}
            />
            {compare && (
              <path
                d={chart.line(chart.previous)}
                stroke="#849bb4"
                strokeDasharray="5 5"
                strokeWidth="1.8"
                vectorEffect="non-scaling-stroke"
                fill="none"
              />
            )}
            <path
              d={chart.line(chart.current)}
              stroke="#1967d2"
              fill="none"
              strokeLinejoin="round"
              strokeWidth="2.7"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {hints.map((i, n) => (
            <span
              className="fi-x"
              key={i}
              style={{
                left: chart.x(i) / 6 + "%",
                transform: "translateX(-" + n * 25 + "%)",
              }}
            >
              {dayLabel(points[i].day)}
            </span>
          ))}
          <span
            aria-hidden
            className="fi-point"
            style={{
              left: chart.x(index) / 6 + "%",
              top: chart.y(chart.current[index]) / 1.9 + "%",
            }}
          />
          {active !== null && (
            <div
              aria-hidden
              className="fi-cursor"
              style={{ left: chart.x(index) / 6 + "%" }}
            >
              <div
                className={
                  index >= (count - 1) / 2 ? "fi-tooltip before" : "fi-tooltip"
                }
              >
                <div>
                  {dayLabel(points[index].day)} <b>{value(index)}</b>
                </div>
                {compare && (
                  <div>
                    {dayLabel(points[index].previousDay)}{" "}
                    <b>{value(index, true)}</b>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

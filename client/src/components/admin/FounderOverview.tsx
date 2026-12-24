import { useState } from "react";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "../../../../server/routers";
import {
  ArrowUpRight,
  CalendarDays,
  CalendarRange,
  CircleDollarSign,
  ShoppingBag,
  Building2,
  ChevronRight,
  GraduationCap,
  ShoppingCart,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { FounderTrend } from "./FounderTrend";
import {
  cash,
  dayLabel,
  rankRegions,
  type FounderData,
  type LedgerCurrency,
} from "./founderCharts";
import { founderRegions } from "./founderRegions";
import { acquisitionCosts } from "./FounderReport";
import { formatAdminPercent, rateFromCounts } from "@/lib/adminDashboard";

type Kpis = inferRouterOutputs<AppRouter>["admin"]["getProductKpis"];
type Props = {
  data: FounderData;
  currency: LedgerCurrency;
  kpis?: Kpis;
  unpaid?: number;
  openReport: (region?: string) => void;
  navigate: (tab: "orgs" | "examResults" | "revenue" | "learners") => void;
};
const names = new Map(founderRegions.map(r => [r.code, r.name]));
const colors = [
  "#e5ebf0",
  "#b6e7e5",
  "#73cfc6",
  "#30afa5",
  "#058379",
  "#055c58",
];
const number = (n: number) => n.toLocaleString("en-CA");
const pct = (n: number, denom: number) =>
  formatAdminPercent(rateFromCounts(n, denom));
const dateYear = (day: string) => new Date(day).getUTCFullYear();
function Metric({
  icon: Icon,
  label,
  value,
  caption,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  caption: string;
}) {
  return (
    <article>
      <span className="fi-label">
        <Icon aria-hidden size={17} />
        {label}
      </span>
      <strong>{value}</strong>
      <small>{caption}</small>
    </article>
  );
}

function Geography({
  data,
  currency,
  openReport,
}: Pick<Props, "data" | "currency" | "openReport">) {
  const rows = rankRegions(data.courses, currency);
  const ranked = rows.filter(row => names.has(row.code));
  const unplaced = rows
    .filter(row => !names.has(row.code))
    .reduce((n, row) => n + row.orders, 0);
  const [choice, setChoice] = useState("");
  const [hover, setHover] = useState("");
  const selected =
    ranked.find(r => r.code === hover) ||
    ranked.find(r => r.code === choice) ||
    ranked[0];
  const shade = (cents: number) =>
    colors[
      cents
        ? Math.max(1, Math.ceil(Math.sqrt(cents / (ranked[0]?.cents || 1)) * 5))
        : 0
    ];
  return (
    <section className="fi-card fi-geo" aria-label="Revenue by study region">
      <div className="fi-row">
        <h2>Sales by region</h2>
        <button
          type="button"
          className="fi-link"
          onClick={() => openReport("")}
        >
          All courses <ArrowUpRight size={14} />
        </button>
      </div>
      <div className="fi-muted">
        {ranked.length
          ? ranked.length +
            " study " +
            (ranked.length === 1 ? "region" : "regions")
          : "No mapped orders"}
        {unplaced > 0 ? " · " + unplaced + " unassigned" : ""} ·{" "}
        {currency.toUpperCase()}
      </div>
      <div className="fi-map">
        <svg
          viewBox="0 0 560 340"
          aria-hidden="true"
          onMouseLeave={() => setHover("")}
        >
          {founderRegions.map(({ code, path }) => {
            const row = ranked.find(x => x.code === code);
            return (
              <path
                key={code}
                fillRule="evenodd"
                strokeLinejoin="round"
                stroke="#fff"
                strokeWidth="1.15"
                d={path}
                fill={shade(row?.cents ?? 0)}
                style={{ cursor: row ? "pointer" : "default" }}
                onMouseEnter={() => setHover(row ? code : "")}
                onClick={() => {
                  if (row) setChoice(code);
                }}
              />
            );
          })}
          {selected && (
            <path
              d={founderRegions.find(item => item.code === selected.code)?.path}
              stroke="#063f50"
              strokeWidth="2.1"
              strokeLinejoin="round"
              fill="none"
              pointerEvents="none"
            />
          )}
        </svg>
        <span className="fi-scale">
          Low{" "}
          {colors.slice(1).map(c => (
            <i key={c} style={{ background: c }} />
          ))}{" "}
          High
        </span>
      </div>
      {selected ? (
        <div className="fi-area">
          <select
            aria-label="Study region by revenue"
            value={selected.code}
            onChange={e => {
              setHover("");
              setChoice(e.target.value);
            }}
          >
            {ranked.map(row => (
              <option key={row.code} value={row.code}>
                {names.get(row.code)}
              </option>
            ))}
          </select>
          <button
            type="button"
            aria-label={"View courses for " + names.get(selected.code)}
            onClick={() => openReport(selected.code)}
          >
            <span>
              <strong>{cash(selected.cents, currency)}</strong>{" "}
              <small>
                {selected.orders} {selected.orders === 1 ? "order" : "orders"}
              </small>
            </span>
            <ChevronRight size={15} />
          </button>
        </div>
      ) : (
        <p className="fi-muted">
          Orders need a recorded study region to appear here.
        </p>
      )}
    </section>
  );
}

function Channels({
  data,
  currency,
  openReport,
}: Pick<Props, "data" | "currency" | "openReport">) {
  const rows = data.sales.filter(r => r.currency === currency);
  const unknown = rows.find(r => r.channel === "unknown")?.orders ?? 0;
  const total = rows.reduce((n, r) => r.orders + n, 0);
  return (
    <section className="fi-card fi-ads">
      <div className="fi-row">
        <h2>Ad performance</h2>
        <button type="button" className="fi-link" onClick={() => openReport()}>
          Details <ArrowUpRight size={14} />
        </button>
      </div>
      <p className="fi-muted">
        {total
          ? number(total - unknown) +
            " of " +
            number(total) +
            " orders linked to paid ads"
          : "No paid orders in " + currency.toUpperCase()}
      </p>
      <table>
        <thead>
          <tr>
            <th>Channel</th>
            <th>Spend</th>
            <th>Sales</th>
            <th>
              <abbr title="Return on ad spend">ROAS</abbr>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows
            .filter(r => r.channel !== "unknown")
            .map(r => {
              const network = r.channel === "google" ? "Google" : "Meta";
              const { roas } = acquisitionCosts(r, data.days.length, unknown);
              return (
                <tr key={network}>
                  <th scope="row">
                    <i className={r.channel} />
                    {network}
                  </th>
                  <td>
                    {r.daysEntered ? cash(r.spend, currency).slice(2) : "—"}
                    {r.daysEntered !== data.days.length && (
                      <small>
                        {r.daysEntered}/{data.days.length} days
                      </small>
                    )}
                  </td>
                  <td>{cash(r.sales, currency).slice(2)}</td>
                  <td>
                    <b>{roas}</b>
                  </td>
                </tr>
              );
            })}
        </tbody>
      </table>
      <footer>
        {currency.toUpperCase()} · Gross return before costs.{" "}
        <button type="button" className="fi-link" onClick={() => openReport()}>
          Edit spend
        </button>
      </footer>
    </section>
  );
}

function Funnel({ kpis }: { kpis?: Kpis }) {
  if (!kpis?.funnel)
    return (
      <section className="fi-card">
        <h2>Checkout funnel</h2>
        <p className="fi-muted">Funnel measurements unavailable.</p>
      </section>
    );
  const f = kpis.funnel;
  const events = [
    ["Page views", f.marketingPageViews],
    ["Buy clicks", f.productSelections],
    ["Checkouts", f.checkoutStarts],
    ["Payments", f.checkoutCompletions],
  ] as const;
  const maximum = Math.max(1, ...events.map(item => item[1]));
  return (
    <section className="fi-card fi-funnel">
      <h2>Checkout funnel</h2>
      <p className="fi-muted">
        Both storefronts · Rolling {kpis.periodDays} days
      </p>
      <ol>
        {events.map(([label, count]) => (
          <li key={label}>
            <span>{label}</span>
            <div>
              <i style={{ width: (100 * count) / maximum + "%" }} />
            </div>
            <strong>{number(count)}</strong>
          </li>
        ))}
      </ol>
      <footer>
        <b>{pct(f.checkoutCompletions, f.checkoutStarts)}</b> payment to
        checkout ratio. Counts are events and can include repeat visits.
      </footer>
    </section>
  );
}

function Outcomes({
  data,
  kpis,
  navigate,
}: Pick<Props, "data" | "kpis" | "navigate">) {
  const { passed, failed } = data.outcomes.verified,
    total = passed + failed;
  const rate = total ? passed / total : 0;
  const readiness = kpis?.outcomes?.averageReadinessPassed;
  return (
    <section className="fi-card fi-outcomes">
      <div className="fi-row">
        <h2>Exam results</h2>
        <button
          type="button"
          className="fi-link"
          onClick={() => navigate("examResults")}
        >
          Review <ArrowUpRight size={14} />
        </button>
      </div>
      <p className="fi-muted">Verified reports · Both storefronts</p>
      <div className="fi-result">
        <div
          className="fi-donut"
          style={{
            background: total
              ? "conic-gradient(#00877e " + rate * 360 + "deg, #d9e5fb 0)"
              : "#e3eaf1",
          }}
        >
          <span>
            <strong>{pct(passed, total)}</strong>
            <small>Passed</small>
          </span>
        </div>
        <div>
          <p>
            <i />
            {passed} passed
          </p>
          <p>
            <i />
            {failed} failed
          </p>
          <small>
            {total ? number(total) + " verified" : "No verified results"}
          </small>
        </div>
      </div>
      <footer>
        {readiness != null
          ? "Average study estimate for reported passes, including unverified results, was " +
            readiness +
            "%."
          : "Voluntary reports cover only a subset of learners."}
      </footer>
    </section>
  );
}

export function FounderOverview({
  data,
  currency,
  kpis,
  openReport,
  navigate,
  unpaid,
}: Props) {
  const series = data.trend[currency],
    period = data.days.length;
  const orders = series.points.reduce((n, p) => n + p.orders, 0);
  const current = data.trend.asOf;
  const rising = series.regions
    .filter(r => names.has(r.region) && r.orders > r.previousOrders)
    .sort(
      (a, b) => b.orders - b.previousOrders - (a.orders - a.previousOrders)
    )[0];
  const checkouts = data.checkout;
  return (
    <div className="fi-overview">
      <div className="fi-scope">
        <b>Individual course sales</b>
        <span>
          Gross payments including tax · {currency.toUpperCase()} · UTC
        </span>
      </div>
      <section className="fi-kpis" aria-label="Individual sales summary">
        <Metric
          icon={CircleDollarSign}
          label="Today"
          value={cash(series.today, currency)}
          caption={
            dayLabel(current) + " · through " + current.slice(11, 16) + " UTC"
          }
        />
        <Metric
          icon={CalendarDays}
          label="Month to date"
          value={cash(series.month, currency)}
          caption={new Date(current).toLocaleString("en-CA", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          })}
        />
        <Metric
          icon={CalendarRange}
          label="Year to date"
          value={cash(series.year, currency)}
          caption={"Since Jan 1, " + dateYear(current)}
        />
        <Metric
          icon={ShoppingBag}
          label="Paid orders"
          value={number(orders)}
          caption={
            period +
            " complete days · " +
            dayLabel(data.days[0]) +
            " – " +
            dayLabel(data.days.at(-1)!)
          }
        />
      </section>
      <div className="fi-primary">
        <FounderTrend points={series.points} currency={currency} />
        <Geography
          data={data}
          currency={currency}
          openReport={openReport}
          key={currency + data.days[0]}
        />
      </div>
      <div className="fi-secondary">
        <Funnel kpis={kpis} />
        <Channels data={data} currency={currency} openReport={openReport} />
        <Outcomes data={data} kpis={kpis} navigate={navigate} />
      </div>
      <section className="fi-card fi-watch">
        <div className="fi-row">
          <h2>Opportunities</h2>
          <span className="fi-muted">Both storefronts unless specified</span>
        </div>
        <div>
          <button type="button" onClick={() => openReport()}>
            <ShoppingCart />
            <span>
              <b>{number(checkouts.unmatched)} unmatched checkouts</b>
              <small>
                Of {number(checkouts.matured)} starts at least 24 hours old
              </small>
            </span>
            <ChevronRight />
          </button>
          <button type="button" onClick={() => navigate("orgs")}>
            <Building2 />
            <span>
              <b>
                {unpaid === undefined
                  ? "Review team demand"
                  : number(unpaid) + " unpaid team orders"}
              </b>
              <small>All time · Explore employer interest</small>
            </span>
            <ChevronRight />
          </button>
          <button type="button" onClick={() => navigate("learners")}>
            <GraduationCap />
            <span>
              <b>
                {kpis?.engagement
                  ? number(kpis.engagement.weeklyActiveLearners) +
                    " weekly learners"
                  : "Review learner activity"}
              </b>
              <small>
                {kpis?.commercial
                  ? formatAdminPercent(kpis.commercial.learningActivationRate) +
                    " paid course starts · observed"
                  : "View paid course starts"}
              </small>
            </span>
            <ChevronRight />
          </button>
          <button
            type="button"
            onClick={() => openReport(rising?.region ?? "")}
          >
            <TrendingUp />
            <span>
              <b>
                {rising
                  ? names.get(rising.region) +
                    " · +" +
                    (rising.orders - rising.previousOrders) +
                    " orders"
                  : "Explore regions"}
              </b>
              <small>
                {currency.toUpperCase()} ·{" "}
                {rising
                  ? "Largest increase over prior period"
                  : "No regional increase recorded"}
              </small>
            </span>
            <ChevronRight />
          </button>
        </div>
      </section>
    </div>
  );
}

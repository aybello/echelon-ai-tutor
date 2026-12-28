import { useId, useState } from "react";
import type { readFounderReport } from "../../../../server/founderMetrics";
import "./MetaCampaignReport.css";

type Report = Awaited<ReturnType<typeof readFounderReport>>;
type Props = {
  markets: NonNullable<Report["metaMarkets"]>;
  days: Report["days"];
  unmatched: boolean;
  parseSpend: (value: string) => number | null;
  formatGross: (cents: number) => string;
};

const counts = [
  ["visitors", "Visitors"],
  ["practiceStarts", "Practice starts"],
  ["signups", "Preview signups"],
  ["orders", "Orders"],
  ["newCustomers", "New buyers"],
] as const;

export function MetaCampaignReport({ markets, days, unmatched, parseSpend, formatGross }: Props) {
  const [spend, setSpend] = useState<Record<string, string>>({});
  const heading = useId();
  const help = useId();
  const error = useId();
  const rows = markets.map(market => ({ ...market, cents: parseSpend(spend[market.id] ?? "") }));

  return <section className="meta-markets">
    <h2 id={heading}>Meta ads by Canadian market</h2>
    <p>Visitors count distinct browsers arriving from tagged links. Practice starts count distinct browsers
      that submitted an answer. Preview signups count new email addresses saved for a study plan.</p>
    <p>Orders include matched individual CAD purchases. New buyers made their first eligible purchase in this period.
      Tags identify the target market. Earlier visits, missing tags and opt-outs can leave sales unmatched.
      Returns use matched sales only. A dash means the return is unknown.</p>
    <p id={help}>To compare ROAS, enter each market’s total spend for the complete UTC days from {days[0]} through {days.at(-1)}.{" "}
      <strong>These amounts are optional and never saved.</strong></p>
    <div className="founder-scroll" role="region" aria-labelledby={heading} tabIndex={0}>
      <table aria-labelledby={heading}>
        <thead><tr>
          <th scope="col">Market</th>
          {counts.map(([key, label]) => <th key={key} scope="col">{label}</th>)}
          <th scope="col">Gross</th>
          <th scope="col">Spend (CAD)</th>
          <th scope="col">ROAS</th>
        </tr></thead>
        <tbody>{rows.map(row => {
          const invalid = Number.isNaN(row.cents);
          return <tr key={row.id}>
            <th scope="row">{row.name}</th>
            {counts.map(([key, label]) => <td key={key}>
              <span aria-hidden="true">{label}</span>{row[key].toLocaleString("en-CA")}
            </td>)}
            <td><span aria-hidden="true">Gross</span>{formatGross(row.revenueCents)}</td>
            <td>
              <span aria-hidden="true">Spend (CAD)</span>
              <input inputMode="decimal" autoComplete="off" placeholder="Optional"
                aria-label={row.name + " spend in CAD"} aria-invalid={invalid}
                aria-describedby={invalid ? error : help} value={spend[row.id] ?? ""}
                onChange={event => setSpend({ ...spend, [row.id]: event.currentTarget.value })} />
            </td>
            <td><span aria-hidden="true">ROAS</span>
              <output aria-label={row.name + " ROAS"}>
                {row.cents !== null && row.cents > 0 && (row.orders > 0 || (!unmatched && row.visitors > 0))
                  ? (row.revenueCents / row.cents).toFixed(2) + "×" : "—"}
              </output>
            </td>
          </tr>;
        })}</tbody>
      </table>
    </div>
    {rows.some(row => Number.isNaN(row.cents)) && (
      <p id={error} role="alert">Enter an amount from zero to ten million with up to two decimal places. Leave out commas and currency symbols.</p>
    )}
  </section>;
}

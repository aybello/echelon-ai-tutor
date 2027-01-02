import type { TradeId, Trade } from "@shared/trades";
import { ArrowUpRight, Check } from "lucide-react";
import { Link } from "wouter";
import { useT } from "@/lib/siteLanguage";
import { TRADE_ICONS } from "@/lib/tradeIcons";
import "./PricingTrades.css";

export interface PricingTradeChoice {
  trade: Trade;
  href: string;
  /** The pass price, for a trade with one course. */
  price?: string;
  /** Sold from its own course page instead of in this list. */
  opensCourse?: boolean;
}

/**
 * Visitors pick a trade, then see only its passes. With one trade on sale there is nothing to choose,
 * unless an old link opened a trade that is no longer sold. Then the other trade is the way out.
 */
export default function PricingTrades({ choices, current, onChoose }: {
  choices: readonly PricingTradeChoice[]; current: TradeId; onChoose?: (choice: PricingTradeChoice) => void;
}) {
  const t = useT();
  if (choices.every(choice => choice.trade.id === current)) return null;
  return (
    <nav className="pricing-trades" aria-label={t("Choose your trade", "Choisissez votre métier")}>
      <ul>
        {choices.map(choice => {
          const { trade, href, price, opensCourse } = choice;
          const Icon = TRADE_ICONS[trade.id];
          const chosen = trade.id === current;
          const body = <>
            <Icon size={22} aria-hidden="true" />
            <span className="pricing-trades__text">
              <strong>{t(trade.name.en, trade.name.fr)}</strong>
              <span>{trade.id === "water" ? t("Operator exams", "Examens d’opérateur") : t(trade.detail.en, trade.detail.fr)}{price && ` · ${price}`}</span>
            </span>
            {chosen ? <Check size={18} aria-hidden="true" /> : opensCourse ? <ArrowUpRight size={18} aria-hidden="true" /> : null}
          </>;
          return <li key={trade.id}>
            {/* A course page is opened in full, so it can scroll to its own pass. */}
            {opensCourse
              ? <a href={href}>{body}</a>
              : <Link href={href} aria-current={chosen ? "true" : undefined} onClick={() => onChoose?.(choice)}>{body}</Link>}
          </li>;
        })}
      </ul>
    </nav>
  );
}

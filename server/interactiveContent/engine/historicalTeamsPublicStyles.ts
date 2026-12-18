// The exact two public sections from 2f831a1c7 replaced by the Teams plan
// redesign. Keep these test fixtures independent of Git and the runtime build.
// The whole reconstructed stylesheet is checked before projecting the desk.
export const publicPlans = String.raw`.teams-redesign :is(button, a, summary) {
  transition: transform 150ms ease-out, opacity 150ms ease-out, background-color 150ms ease-out, border-color 150ms ease-out, color 150ms ease-out, box-shadow 150ms ease-out;
}

.teams-redesign button:not(:disabled):active,
.teams-redesign a:active {
  transform: translateY(1px);
}

.teams-redesign .rounded-2xl { border-radius: 8px; }
.teams-redesign .rounded-xl { border-radius: 8px; }
.teams-redesign .rounded-lg { border-radius: 6px; }

/* Public Teams acquisition */
.teams-redesign--public { background: #fff; }
.teams-redesign--public > .teams-redesign__hero {
  background: #edf6fd;
  border-bottom: 1px solid #dcebf6;
  padding-block: 48px 38px;
}
.teams-hero-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 13px;
  border: 1px solid #c8def4;
  border-radius: 6px;
  background: #e5f1fc;
  color: #10458f;
  font-family: "IBM Plex Mono", monospace;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
.teams-redesign__hero h1 {
  max-width: 900px;
  margin: 20px auto 0;
  color: #000;
  font-size: clamp(2rem, 4vw, 3.45rem);
  line-height: 1.08;
}
.teams-redesign__hero .teams-hero-intro {
  margin: 14px auto 0;
  color: #202b39;
  font-size: clamp(1.05rem, 1.5vw, 1.3rem);
  line-height: 1.5;
}
.teams-hero-assurance { margin-top: 9px; color: #273444; font-size: 0.875rem; }
.teams-customer-proof {
  max-width: 560px;
  margin: 26px auto 0;
  padding: 15px 20px;
  border: 1px solid #c9dfef;
  border-radius: 8px;
  background: #fff;
  box-shadow: 0 2px 5px rgba(16, 37, 63, 0.025);
}
.teams-redesign__hero p.teams-customer-proof-label { color: #10458f !important; font-size: 0.875rem; }
.teams-customer-proof-names {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px 0;
  margin-top: 10px;
  color: #111827;
  font-size: 0.95rem;
}
.teams-customer-proof-names strong { padding: 0 24px; }
.teams-customer-proof-names strong + strong { border-left: 1px solid #d8e1ea; }
.teams-redesign__content { max-width: 1280px; }
.teams-product-intro { text-align: center; }
.teams-product-intro h2 { font-size: clamp(1.45rem, 2.3vw, 1.85rem); }
.teams-product-intro p { margin-top: 6px; color: #273444; font-size: 0.94rem; }
.teams-plan-card {
  display: flex;
  align-items: flex-start;
  gap: 20px;
  min-width: 0;
  padding: 26px;
  border: 1px solid var(--teams-line);
  border-radius: 10px;
  background: #fff;
  box-shadow: 0 2px 8px rgba(16, 37, 63, 0.035);
}
.teams-plan-card:hover { transform: translateY(-2px); border-color: #7ba8db; box-shadow: 0 8px 24px rgba(23, 87, 184, 0.1); }
.teams-plan-card.teams-plan-card--active { border-color: #1757b8; box-shadow: inset 0 0 0 1px #1757b8, 0 4px 16px rgba(23, 87, 184, 0.08); }
.teams-plan-icon {
  display: grid;
  flex: 0 0 64px;
  width: 64px;
  height: 64px;
  place-items: center;
  border-radius: 50%;
  background: #e7f2fc;
  color: #1757b8;
}
.teams-plan-icon svg { width: 30px; height: 30px; stroke-width: 1.7; }
.teams-plan-copy { display: flex; flex-direction: column; align-items: flex-start; min-width: 0; }
.teams-plan-title { color: #000; font-family: Manrope, Arial, sans-serif; font-size: 1.4rem; font-weight: 750; line-height: 1.2; letter-spacing: -0.025em; }
.teams-plan-description { margin-top: 10px; color: #273444; font-size: 0.95rem; line-height: 1.55; }
.teams-plan-price { margin-top: 12px; color: #10458f; font-size: 0.8rem; font-weight: 700; line-height: 1.4; }
.teams-plan-action {
  display: inline-flex;
  align-items: center;
  gap: 16px;
  margin-top: 16px;
  padding: 10px 18px;
  border-radius: 6px;
  background: #1757b8;
  color: #fff;
  font-size: 0.875rem;
  font-weight: 700;
}
.teams-plan-action svg { width: 16px; height: 16px; }
.teams-plan-card:hover .teams-plan-action { background: #10458f; }

/* Order details remain readable against white and pale-blue surfaces. */
.teams-redesign--public :is(.text-slate-500, .text-slate-600, .text-gray-400, .text-gray-500, .text-gray-600) { color: #273444 !important; }
.teams-redesign--public .teams-config-panel label,
.teams-redesign--public .teams-redesign__flex-order label { color: #17212b; }

.teams-annual-workspace { gap: 28px; }
.teams-redesign--public .teams-annual-workspace > * { min-width: 0; }
.teams-config-panel,
.teams-support-card,
.teams-redesign__flex-order {
  border-color: var(--teams-line) !important;
  border-radius: 8px !important;
  background: var(--teams-surface) !important;
  box-shadow: 0 10px 30px rgba(16, 37, 63, 0.055) !important;
}

.teams-config-panel > h2,
.teams-redesign__flex-order h3 { font-size: 1.3rem; }
.teams-config-panel > p,
.teams-redesign__flex-order p { color: var(--teams-muted) !important; }
.teams-redesign label { color: #354451; font-weight: 650; }

.teams-tier-option {
  min-height: 100px;
  border-color: var(--teams-line) !important;
  border-radius: 6px !important;
  background: #fff !important;
}

.teams-tier-option:hover { border-color: #93b6df !important; }
.teams-tier-option.teams-tier-option--active { border-color: var(--teams-teal) !important; background: var(--teams-soft-teal) !important; box-shadow: inset 3px 0 0 var(--teams-teal); }
.teams-tier-option .text-slate-900 { color: var(--teams-navy) !important; }
.teams-tier-option .text-teal-700 { color: var(--teams-teal-dark) !important; font-family: "IBM Plex Mono", monospace; }

.teams-seat-chip {
  min-width: 40px;
  border-radius: 4px !important;
  border-color: var(--teams-line) !important;
  font-family: "IBM Plex Mono", monospace;
}
.teams-seat-chip.teams-seat-chip--active { border-color: var(--teams-teal) !important; background: var(--teams-teal) !important; color: #fff !important; }

.teams-price-summary {
  border-color: #c7d9ef !important;
  border-radius: 8px !important;
  background: var(--teams-soft-teal) !important;
}
.teams-price-summary .text-teal-700 { color: var(--teams-teal-dark) !important; font-family: "IBM Plex Mono", monospace; }
.teams-price-summary .text-slate-900 { color: var(--teams-navy) !important; }

/* Let annual order details wrap instead of forcing the grid wider than the viewport. */
.teams-redesign--public .teams-config-panel :is(.teams-price-summary > div, .space-y-1 > div) {
  flex-wrap: wrap;
  column-gap: 12px;
  row-gap: 4px;
}
.teams-redesign--public .teams-checkout-button {
  min-width: 0;
  min-height: 48px;
  height: auto;
  padding-block: 12px;
  white-space: normal;
  overflow-wrap: anywhere;
  line-height: 1.35;
  text-align: center;
}
.teams-redesign--public .teams-config-panel .teams-seat-chip {
  min-width: 44px;
  min-height: 44px;
}

`;

export const phonePlans = String.raw`@media (max-width: 680px) {
  .teams-redesign__hero { padding-inline: 18px !important; }
  .teams-redesign__hero h1 { font-size: 2rem; }
  .teams-redesign__content,
  .teams-dashboard-main,
  .teams-training { padding-inline: 16px !important; }
  .teams-redesign--public > .teams-redesign__hero { padding-block: 36px 30px; }
  .teams-customer-proof-names strong { padding-inline: 12px; }
  .teams-plan-card { min-height: 0; gap: 15px; padding: 20px !important; }
  .teams-plan-icon { flex-basis: 52px; width: 52px; height: 52px; }
  .teams-plan-icon svg { width: 25px; height: 25px; }
  .teams-plan-title { font-size: 1.2rem; }
  .teams-config-panel { padding: 20px !important; }
  .teams-redesign--public .teams-config-panel :is(input, [role="combobox"]) { min-height: 44px; }
  .teams-redesign--public .teams-config-panel .flex.flex-wrap.gap-2 > button {
    min-height: 44px;
    max-width: 100%;
    height: auto;
    white-space: normal;
    text-align: center;
  }
`;

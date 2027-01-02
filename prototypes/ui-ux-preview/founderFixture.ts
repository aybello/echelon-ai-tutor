import type { readFounderReport } from "../../server/founderMetrics";
import {
  getProductByKey,
  productUnitAmountCents,
  usPricedProduct,
} from "../../shared/products";

type Report = Awaited<ReturnType<typeof readFounderReport>>;
type Currency = "cad" | "usd";
const dayMs = 86_400_000;
const midnight = Date.UTC(2026, 11, 23);
const date = (age: number) =>
  new Date(midnight - age * dayMs).toISOString().slice(0, 10);
const provinces =
  "ON ON ON ON ON ON ON ON ON ON ON ON AB AB AB AB AB AB BC BC BC BC SK SK MB QC QC NS NB NL PE ? ?";
const states =
  "TX TX TX TX TX TX TX CA CA CA CA CA FL FL FL FL NY NY NY PA PA OH OH MI MI WI IL MN OK WV CO IA UT KY NC LA IN MO ? ?";
const stateCourses: Record<string, string[]> = {
  TX: [
    "tx-water-c",
    "tx-water-b",
    "tx-wastewater-b",
    "tx-wastewater-treatment-c",
  ],
  FL: ["fl-water-treatment-c", "fl-water-distribution-l3"],
  CA: [
    "ca-water-treatment-t1",
    "ca-water-treatment-t2",
    "ca-water-distribution-d2",
  ],
  NY: ["ny-water-treatment", "ny-water-distribution"],
  PA: ["pa-water-treatment", "pa-wastewater-collection-e4"],
  MN: ["mn-water-supply"],
  WI: ["wi-water-treatment"],
  IL: ["il-water-supply"],
  WV: ["wv-water-treatment"],
  KY: ["ky-water-treatment-surface"],
  LA: ["la-water-treatment"],
  "?": ["wpi-class2-water", "wpi-class1-wastewater"],
};

/** Synthetic preview only. One seeded year of orders supplies every window,
 * including partial calendar totals and both complete-day chart periods. */
export function founderFixture(days: 7 | 30 | 90 = 30): Report {
  const dates = Array.from({ length: days }, (_, i) => date(days - i));
  const courses = new Map<string, Report["courses"][number]>();
  const sales: Report["sales"] = [];
  const spend: Report["spend"] = [];
  const referrals = {
    employer: 0,
    colleague: 0,
    eligibleOrders: 0,
    answered: 0,
  };

  function market(currency: Currency): Report["trend"]["cad"] {
    const canada = currency === "cad";
    const country = canada ? "CA" : "US";
    let seed = canada ? 83 : 123;
    const random = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const pick = (choices: string[]) =>
      choices[Math.floor(random() * choices.length)]!;
    const distribution = (canada ? provinces : states).split(" ");
    const bag: string[] = [];
    const regions = new Map<
      string,
      Report["trend"]["cad"]["regions"][number]
    >();
    const channels = (["google", "meta", "unknown"] as const).map(channel => ({
      currency,
      channel,
      orders: 0,
      sales: 0,
      newCustomers: 0,
      observed: 0,
      firstAnswers: 0,
      daysEntered: 0,
      spend: 0,
    }));
    const points = dates.map((day, i) => ({
      day,
      cents: 0,
      orders: 0,
      previousDay: date(days * 2 - i),
      previousCents: 0,
      previousOrders: 0,
    }));
    let year = 0,
      month = 0,
      today = 0;
    for (let age = 0; age < 357; age++) {
      const weekend = [0, 6].includes(
        new Date(midnight - age * dayMs).getUTCDay()
      );
      const demand =
        (canada ? 4.25 : 3.1) * (1 - age * 0.00165) * (weekend ? 0.7 : 1.1);
      const count =
        age === 0
          ? canada
            ? 3
            : 2
          : Math.round(demand * (0.16 + 2.5 * random() ** 2));
      for (let i = 0; i < count; i++) {
        if (!bag.length) bag.push(...distribution);
        const code = bag.splice(Math.floor(random() * bag.length), 1)[0]!;
        const region = code === "?" ? "unknown" : country + "-" + code;
        const key = !canada
          ? pick(
              stateCourses[code] ?? [code.toLowerCase() + "-water-treatment"]
            )
          : code === "QC"
            ? pick(["qc-opa", "qc-ord"])
            : code === "ON"
              ? pick([
                  "oit",
                  "class1-water",
                  "class1-ww",
                  "class2-water",
                  "class2-ww",
                  "class3-water",
                ])
              : pick([
                  "wpi-class1-water",
                  "wpi-class1-wastewater",
                  "wpi-class2-water",
                  "wpi-class2-wastewater",
                ]);
        const base = getProductByKey(key);
        const product = canada ? base : usPricedProduct(base);
        if (!product) throw new Error("Unknown preview course " + key);
        const cents = productUnitAmountCents(product);
        year += cents;
        if (age < 23) month += cents;
        if (!age) today += cents;

        // Draw before filtering, so identical dates agree at every window length.
        const source = random(),
          first = random() < 0.76,
          observed = random() < 0.93;
        const answered = random() < 0.84,
          referral = random();
        if (!age || age > days * 2) continue;
        const previous = age > days;
        const point = points[(previous ? 2 : 1) * days - age]!;
        point[previous ? "previousOrders" : "orders"]++;
        point[previous ? "previousCents" : "cents"] += cents;
        if (region !== "unknown") {
          const row = regions.get(region) ?? {
            region,
            orders: 0,
            previousOrders: 0,
          };
          row[previous ? "previousOrders" : "orders"]++;
          regions.set(region, row);
        }
        if (previous) continue;
        const id = currency + "/" + key + "/" + region;
        const course = courses.get(id) ?? {
          name: product.shortName,
          product: key,
          market: country,
          region,
          currency,
          orders: 0,
          cents: 0,
        };
        course.orders++;
        course.cents += cents;
        courses.set(id, course);
        const row = channels[source < 0.48 ? 0 : source < 0.79 ? 1 : 2]!;
        row.orders++;
        row.sales += cents;
        if (first) row.newCustomers++;
        if (first && observed) row.observed++;
        if (first && observed && answered) row.firstAnswers++;
        referrals.eligibleOrders++;
        if (referral < 0.78) referrals.answered++;
        if (referral < 0.13) referrals.employer++;
        else if (referral < 0.29) referrals.colleague++;
      }
    }
    for (const row of channels) {
      const channel = row.channel;
      if (channel === "unknown") continue;
      for (let age = 1; age <= 90; age++) {
        const cents = Math.round(
          (channel === "google" ? 6600 : 4100) *
            (canada ? 1 : 0.74) *
            (0.55 + 0.6 * random())
        );
        if (age > days || (!canada && channel === "meta" && age <= 3)) continue;
        spend.push({ day: date(age), cents, currency, channel, version: 1 });
        row.daysEntered++;
        row.spend += cents;
      }
    }
    sales.push(...channels);
    return {
      today,
      month,
      year,
      points,
      regions: [...regions.values()].sort(
        (a, b) => b.orders - a.orders || a.region.localeCompare(b.region)
      ),
    };
  }

  const trend = {
    asOf: "2026-12-23T15:30:00.000Z",
    cad: market("cad"),
    usd: market("usd"),
  };
  const scale = (count: number) => Math.round((days * count) / 30);
  const paid = referrals.eligibleOrders;
  return {
    trend,
    days: dates,
    metaMarkets: [],
    usMetaMarkets: [],
    spend,
    sales,
    referrals,
    courses: [...courses.values()].sort(
      (a, b) => b.orders - a.orders || a.name.localeCompare(b.name)
    ),
    subscriptions: { renewals: scale(14), cancellations: scale(3) },
    team: {
      invoices: scale(4),
      cad: scale(4) * 89609,
      usd: 0,
      amountUnavailable: 0,
    },
    teamOrders: { created: scale(7), paid: scale(5) },
    checkout: {
      matured: Math.round(paid * 1.29),
      unmatched: Math.round(paid * 0.33),
      missingHash: scale(5),
    },
    outcomes: {
      verified: { passed: scale(28), failed: scale(4) },
      learner: { passed: scale(42), failed: scale(9) },
      manager: { passed: scale(11), failed: scale(2) },
      noShows: scale(3),
    },
  };
}

import type { WastewaterBank } from "./banks";

type Row = Pick<WastewaterBank["practice"][number], "id" | "key" | "options" | "steps">;

// Some calculations produce a clock time, a range, a comparison or a whole
// number of shifts. A single decimal expression cannot represent their keys.
// Keep the published question bytes and mock quotas intact. Add working only
// to the authorized practice feedback, mock review and tutor inputs.
const working = new Map<string, [answer: string, ...steps: string[]]>([
  ["collection.wetweather.practice.19", [
    "09:40 to 09:50",
    "Expected arrival = 09:10 + 35 minutes = 09:45.",
    "The interval from 09:40 to 09:50 includes 09:45.",
  ]],
  ["collection.inspection.practice.19", [
    "215 to 227 ft",
    "From the downstream structure the endpoints are 48 ft and 48 + 12 = 60 ft.",
    "From the upstream structure they are 275 − 60 = 215 ft and 275 − 48 = 227 ft.",
  ]],
  ["us-ww-hi-collection.local.practice.6", [
    "08:55", "Expected station time = 08:20 + 35 minutes = 08:55.",
  ]],
  ["us-ww-ks-collection.local.practice.3", [
    "One point", "The three years meet the two-year minimum. The point shortfall is 18 − 17 = 1.",
  ]],
  ["us-ww-md-treatment.local.practice.6", [
    "B by 200 lb",
    "Dry solids in A = 20,000 × 0.15 = 3,000 lb.",
    "Dry solids in B = 16,000 × 0.20 = 3,200 lb.",
    "Difference = 3,200 − 3,000 = 200 lb more in B.",
  ]],
  ["us-ww-tn-treatment.local.practice.5", [
    "One third as long",
    "The higher-flow branch carries 75 ÷ 25 = 3 times as much flow.",
    "At equal volumes, the ratio of residence times is 1 ÷ 3.",
  ]],
  ["us-ww-ct-treatment.local.mock.2", [
    "One directly related CEU", "The total meets 90 CEUs. The directly related shortfall is 27 − 26 = 1 CEU.",
  ]],
  ["us-ww-md-treatment.local.mock.4", [
    "It falls by 10,000 lb",
    "At 16% solids, wet mass = 4,800 ÷ 0.16 = 30,000 lb/day.",
    "At 24% solids, wet mass = 4,800 ÷ 0.24 = 20,000 lb/day.",
    "Daily reduction = 30,000 − 20,000 = 10,000 lb/day.",
  ]],
  ["us-ww-nh-treatment.local.mock.3", [
    "It rises 20%",
    "New mass loading relative to the original = 3 × 0.40 = 1.20.",
    "Increase = (1.20 − 1) × 100% = 20%.",
  ]],
  ["us-ww-wy-treatment.local.mock.4", [
    "It decreases by 20%",
    "New energy per thousand gallons relative to the original = 1.20 ÷ 1.50 = 0.80.",
    "Decrease = (1 − 0.80) × 100% = 20%.",
  ]],
  ["us-ww-ar-collection.local.mock.3", [
    "South had twice the rate per mile",
    "North = 8 ÷ 16 = 0.5 stoppages per mile. South = 5 ÷ 5 = 1 per mile.",
    "South's rate divided by North's rate = 1 ÷ 0.5 = 2.",
  ]],
  ["us-ww-de-collection.local.mock.2", [
    "09:30", "Local time = 14:30 UTC − 5 hours = 09:30.",
  ]],
  ["us-ww-ks-collection.local.mock.4", [
    "2 slots",
    "Capacity per shift = 250 × 8 = 2,000 ft.",
    "After one shift, 2,100 − 2,000 = 100 ft remain. Reserve a second whole shift.",
  ]],
  ["us-ww-nj-collection.local.mock.3", [
    "East, at twice West’s rate",
    "East = 40,000 ÷ 100 = 400 gal/acre. West = 60,000 ÷ 300 = 200 gal/acre.",
    "East's rate divided by West's rate = 400 ÷ 200 = 2.",
  ]],
  ["us-ww-va-collection.local.mock.2", [
    "It was unchanged", "Energy per unit volume relative to the original = 1.20 ÷ 1.20 = 1.00.",
  ]],
  ["us-ww-wv-collection.local.mock.4", [
    "An eight-hour on-call gap",
    "Sunday 22:00 to midnight leaves 2 hours. Midnight to Monday 06:00 adds 6 hours.",
    "Total uncovered time = 2 + 6 = 8 hours.",
  ]],
]);

export function withWorkedSteps<T extends Row>(row: T): T {
  // Only technical chapters share a source across state editions.
  const id = row.id.includes(".local.") ? row.id : row.id.replace(/^us-ww-[a-z]{2}-/, "");
  const entry = working.get(id);
  if (!entry || row.steps.length || row.options[row.key] !== entry[0]) return row;
  return { ...row, steps: entry.slice(1) };
}

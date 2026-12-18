// Job Bank, water and waste treatment plant operators, hourly CAD.
// The 2026 release uses NOC 92101 (2024–25). The 2021 release used
// NOC 9243 (2019–20). See docs/career-map-sources.md for extraction rules.
export const wageSource = "https://open.canada.ca/data/en/dataset/adad580f-76b0-4502-bd05-20c125de9116";

export interface WageRange {
  low: number;
  median: number;
  high: number;
}

interface Market extends WageRange {
  earlierMedian: number;
  regions: (WageRange & { name: string; fr: string })[];
}

export const wages: Record<string, Market> = {
  on: {
    low: 30, median: 39.6, high: 53, earlierMedian: 30.25,
    regions: [
      { name: "Ottawa", fr: "Ottawa", low: 26.63, median: 35.54, high: 47.86 },
      { name: "Kingston–Pembroke", fr: "Kingston–Pembroke", low: 26.45, median: 35.52, high: 46.95 },
      { name: "Muskoka–Kawarthas", fr: "Muskoka–Kawarthas", low: 26.63, median: 36.52, high: 46.93 },
      { name: "Toronto", fr: "Toronto", low: 30, median: 37, high: 49.45 },
      { name: "Kitchener–Waterloo–Barrie", fr: "Kitchener–Waterloo–Barrie", low: 28.15, median: 36.57, high: 56.32 },
      { name: "Hamilton–Niagara Peninsula", fr: "Hamilton–Niagara Peninsula", low: 28.01, median: 36.97, high: 46.76 },
      { name: "London", fr: "London", low: 26.84, median: 36.82, high: 48.49 },
      { name: "Windsor–Sarnia", fr: "Windsor–Sarnia", low: 26.6, median: 35.39, high: 47.68 },
      { name: "Stratford–Bruce Peninsula", fr: "Stratford–Bruce Peninsula", low: 27.3, median: 37.06, high: 46.52 },
      { name: "Northeast", fr: "Nord-est", low: 26.65, median: 35.6, high: 45.33 },
      { name: "Northwest", fr: "Nord-ouest", low: 25.79, median: 33.95, high: 45.42 },
    ],
  },
  bc: {
    low: 28.8, median: 36.8, high: 42.5, earlierMedian: 34,
    regions: [
      { name: "Vancouver Island and Coast", fr: "Île de Vancouver et la côte", low: 28.62, median: 38.88, high: 51.17 },
      { name: "Lower Mainland", fr: "Lower Mainland–Sud-ouest", low: 29.3, median: 38.77, high: 48.14 },
      { name: "Thompson–Okanagan", fr: "Thompson–Okanagan", low: 29.53, median: 39.1, high: 48.47 },
      { name: "Kootenay", fr: "Kootenay", low: 27.65, median: 37.66, high: 50.67 },
      { name: "Cariboo", fr: "Cariboo", low: 29.74, median: 38.5, high: 49.02 },
      { name: "North Coast", fr: "Côte-nord", low: 27.19, median: 36.67, high: 48.96 },
      { name: "Northeast", fr: "Nord-est", low: 29.68, median: 41.11, high: 51.77 },
    ],
  },
  ab: {
    low: 29, median: 41, high: 52, earlierMedian: 41.46,
    regions: [
      { name: "Lethbridge–Medicine Hat", fr: "Lethbridge–Medicine Hat", low: 27.87, median: 38.09, high: 51.63 },
      { name: "Camrose–Drumheller", fr: "Camrose–Drumheller", low: 29.06, median: 39.45, high: 52.4 },
      { name: "Calgary", fr: "Calgary", low: 27.72, median: 38.85, high: 53.57 },
      { name: "Banff–Jasper–Rocky Mountain House", fr: "Banff–Jasper–Rocky Mountain House", low: 27.23, median: 37.4, high: 50.32 },
      { name: "Red Deer", fr: "Red Deer", low: 27.24, median: 38.01, high: 52.6 },
      { name: "Edmonton", fr: "Edmonton", low: 28.08, median: 38.94, high: 59.57 },
      { name: "Wood Buffalo–Cold Lake", fr: "Wood Buffalo–Cold Lake", low: 27.75, median: 40.91, high: 66.89 },
    ],
  },
  sk: {
    low: 22.99, median: 31.67, high: 49.72, earlierMedian: 28,
    regions: [
      { name: "Regina–Moose Mountain", fr: "Regina–Moose Mountain", low: 22.6, median: 29.74, high: 44.84 },
      { name: "Swift Current–Moose Jaw", fr: "Swift Current–Moose Jaw", low: 21.11, median: 29.92, high: 44.19 },
      { name: "Saskatoon–Biggar", fr: "Saskatoon–Biggar", low: 22.71, median: 32.04, high: 42.2 },
      { name: "Yorkton–Melville", fr: "Yorkton–Melville", low: 20.85, median: 29.44, high: 42.81 },
      { name: "Prince Albert", fr: "Prince Albert", low: 22.71, median: 30.44, high: 46.46 },
    ],
  },
  mb: {
    low: 23.61, median: 31.55, high: 44.39, earlierMedian: 27,
    regions: [
      { name: "Southwest", fr: "Sud-ouest", low: 23.82, median: 33.08, high: 42.71 },
    ],
  },
  nat: {
    low: 26.5, median: 38.25, high: 52, earlierMedian: 30,
    regions: [],
  },
};

// Pay bands in one Ontario Clean Water Agency posting, JR665-1. Its
// combined Level 3/4 band is intentionally shared by both classes.
export const ocwaSource = "https://ocwa.wd10.myworkdayjobs.com/en-US/External/job/OCWA---Petrolia-WT/W---WW-Operator_JR665-1";
type Band = [low: number, high: number];
export const ocwaRates: Record<string, Band> = {
  oit: [24.88, 26.41],
  class1: [27.92, 31.06],
  class2: [29.49, 32.83],
  class3: [30.67, 38.04],
  class4: [30.67, 38.04],
};

interface Posting {
  employer: string;
  role: string;
  rates: [number] | Band;
  url: string;
}

export const postings: Record<string, Posting[]> = {
  on: [
    { employer: "Ontario Clean Water Agency", role: "Petrolia Cluster · OIT · Dec 2026", rates: ocwaRates.oit, url: ocwaSource },
    { employer: "Ontario Clean Water Agency", role: "Petrolia Cluster · Level 1 · Dec 2026", rates: ocwaRates.class1, url: ocwaSource },
    { employer: "Ontario Clean Water Agency", role: "Petrolia Cluster · Level 2 · Dec 2026", rates: ocwaRates.class2, url: ocwaSource },
    { employer: "Ontario Clean Water Agency", role: "Petrolia Cluster · Level 3 or 4 · Dec 2026", rates: ocwaRates.class3, url: ocwaSource },
  ],
  bc: [
    {
      employer: "Regional District of East Kootenay",
      role: "Windermere · Operator 1–4, combined range · Dec 2026",
      rates: [36.66, 52.02],
      url: "https://www.awwoa.ca/public/download/files/369914",
    },
    {
      employer: "Capital Regional District",
      role: "Pender Island · Utility Operator 4, Level II treatment required · Nov 2026",
      rates: [48.89],
      url: "https://www.awwoa.ca/public/download/files/368076",
    },
  ],
  ab: [
    {
      employer: "City of Fort Saskatchewan",
      role: "Utility Operator I · Distribution and collection · Dec 2026",
      rates: [31.46, 34.57],
      url: "https://www.awwoa.ca/public/download/files/369381",
    },
    {
      employer: "Gleniffer Lake Resort",
      role: "Water/Wastewater Operator Level 2 · Reviewed Dec 2026",
      rates: [32, 34],
      url: "https://www.awwoa.ca/public/download/files/369934",
    },
  ],
  sk: [
    {
      employer: "SaskWater",
      role: "La Ronge · Technologist 2, Regional Systems · Dec 2026",
      rates: [31.85, 39.83],
      url: "https://saskocb.ca/wp-content/uploads/SW-19-2026-Technologist-2-Regional-Systems-La-Ronge-old-district-SWC-Website-Posting-2.pdf",
    },
    {
      employer: "Town of Maple Creek",
      role: "Public Works Operator V / Utilities II · Class 2 in all four streams · Apr 2026",
      rates: [30.07],
      url: "https://saskocb.ca/wp-content/uploads/Maple-Creek-PW-Op-V-Utilities.pdf",
    },
  ],
  mb: [
    {
      employer: "Rural Municipality of Macdonald",
      role: "Sanford · Water Facility Operator · Starting rate · Nov 2026",
      rates: [30.67],
      url: "https://cdn.mcjobboard.net/10990/jobs/242221/attachments/2026_-_Operator_Posting.pdf",
    },
  ],
};

// Distinct IDs with unexpired credentials on Dec 18, 2026, deduplicated
// within each group. One operator may have credentials in several groups.
export const registrySource = "https://owwco.ca/operator-listing-report/";
const holders: Record<string, Record<string, number>> = {
  all: { total: 10644, oit: 5095, class1: 3087, class2: 2874, class3: 1550, class4: 1246 },
  water: { total: 8324, oit: 3739, class1: 1847, class2: 1937, class3: 1017, class4: 713 },
  wastewater: { total: 8655, oit: 4398, class1: 2035, class2: 1717, class3: 775, class4: 660 },
};

export function ontarioHolders(track: string, level: string) {
  return level === "wqa" ? 576 : holders[track]?.[level];
}

export function annualPay(rate: number) {
  return Math.round(rate * 40 * 52);
}

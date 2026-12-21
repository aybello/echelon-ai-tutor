import { US_STATE_NAMES } from "./usStateNames";

export const employerProvinces = [
  ["AB", "Alberta", "Alberta"],
  ["BC", "British Columbia", "Colombie-Britannique"],
  ["MB", "Manitoba", "Manitoba"],
  ["NB", "New Brunswick", "Nouveau-Brunswick"],
  ["NL", "Newfoundland and Labrador", "Terre-Neuve-et-Labrador"],
  ["NT", "Northwest Territories", "Territoires du Nord-Ouest"],
  ["NS", "Nova Scotia", "Nouvelle-Écosse"],
  ["NU", "Nunavut", "Nunavut"],
  ["ON", "Ontario", "Ontario"],
  ["PE", "Prince Edward Island", "Île-du-Prince-Édouard"],
  ["QC", "Quebec", "Québec"],
  ["SK", "Saskatchewan", "Saskatchewan"],
  ["YT", "Yukon", "Yukon"],
] as const;

export const employerRegions = new Set([
  ...employerProvinces.map(([code]) => "CA-" + code),
  ...US_STATE_NAMES.map(({ code }) => "US-" + code),
]);

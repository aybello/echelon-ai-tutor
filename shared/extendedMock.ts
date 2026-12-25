// These routes have a 100-scored outline which permits up to ten extra
// items. The longer form is an explicit pacing choice, never a forecast.
// See docs/us-launch/us-format-review-2026-12.json and WPI-NY-ALIGNMENT.md for the sources.
export const extendedStates = ["AL", "AK", "CT", "GA", "MA", "MT", "OR", "SC", "TN", "VA", "WA", "WY"] as const;
export type ExtendedState = typeof extendedStates[number];
const waterI = ["us-class1-water", "us-class1-water-dist"];
const grades = (track: string, ...levels: number[]) => levels.map(level => `wpi-class${level}-${track}`);
const treatment = grades("wastewater", 1, 2, 3); // IV already has 110
const collection = grades("water-coll", 1, 2, 3, 4);
const water = [waterI[0], ...grades("water", 2, 3, 4)];
const drinking = [...water, waterI[1], ...grades("water-dist", 2, 3, 4)];
const courses: Record<ExtendedState, readonly string[]> = {
  AL: [collection[0], treatment[0], ...waterI, water[1]],
  AK: [...collection, ...treatment, ...drinking],
  CT: drinking, // Distribution I is the Small Water System Operator track.
  GA: [treatment[0], treatment[2], collection[0], ...waterI, water[2], water[3]],
  MA: waterI,
  MT: [treatment[1], ...waterI, ...grades("water", 2, 3), ...grades("water-dist", 2, 3)],
  OR: waterI,
  SC: [...collection, treatment[0], ...waterI],
  TN: [collection[1], ...waterI],
  VA: [...treatment, ...water],
  WA: drinking,
  WY: waterI,
};

export function extendedStateFor(courseKey: string, state?: string) {
  return extendedStates.find(code => state === code && courses[code].includes(courseKey));
}

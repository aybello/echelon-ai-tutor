import { getStateByCode, US_STREAMS, usCatalogueCourses, usCourseChoiceLabel, type USStreamKey } from "@shared/usExamRouting";
import { wastewaterEdition, wastewaterProductKey } from "@shared/wastewaterPaths";
import { US_TEAM_LIBRARY } from "@shared/usTeamLibrary";
import type { TeamStreamTier } from "@shared/teamPricing";

export const teamTierForStream = {
  "water-treatment": "stream-water",
  "water-distribution": "stream-water-dist",
  "wastewater-treatment": "stream-wastewater",
  "wastewater-collection": "stream-wastewater-coll",
} as const satisfies Record<USStreamKey, TeamStreamTier>;

// A local curriculum can share a single product with several states. Keep
// these labels for discovery only. Entitlements always come from the server.
export function teamCoverage(stateCode: string, stream: USStreamKey) {
  const state = getStateByCode(stateCode);
  if (!state) return [];
  const included = US_TEAM_LIBRARY[teamTierForStream[stream]];
  const edition = stream === "wastewater-treatment" ? wastewaterEdition("treatment", state.code)
    : stream === "wastewater-collection" ? wastewaterEdition("collection", state.code) : undefined;
  const options = edition
    ? [{ key: wastewaterProductKey(edition.stream), label: edition.title }]
    : usCatalogueCourses(state, stream).map(course => ({
      key: course.productKey, label: usCourseChoiceLabel(state, course),
    }));
  return options.filter(option => included.includes(option.key));
}

export function teamStateOptions(code: string, tier: string) {
  const options = US_STREAMS.flatMap(({ key }) =>
    tier === "all-access" || tier === teamTierForStream[key] ? teamCoverage(code, key) : []);
  return new Map(options.map(({ key, label }) => [key, label]));
}

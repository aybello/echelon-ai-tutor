import { wastewaterProductKey, wastewaterStreams, wastewaterStudyRoot, type WastewaterStream } from "./courseRegistry";
export { wastewaterPassName, wastewaterProductKey, wastewaterStreamForProduct, wastewaterStreams, type WastewaterStream } from "./courseRegistry";
import { usStateIdentity, type USStateCode } from "./usStateNames";

// Compatible practice additions must not retire paid offers or saved mock slots.
export const wastewaterVersion = "ww-2026-12-v3";
// Per edition. The inventory across all states counts common prompts only once.
export const wastewaterPractice = { technical: 494, local: 6 } as const;
export const wastewaterPracticeCount = wastewaterPractice.technical + wastewaterPractice.local;
export const wastewaterReviewRoot = "/admin/course-review/wastewater";

// A path describes a curriculum, never an entitlement or an official exam
// crosswalk. The existing US commercial registry alone controls checkout.
const states = {
  treatment: ["CT", "HI", "ID", "ME", "MD", "MA", "NH", "NJ", "NY", "SD", "TN", "WA", "WY"],
  collection: ["AR", "CT", "DE", "FL", "HI", "ID", "IN", "KS", "ME", "MD", "MA", "MI", "MT", "NE", "NJ", "NY", "RI", "SD", "VA", "WA", "WV", "WY"],
} as const satisfies Record<string, readonly USStateCode[]>;

export const wastewaterPaths = wastewaterStreams.flatMap(stream =>
  states[stream].map(code => {
    const key = `us-ww-${code.toLowerCase()}-${stream}`;
    const state = usStateIdentity(code)!.name;
    return {
      key, state, code, stream, route: `${wastewaterReviewRoot}/${key}`,
      title: `${state} · Wastewater ${stream === "treatment" ? "Treatment" : "Collection"}`,
    };
  }),
);
export type WastewaterPath = typeof wastewaterPaths[number];

export function wastewaterEdition(stream: WastewaterStream, state?: string | null) {
  return wastewaterPaths.find(path => path.stream === stream && path.code === state?.toUpperCase());
}

export function wastewaterStudyHref(stream: WastewaterStream, state?: string | null) {
  const edition = wastewaterEdition(stream, state);
  return `${wastewaterStudyRoot(stream)}${edition ? "?state=" + edition.code : ""}`;
}

export function wastewaterPassHref(stream: WastewaterStream, state?: string | null) {
  const edition = wastewaterEdition(stream, state);
  const params = new URLSearchParams();
  if (edition) params.set("state", edition.code);
  params.set("stream", "wastewater-" + stream);
  params.set("usProduct", wastewaterProductKey(stream));
  return `/us/courses?${params}#course-prices`;
}

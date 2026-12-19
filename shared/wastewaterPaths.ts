import { usStateIdentity, type USStateCode } from "./usStateNames";

export const wastewaterVersion = "ww-2026-12-v1";
export const wastewaterReviewRoot = "/admin/course-review/wastewater";

// A path describes a curriculum, never an entitlement or an official exam
// crosswalk. The existing US commercial registry alone controls checkout.
const states = {
  treatment: ["CT", "HI", "ID", "ME", "MD", "MA", "NH", "NJ", "NY", "SD", "TN", "WA", "WY"],
  collection: ["AR", "CT", "DE", "FL", "HI", "ID", "IN", "KS", "ME", "MD", "MA", "MI", "MT", "NE", "NJ", "NY", "RI", "SD", "VA", "WA", "WV", "WY"],
} as const satisfies Record<string, readonly USStateCode[]>;

export const wastewaterPaths = (["treatment", "collection"] as const).flatMap(stream =>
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

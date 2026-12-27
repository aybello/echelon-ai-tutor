import { nySelection, type NYSelection } from "./nyGradePractice";
import { wastewaterProductKey } from "./wastewaterPaths";

export function nyStreamPass({ stream }: NYSelection) {
  if (stream === "wastewater-collection") return wastewaterProductKey("collection");
  if (stream === "wastewater-treatment") return wastewaterProductKey("treatment");
  return "ny-" + stream;
}

// A grade is a study filter within the selected stream. It never decides
// entitlement, price or which course gets opened. State pages supply the
// jurisdiction in their slug, while the catalogue supplies it in the query.
export function nyStudyChoice(state: string | undefined, query: URLSearchParams) {
  if (state !== "NY" || query.has("province") || query.has("lesson") || query.has("editionGrade") ||
      ["stream", "grade"].some(k => query.getAll(k).length !== 1) ||
      ["country", "state", "usProduct"].some(k => query.getAll(k).length > 1) ||
      (query.has("country") && query.get("country") !== "US") ||
      (query.has("state") && query.get("state") !== state)) return;
  const selection = nySelection(query.get("stream"), query.get("grade"));
  if (!selection || (query.has("usProduct") && query.get("usProduct") !== nyStreamPass(selection))) return;
  return selection;
}

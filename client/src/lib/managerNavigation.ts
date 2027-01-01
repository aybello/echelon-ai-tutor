export type ManagerView = "operators" | "reports" | "recruitment" | "desk" | "managers";
export type ManagerFilters = {
  stage: "all" | "assigned" | "studying";
  status: "all" | "at_risk" | "not_started" | "exam_ready";
  sort: "readinessScore" | "accuracy" | "totalAttempts" | "lastActive";
  direction: "asc" | "desc";
};

export const defaultManagerFilters: ManagerFilters = {
  stage: "all", status: "all", sort: "readinessScore", direction: "desc",
};

export function managerViewFor(search: string): ManagerView {
  const views = new URLSearchParams(search).getAll("view");
  if (views.length !== 1) return "operators";
  switch (views[0]) {
    case "reports": case "desk": case "managers": return views[0];
    // Existing public links use "hiring".
    case "hiring": case "recruitment": return "recruitment";
    default: return "operators";
  }
}

// Carry only the existing checkout reference, never search terms or member data.
export function managerHref(search: string, view: ManagerView, feedback = false) {
  const current = new URLSearchParams(search);
  const params = new URLSearchParams();
  const session = current.get("session_id");
  if (session && /^cs_[A-Za-z0-9_-]{1,250}$/.test(session)) {
    params.set("session_id", session);
    const flex = current.get("flex_order_id");
    if (flex && /^\d+$/.test(flex)) params.set("flex_order_id", flex);
  }
  if (view !== "operators") params.set("view", view === "recruitment" ? "hiring" : view);
  return "/team" + (params.size ? "?" + params : "") + (view === "desk" && feedback ? "#desk-feedback" : "");
}

// A history entry holds a non-sensitive selection hint only. The organization
// must still be confirmed by the authenticated overview before filters apply.
export function managerFiltersFor(entry: unknown, orgId?: number): ManagerFilters {
  if (!orgId || !entry || typeof entry !== "object") return defaultManagerFilters;
  const value = entry as Record<string, unknown>;
  if (value.orgId !== orgId) return defaultManagerFilters;
  const { stage, status, sort, direction } = value;
  return {
    stage: stage === "assigned" || stage === "studying" ? stage : "all",
    status: status === "not_started" || status === "at_risk" || status === "exam_ready" ? status : "all",
    sort: sort === "accuracy" || sort === "totalAttempts" || sort === "lastActive" ? sort : "readinessScore",
    direction: direction === "asc" ? direction : "desc",
  };
}

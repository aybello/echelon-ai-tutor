/**
 * Active managers belong in the team workspace, not the individual purchase
 * empty state, unless they explicitly choose their separate personal billing.
 * Only preserve a same-application team route from `next`.
 */
export function managerAccountDestination(search: string): string | null {
  const params = new URLSearchParams(search);
  const billing = params.getAll("billing");
  if (billing.length === 1 && billing[0] === "personal" && !params.has("orgId")) {
    return null;
  }
  const requested = params.get("next") ?? "";
  if (requested === "/team#certificates" && params.getAll("next").length === 1) return requested;
  // Keep the exact checkout reference through an existing manager session.
  // The dashboard independently verifies the paid order and signed-in owner.
  if (params.getAll("next").length === 1 && /^\/team\?session_id=cs_[A-Za-z0-9_-]{1,125}$/.test(requested)) {
    return requested;
  }
  if (
    /^\/team(?:\/|$)/.test(requested) &&
    !requested.startsWith("//") &&
    !requested.includes(":")
  ) {
    return requested;
  }
  return "/team";
}

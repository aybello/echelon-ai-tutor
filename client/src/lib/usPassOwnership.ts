import type { UseQueryResult } from "@tanstack/react-query";
import { wastewaterStreamForProduct } from "@shared/courseRegistry";
import { readAccessToken } from "./readAccessToken";

/** For stripe.checkAccess and createCheckoutSession POST bodies only.
 * Read again on checkout so a saved token retired since render isn't reused.
 */
export function usPassCredentials(courseKey?: string) {
  // The two cross-state wastewater passes accept a verified session only.
  if (!courseKey || wastewaterStreamForProduct(courseKey)) return {};
  const accessToken = readAccessToken();
  return accessToken ? { accessToken } : {};
}

type AccessCheck = Pick<UseQueryResult<{
  hasAccess: boolean;
  isOwner?: boolean;
  recoveryOwner?: string;
}>, "data" | "isLoading" | "isFetching" | "isError" | "isFetchedAfterMount" | "isPlaceholderData" | "fetchStatus">;

/** A previous denial can survive a purchase, a sign-in or a paused refetch.
 * Only a settled denial for the mounted course can expose its checkout.
 * This check never grants access to study content.
 */
export function usPassOwnership(check: AccessCheck) {
  if (check.isLoading || check.isFetching || check.fetchStatus === "paused") return "checking";
  if (check.isError || check.isPlaceholderData || check.isFetchedAfterMount === false) return "error";
  if (check.data?.hasAccess === true) return "owned";
  if (check.data?.hasAccess === false && !check.data.isOwner && check.data.recoveryOwner == null) return "available";
  return "error";
}

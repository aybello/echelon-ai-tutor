import { getEntitlementsForIdentity, identityEmail, type VerifiedIdentity } from "../_core/accessService";
import { wastewaterStreamForProduct } from "../../shared/wastewaterPaths";

export async function hasWastewaterPass(identity: VerifiedIdentity, productKey: string) {
  if (!identityEmail(identity) || !wastewaterStreamForProduct(productKey)) return false;
  const grants = await getEntitlementsForIdentity(identity);
  const owned = grants.purchasedProductKeys.includes(productKey) || grants.usTeamProductKeys?.includes(productKey) === true;
  return owned && grants.unlockedExamTypes.includes(productKey);
}

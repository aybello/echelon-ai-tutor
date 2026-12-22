import { eq, inArray, sql } from "drizzle-orm";
import { purchases, purchaseEmailOutbox } from "../drizzle/schema";
import { USD_NATIVE_PURCHASE_KEYS } from "../shared/purchaseCurrency";
import { US_SHARED_WPI_PRICES } from "../shared/products";
import { LEGACY_CAD_TRANSITION_PRICES } from "./stripe/legacyUsdCheckout";

const dualCurrencyKeys = [...Object.keys(LEGACY_CAD_TRANSITION_PRICES), ...Object.keys(US_SHARED_WPI_PRICES)];

/** Shared WPI and transitioned keys have CAD history. Never infer their receipt
 * currency from today's catalogue, payment amount or database insertion date.
 * The receipt is written in the same transaction as every new purchase.
 */
export const purchaseReadCurrency = sql<"cad" | "usd">`CASE
  WHEN ${inArray(purchases.productKey, dualCurrencyKeys)} THEN
    CASE WHEN (SELECT CASE WHEN JSON_VALID(${purchaseEmailOutbox.payload})
      THEN JSON_UNQUOTE(JSON_EXTRACT(${purchaseEmailOutbox.payload}, '$.paymentCurrency'))
      ELSE NULL END FROM ${purchaseEmailOutbox}
      WHERE ${eq(purchaseEmailOutbox.stripeSessionId, purchases.stripeSessionId)} LIMIT 1) = 'usd'
    THEN 'usd' ELSE 'cad' END
  WHEN ${inArray(purchases.productKey, USD_NATIVE_PURCHASE_KEYS)} THEN 'usd'
  ELSE 'cad' END`;

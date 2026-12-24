import Stripe from "stripe";
import { TRPCError } from "@trpc/server";
import { ALL_PRODUCTS } from "./products";
import { normalizeEmail } from "../_core/access";
import { productForPaidSession } from "./individualPricing";
import { LEGACY_CAD_TRANSITION_PRICES, LEGACY_NATIVE_USD_TRANSITION_PRICES, legacyUsdSubtotalForProduct } from "./legacyUsdCheckout";

export type ValidatedOneTimeCheckout = {
  sessionId: string;
  email: string;
  product: (typeof ALL_PRODUCTS)[number];
  productKey: string;
  productName: string;
  currency: "cad" | "usd";
  amountPaidCents: number;
  paymentIntentId: string | null;
  customerName: string | null;
  phone: string | null;
};

export function validateOneTimeCheckout(
  session: Stripe.Checkout.Session,
): ValidatedOneTimeCheckout {
  if (session.mode !== "payment") {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "This is not a one-time purchase checkout.",
    });
  }

  if (session.payment_status !== "paid") {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Payment has not completed.",
    });
  }

  const productKey = session.metadata?.product_key;
  if (!productKey) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Checkout is missing canonical product metadata.",
    });
  }

  const catalogueProduct = ALL_PRODUCTS.find((item) => item.key === productKey);
  const product = catalogueProduct && productForPaidSession(catalogueProduct, session.metadata);
  if (!product) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Checkout contains an unknown product.",
    });
  }

  const currency = session.currency?.toLowerCase();
  if (currency !== "cad" && currency !== "usd") {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Checkout contains an unsupported currency.",
    });
  }

  // Check the versioned offer before applying any historical exceptions.
  const nativeCurrency = product.currency ?? "cad";
  const historicalCadSubtotal = currency === "cad" ? LEGACY_CAD_TRANSITION_PRICES[productKey] : undefined;
  // Sessions created on the current US site must never use historic
  // conversion prices, including the former USD prices of shared WPI passes.
  const currentUSCheckout = session.metadata?.checkout_site === "US";
  if ((session.metadata?.individual_pricing && session.metadata.currency !== currency) ||
      (currentUSCheckout && currency !== nativeCurrency) ||
      (nativeCurrency === "usd" && currency !== "usd" && historicalCadSubtotal == null)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Checkout currency does not match the product.",
    });
  }

  // amount_subtotal is the catalogue amount before promotion codes.
  // amount_total may be lower when a valid Stripe promotion is applied.
  const expectedSubtotal = currency === "cad"
    ? (nativeCurrency === "usd" ? historicalCadSubtotal : product.priceCAD)
    : nativeCurrency === "usd"
      ? product.priceUSD
      : legacyUsdSubtotalForProduct(productKey);
  if (expectedSubtotal == null) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Checkout uses an unsupported historical USD price.",
    });
  }
  const legacyNativeUsdSubtotal = LEGACY_NATIVE_USD_TRANSITION_PRICES[productKey];
  const exactHistoricalNativeUsdSubtotal = currency === "usd" && nativeCurrency === "usd" &&
    legacyNativeUsdSubtotal != null && session.amount_subtotal === legacyNativeUsdSubtotal;
  if (session.amount_subtotal !== expectedSubtotal && !exactHistoricalNativeUsdSubtotal) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Checkout amount does not match the product catalogue.",
    });
  }

  const rawEmail =
    session.customer_details?.email ??
    session.customer_email ??
    session.metadata?.customer_email;
  const email = normalizeEmail(rawEmail) || null;
  if (!email) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Checkout has no customer email." });
  }

  return {
    sessionId: session.id,
    email,
    product,
    productKey,
    productName: session.metadata?.product_name ?? product.name,
    currency,
    amountPaidCents: session.amount_total ?? 0,
    paymentIntentId:
      typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id ?? null,
    customerName:
      session.customer_details?.name ?? session.metadata?.customer_name ?? null,
    phone:
      session.customer_details?.phone ?? session.metadata?.customer_phone ?? null,
  };
}

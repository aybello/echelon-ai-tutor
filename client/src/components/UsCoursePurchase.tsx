import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { formatProductPrice } from "@shared/products";
import { getReleasedUSProduct } from "@shared/usCommercialRelease";

export default function UsCoursePurchase({ courseKey }: { courseKey: string }) {
  const product = getReleasedUSProduct(courseKey);
  const [error, setError] = useState("");
  const availability = trpc.stripe.getCommercialAvailability.useQuery(undefined, {
    enabled: Boolean(product), staleTime: 30_000, retry: 1,
  });
  const checkout = trpc.stripe.createCheckoutSession.useMutation({
    onSuccess: data => {
      if (data.url) window.location.assign(data.url);
      else setError("Checkout could not open. Please try again.");
    },
    onError: () => setError("Checkout could not open. Please try again."),
  });
  if (!product) return null;
  const available = !availability.isLoading && !availability.isError && availability.data?.products.some(item => item.key === courseKey) === true;
  return <div data-us-purchase={courseKey} style={{ marginTop: 18 }}>
    <p style={{ margin: "0 0 10px", color: "#334155" }}><strong>{formatProductPrice(product)}</strong> · One-time payment · 12 months of course access</p>
    <button type="button" className="us-action" disabled={!available || checkout.isPending}
      style={{ maxWidth: "100%", whiteSpace: "normal", opacity: !available || checkout.isPending ? 0.6 : 1, cursor: !available || checkout.isPending ? "wait" : "pointer" }}
      onClick={() => {
        if (!available || checkout.isPending) return;
        setError("");
        checkout.mutate({ productKey: courseKey, utmSource: "us-course-catalogue" });
      }}>
      {checkout.isPending ? "Opening checkout…" : `Buy course pass · ${formatProductPrice(product)}`}
    </button>
    {!available && <p role="status" style={{ fontSize: 13, marginTop: 8 }}>{availability.isLoading ? "Checking course availability…" : "Checkout is temporarily unavailable. Please try again shortly."}</p>}
    {error && <p role="alert" style={{ color: "#B91C1C", fontSize: 14 }}>{error}</p>}
  </div>;
}

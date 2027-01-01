import { type OperatorInventory, inventoryDate } from "@shared/operatorInventory";
import { trpc } from "@/lib/trpc";

export function CoursePracticeCount({ inventory, courseKey }: { inventory: OperatorInventory; courseKey: string }) {
  const count = inventory.countFor(courseKey);
  if (!count) return null;
  return (
    <p>
      <strong>{count.toLocaleString("en-US")} practice questions</strong>
      {!inventory.live && <small> (as of {inventoryDate("en")})</small>}
    </p>
  );
}

/** A trades course is left out of the operator totals, so its live count is read on its own. */
export function TradePracticeCount({ courseKey }: { courseKey: string }) {
  const { data } = trpc.stripe.getCommercialAvailability.useQuery(undefined, { staleTime: 60_000 });
  const count = data?.products.find(product => product.key === courseKey)?.questionCount;
  return count ? <p><strong>{count.toLocaleString("en-CA")} practice questions</strong></p> : null;
}

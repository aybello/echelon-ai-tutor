import { type OperatorInventory, inventoryDate } from "@shared/operatorInventory";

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

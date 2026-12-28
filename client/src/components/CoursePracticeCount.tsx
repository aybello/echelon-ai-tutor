import { isSharedUSCourse } from "@/lib/usPracticeScope";
import { type OperatorInventory, inventoryDate } from "@shared/operatorInventory";

export function CoursePracticeCount({ inventory, courseKey, us = false }: {
  inventory: OperatorInventory;
  courseKey: string;
  us?: boolean;
}) {
  if (us && isSharedUSCourse(courseKey)) return null;
  const count = inventory.countFor(courseKey);
  if (!count) return null;
  return (
    <p>
      <strong>{count.toLocaleString("en-US")} practice questions</strong>
      {!inventory.live && <small> (as of {inventoryDate("en")})</small>}
    </p>
  );
}

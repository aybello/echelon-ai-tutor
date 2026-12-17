import { CLARIFIER_PARTS } from "./clarifierParts";
import { findEquipment } from "./equipmentRegistry";
import type { EquipmentFocus } from "./equipmentStudy";

/** Resolve display text and tutor facts exclusively from the teaching catalogue. */
export function equipmentContext({ slug, partId }: EquipmentFocus) {
  const unit =
    slug === "circular-clarifier"
      ? { shortTitle: "Circular clarifier", parts: CLARIFIER_PARTS }
      : findEquipment(slug);
  const part = unit?.parts.find(component => component.id === partId);
  if (!unit || !part) return;
  return { title: unit.shortTitle, part };
}

import { Redirect } from "wouter";
import { findEquipment } from "@shared/equipmentRegistry";
import EquipmentDetail from "./EquipmentDetail";

/** Looks the unit up here so the equipment library loads with this page, not with every page. */
export default function EquipmentDetailRoute({ params }: { params: { slug: string } }) {
  const unit = findEquipment(params.slug);
  return unit ? <EquipmentDetail key={unit.id} equipment={unit} /> : <Redirect to="/equipment-lab" />;
}

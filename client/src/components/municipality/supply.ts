import { reservoir } from "./supplyTower";
import type { Section } from "../processLab/section";
import { highLift, zones, backflow } from "./supplyStation";
import { mains, transmission, service } from "./supplyStreet";

export function supply(id: string): Section | undefined {
  switch (id) {
    case "highlift":
      return highLift();
    case "transmission":
      return transmission();
    case "zones":
      return zones();
    case "reservoir":
      return reservoir();
    case "mains":
      return mains();
    case "backflow":
      return backflow();
    case "service":
      return service();
  }
}

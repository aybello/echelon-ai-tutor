import type { Section } from "./section";
import { flocculation, rapidMix } from "./drinkingMix";
import { intake, tower } from "./drinkingSupply";
import { filter, contact } from "./drinkingFinish";
import { clarifierSection } from "./wasteClarifier";

export function drinking(id: string): Section | undefined {
  switch (id) {
    case "filters":
      return filter();
    case "contact":
      return contact();
    case "intake":
      return intake();
    case "tower":
      return tower();
    case "rapid":
      return rapidMix();
    case "floc":
      return flocculation();
    case "settling":
      return clarifierSection("settling");
  }
}

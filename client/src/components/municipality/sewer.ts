import type { Section } from "../processLab/section";
import { sources, lateral, gravity, manhole } from "./sewerStreet";
import { lift, force, overflow } from "./sewerWorks";

export function sewer(id: string): Section | undefined {
  switch (id) {
    case "sources":
      return sources();
    case "lateral":
      return lateral();
    case "gravity":
      return gravity();
    case "manhole":
      return manhole();
    case "lift":
      return lift();
    case "force":
      return force();
    case "overflow":
      return overflow();
  }
}

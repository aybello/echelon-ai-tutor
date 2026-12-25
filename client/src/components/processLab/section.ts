import type { Group } from "three";

export interface Section {
  root: Group;
  pins: [number, number, number][];

  tick: (seconds: number, level: number, cut: boolean, fault?: string) => void;
}

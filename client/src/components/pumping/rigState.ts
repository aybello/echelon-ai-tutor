import type { Group } from "three";
import type { Settings } from "@shared/pumpHydraulics";

export type RigState = Pick<
  Settings,
  "mode" | "speed" | "fault" | "staticHead"
> & {
  flow: number;
  head: number;
  suctionLoss: number;
  cavitating: boolean;
};
export type Rig = {
  root: Group;
  pins: [number, number, number][];
  tick: (seconds: number, state: RigState, cut: boolean) => void;
};

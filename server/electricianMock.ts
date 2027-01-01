/** Mock questions kept apart from practice, for whichever electrician course is asking. */
import { ELECTRICIAN_309A } from "../shared/electrician309aBlueprint";
import { TEXAS_ELECTRICIAN } from "../shared/texasElectricianBlueprint";
import { electrician309aMockPool, type Electrician309aMockPool } from "./electrician309aMockPool";
import { texasElectricianMockPool, type TexasElectricianMockPool } from "./texasElectrician";

/** Answer review and the tutor need only this much: does an issued question still match the pool? */
export type ReservedMockPool = Pick<Electrician309aMockPool | TexasElectricianMockPool, "bank">;

/** Undefined when the course has no reserved pool. Null when it has one that cannot be read right now. */
export async function reservedMockPool(courseKey: string): Promise<ReservedMockPool | null | undefined> {
  if (courseKey === ELECTRICIAN_309A.courseKey) return electrician309aMockPool();
  if (courseKey === TEXAS_ELECTRICIAN.courseKey) return texasElectricianMockPool();
  return undefined;
}

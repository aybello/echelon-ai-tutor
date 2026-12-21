import type { SDMockProfile } from "../../shared/sdWastewaterMock";
import { makeRow, type WastewaterBank } from "./banks";
import { sdExtra, sdPond } from "./sdMockItems";

type Row = WastewaterBank["mock"][number];

// Shape the entire reserve before the draw, so the hidden experimental items
// come from the same topics and level as the scored questions. Never include
// local paperwork, practice questions or mechanical-plant items in the pond exam.
export function sdGradePool(bank: WastewaterBank, profile: SDMockProfile): Row[] {
  const { grade, key } = profile;
  const stream = key === "us-ww-sd-treatment" ? "treatment" : key === "us-ww-sd-collection" ? "collection" : null;
  if (!stream || bank.metadata.key !== key || (grade === "SP" && stream !== "treatment"))
    throw new Error("Invalid South Dakota course and grade");
  return profile.topics.flatMap(({ unit, area, count }) => {
    const pond = grade === "SP";
    const group = pond ? sdPond : sdExtra[stream];
    const core = pond ? [] : bank.mock.filter(row => row.id.split(".")[1] === unit)
      .map(row => ({ ...row, area }));
    if ((!pond && core.length !== 10) || !group[unit]?.length)
      throw new Error("Missing South Dakota chapter " + unit);
    const prefix = "sd." + (pond ? "pond" : stream) + "." + unit + ".mock.";
    const topic = pond ? "Stabilization Pond" : core[0]!.topic;
    const extra = group[unit].map((item, i) => makeRow(item, area, topic, "mock", prefix + (i + 1)));
    const candidates = [...core, ...extra];
    // A different mix of foundational and advanced decisions for each grade.
    // Keep at least one alternate per chapter for rotation and the hidden draw.
    const exclude = grade === "I" || grade === "II" ? "h" : "e";
    let skip = grade === "I" || grade === "IV" ? 2 : grade === "II" || grade === "III" ? 1 : 0;
    const selected = candidates.filter(row => {
      if (!skip || row.difficulty !== exclude) return true;
      skip--;
      return false;
    });
    if (selected.length <= count) throw new Error("Insufficient South Dakota reserve for " + unit);
    return selected;
  });
}

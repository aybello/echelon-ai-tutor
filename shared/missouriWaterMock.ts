// Missouri DNR's January 2027 crosswalk links the 2025 WPI outlines.
// Page 4 counts are for the 100 scored items. The US Class I course and
// shared Classes II–IV use different module names for the same five areas.
// See docs/us-launch/MISSOURI-MOCKS.md for the sources and crosswalk.
function treatment(process: number, lab: number, equipment: number, source: number, safety: number) {
  return {
    "Treatment Process": process,
    "Laboratory Analysis": lab,
    "Equipment O&M": equipment,
    "Source Water": source,
    "Safety & Admin": safety,
  };
}

function distribution(components: number, equipment: number, quality: number, safety: number) {
  return {
    "Distribution System Components": components,
    "Equipment Installation, O&M & Repair": equipment,
    "Water Quality Monitoring & Lab": quality,
    "Security, Safety, Admin & Public Interactions": safety,
  };
}

/** Called only for an active Missouri form. The dated catalogue owns eligibility. */
export function missouriWaterTargets(courseKey: string): Record<string, number> | undefined {
  return wpiWaterTargets(courseKey);
}

// The same standardized outlines serve other verified state/grade pairs.
// Georgia's Board points to the ABC Class III and IV reprints, page 3.
export function wpiWaterTargets(courseKey: string, historicalGeorgia = false): Record<string, number> | undefined {
  if (historicalGeorgia) {
    if (courseKey === "wpi-class3-water") return treatment(30, 13, 23, 10, 24);
    if (courseKey === "wpi-class4-water") return treatment(33, 13, 21, 9, 24);
    return;
  }
  switch (courseKey) {
    case "us-class1-water":
      return { "Treatment processes": 31, Laboratory: 16, Equipment: 26, "Source water": 15, "Safety/security/administration": 12 };
    case "wpi-class2-water": return treatment(32, 16, 24, 15, 13);
    case "wpi-class3-water": return treatment(33, 16, 23, 15, 13);
    case "wpi-class4-water": return treatment(35, 17, 20, 14, 14);
    case "wpi-class2-water-dist": return distribution(32, 28, 20, 20);
    case "wpi-class3-water-dist": return distribution(23, 25, 25, 27);
    case "wpi-class4-water-dist": return distribution(23, 21, 30, 26);
  }
}

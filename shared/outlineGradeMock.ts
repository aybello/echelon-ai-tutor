import { usWastewaterOutline } from "./usWastewaterOutline";
import { historicalWastewaterOutline } from "./usWastewaterRegionalOutline";

// Independent stream passes only. Keep these receipts distinct from both
// general mocks and other states that share the technical question reserve.
export const outlineMockVersion = "ww-outlines-2026-12-v1";
export type OutlineGradeProfile = {
  key: string;
  grade: string;
  label: string;
  questions: 100 | 110;
  unscored: 0 | 10;
  passPercent: 70;
  durationMinutes: 180;
  outlineUrl: string;
  math?: number;
  additionalPractice?: 1;
  topics: readonly { area: string; count: number; math?: number }[];
};

// Both references permit up to ten trials. Practice uses the maximum,
// a three-hour clock and a raw score. Tennessee scales official results.
const practice = { questions: 110, unscored: 10, passPercent: 70, durationMinutes: 180 } as const;

// TDEC links Grades I–IV to the corresponding 2025 WPI treatment outlines.
// Page 4 counts calculation questions inside each scored domain.
function tennessee(grade: string, level: 1 | 2 | 3 | 4, math: [number, number, number, number]): OutlineGradeProfile {
  const outline = usWastewaterOutline("wastewater-treatment", level);
  return {
    ...practice, key: "us-ww-tn-treatment", grade, label: "Grade " + grade, math: outline.calculations,
    outlineUrl: `https://www.tn.gov/content/dam/tn/environment/water/ftc/references/ntk/tdec_ftc_wpi-ntk-ww${level}.pdf`,
    topics: outline.topics.map(({ name, count }, i) => ({ area: name, count, math: math[i] })),
  };
}

// Wyoming DEQ links to the April 2023 ABC reprints. Page 3 gives only
// a total for calculations. Leave the within-domain split open.
function wyoming(stream: "treatment" | "collection", level: 1 | 2 | 3 | 4, file: string): OutlineGradeProfile {
  const outline = historicalWastewaterOutline(`wastewater-${stream}`, level);
  return {
    ...practice, key: "us-ww-wy-" + stream, grade: String(level), label: "Level " + level, math: outline.calculations,
    outlineUrl: `https://drive.google.com/file/d/${file}/view`,
    topics: outline.topics.map(({ name, count }) => ({ area: name, count })),
  };
}

// NEWEA's voluntary regional examination, June 2026 brochure §§6.4 and
// 10.3. Grade III totals 99%. Keep that table intact and draw one more
// technical question without attributing a missing weight to the issuer.
export function newea(state: string): OutlineGradeProfile[] {
  const areas = ["Equipment operation and maintenance", "Sewer operation and restoration",
    "Lift stations", "Monitoring and adjustment", "Applied math, safety and administration"];
  const weights = [
    [28, 20, 14, 19, 19],
    [21, 22, 15, 26, 16],
    [23, 18, 15, 23, 20],
    [19, 21, 18, 16, 26],
  ];
  return ["I", "II", "III", "IV"].map((grade, i) => ({
    key: `us-ww-${state}-collection`, grade, label: "Voluntary NEWEA Grade " + grade,
    questions: 100, unscored: 0, passPercent: 70, durationMinutes: 180,
    outlineUrl: "https://www.newea.org/wp-content/uploads/2026/06/CS-BROCHURE-Rev-06_2026-1.pdf",
    ...(grade === "III" ? { additionalPractice: 1 as const } : {}),
    topics: areas.map((area, j) => ({ area, count: weights[i][j] })),
  }));
}

const profiles = [
  tennessee("I", 1, [0, 9, 1, 0]),
  tennessee("II", 2, [2, 6, 3, 1]),
  tennessee("III", 3, [4, 5, 4, 1]),
  tennessee("IV", 4, [7, 4, 0, 5]),
  wyoming("treatment", 1, "1NcKsEnQXQWZOLN2oky1KxOQD570qzSzX"),
  wyoming("treatment", 2, "1SXaXQUeSDQP-R_2cZRGrug6_fSzXyGM2"),
  wyoming("treatment", 3, "1XZRwo3aADwcan2Xip_ge4nzeDrFGIsuy"),
  wyoming("treatment", 4, "1NfaR8DyHop7l-o5KFZZvstcbpHGLuP40"),
  wyoming("collection", 1, "1IIm0UCx5KY3wG8BkbTVGOMIeKG2XKaLp"),
  wyoming("collection", 2, "1_lkqpeKmLr0eN14h2h2UlPFFQc9QNkNz"),
  ...["ct", "ma", "me", "ri"].flatMap(newea),
];

export function outlineMockProfiles(key: string) {
  return profiles.filter(profile => profile.key === key);
}

export function outlineMockProfile(key: string, grade?: string | null) {
  return profiles.find(profile => profile.key === key && profile.grade === grade);
}

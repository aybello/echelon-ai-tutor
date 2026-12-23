import { PROVINCES } from "./careerDataProvinces";

type Study = {
  id: number;
  memberStatus: string;
  totalAttempts: number;
  mockExamsCompleted: number;
  readinessScore: number;
  weakestTopic: string | null;
};
type Risk = { memberId: number; daysUntilExam: number; courseLabel: string };
export function workforceReview<T extends Study>(
  operators: T[],
  risks: Risk[]
) {
  const active = operators.filter(o => o.memberStatus === "assigned");
  const priorities = active
    .map(operator => {
      const upcoming = risks
        .filter(r => r.memberId === operator.id)
        .sort((a, b) => a.daysUntilExam - b.daysUntilExam)[0];
      const priority = upcoming
        ? 0
        : !operator.totalAttempts
          ? 1
          : operator.readinessScore < 60
            ? 2
            : !operator.mockExamsCompleted
              ? 3
              : 4;
      const action = upcoming
        ? `Review ${upcoming.courseLabel} before the exam in ${upcoming.daysUntilExam} days`
        : priority === 1
          ? "Check access and schedule a first practice session"
          : priority === 2
            ? "Arrange coaching" +
              (operator.weakestTopic ? " on " + operator.weakestTopic : "")
            : priority === 3
              ? "Protect time for a first mock"
              : "Review the last mock together";
      return {
        operator,
        priority,
        action,
        days: upcoming?.daysUntilExam ?? Infinity,
      };
    })
    .sort(
      (a, b) =>
        a.priority - b.priority ||
        a.days - b.days ||
        a.operator.readinessScore - b.operator.readinessScore
    );
  return {
    priorities,
    counts: [0, 1, 2, 3, 4].map(
      p => priorities.filter(row => row.priority === p).length
    ),
  };
}

type Credential = {
  id: number;
  operatorName: string;
  operatorMemberId: number | null;
  certificateType: string;
  certificateLabel: string;
  daysUntilExpiry: number;
  rosterReviewStatus: string;
};
export function upgradeReviews(
  records: Credential[],
  memberIds: Set<number>,
  provinceId: string
) {
  const province = PROVINCES.find(p => p.id === provinceId);
  if (!province) return [];
  const seen = new Set<string>();
  return records.flatMap(cert => {
    if (
      cert.daysUntilExpiry < 0 ||
      !cert.operatorMemberId ||
      !memberIds.has(cert.operatorMemberId) ||
      cert.rosterReviewStatus !== "not_needed"
    )
      return [];
    const match =
      /^class-([1-4])-((?:waste)?water)-(treatment|distribution|collection)$/.exec(
        cert.certificateType
      );
    if (!match && cert.certificateType !== "oit") return [];
    return (match ? [match[2]] : ["water", "wastewater"]).flatMap(track => {
      const level = match ? Number(match[1]) : 0;
      const key =
        cert.operatorMemberId + ":" + track + ":" + (match?.[3] ?? "");
      if (
        level >= 4 ||
        seen.has(key) ||
        records.some(
          other =>
            other.operatorMemberId === cert.operatorMemberId &&
            other.daysUntilExpiry >= 0 &&
            Array.from(
              { length: 4 - level },
              (_, i) => "class-" + (level + i + 1) + "-" + track + "-"
            ).some(prefix =>
              match
                ? other.certificateType === prefix + match[3]
                : other.certificateType.startsWith(prefix)
            )
        )
      )
        return [];
      const next = province.levels.find(
        l =>
          l.tracks.includes(track) &&
          [`class${level + 1}`, `level${level + 1}`].includes(l.id)
      );
      const years = next && /^(\d+) years?$/.exec(next.experience[0]);
      if (!next || !years) return [];
      seen.add(key);
      return [
        {
          cert,
          key,
          next,
          track,
          months: Number(years[1]) * 12,
          href: `/career?province=${province.id}&track=${track}&level=${next.id}`,
        },
      ];
    });
  });
}

export function reviewWindow(required: number, experience: string) {
  if (!/^\d{1,3}$/.test(experience)) return "Confirm qualifying months";
  const left = required - Number(experience);
  if (left <= 0) return "Review all remaining requirements now";
  return left <= 6
    ? `Approaching milestone · ${left} mo left`
    : `${left} mo to experience milestone`;
}

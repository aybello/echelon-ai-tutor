import { getCrewChallenge } from "../../shared/crewChallenge";
import type { studyCrews, studyCrewMembers } from "../../drizzle/studyCrewSchema";

export const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const MONDAY = Date.UTC(1970, 0, 5);

export function studyWeek(now: number) {
  const week = Math.floor((now - MONDAY) / WEEK_MS);
  return { week, resetAt: MONDAY + (week + 1) * WEEK_MS };
}

// A challenge started late on Sunday can finish after midnight UTC. Count it
// in the week of submission. This is participation only, never a graded result.
export function validCompletion(questionIds: string[], answers: number[], now: number) {
  if (questionIds.length !== 10 || answers.length !== 10 || new Set(questionIds).size !== 10) return false;
  const matches = (date: number) => {
    const items = getCrewChallenge(new Date(date));
    return items.length === 10 && items.every((item, i) =>
      item.id === questionIds[i] && Number.isInteger(answers[i]) && answers[i] >= 0 && answers[i] < item.options.length
    );
  };
  const start = studyWeek(now).resetAt - WEEK_MS;
  return matches(now) || (now - start < 60 * 60 * 1000 && matches(start - 1));
}

type Crew = typeof studyCrews.$inferSelect;
type Member = typeof studyCrewMembers.$inferSelect;

export function progressFor(crew: Crew, members: Member[], memberKey: string, now: number) {
  const member = members.find(row => row.memberKey === memberKey);
  if (!member) return null;
  const { week, resetAt } = studyWeek(now);
  const earned = crew.lastEarnedWeek === week;
  return {
    crewId: crew.id,
    owner: crew.ownerKey === memberKey,
    members: members.length,
    done: member.completedWeek === week,
    earned,
    // A departure does not undo an already-earned week.
    progress: earned ? 2 : members.filter(row => row.completedWeek === week).length,
    streak: earned || crew.lastEarnedWeek === week - 1 ? crew.streak : 0,
    resetAt,
    inviteExpiresAt: crew.ownerKey === memberKey && crew.inviteExpiresAt && crew.inviteExpiresAt > now
      ? crew.inviteExpiresAt : null,
  };
}

import { bigint, index, int, mysqlTable, uniqueIndex, varchar } from "drizzle-orm/mysql-core";

// One membership per verified learner. No names, answers or raw invitation URLs.
export const studyCrews = mysqlTable("study_crews", {
  id: int("id").autoincrement().primaryKey(),
  ownerKey: varchar("ownerKey", { length: 64 }).notNull(),
  inviteHash: varchar("inviteHash", { length: 64 }),
  inviteExpiresAt: bigint("inviteExpiresAt", { mode: "number" }),
  lastEarnedWeek: int("lastEarnedWeek"),
  streak: int("streak").default(0).notNull(),
}, t => [uniqueIndex("study_crew_invite_idx").on(t.inviteHash)]);

export const studyCrewMembers = mysqlTable("study_crew_members", {
  memberKey: varchar("memberKey", { length: 64 }).primaryKey(),
  crewId: int("crewId").notNull(),
  completedWeek: int("completedWeek"),
  joinedAt: bigint("joinedAt", { mode: "number" }).notNull(),
}, t => [index("study_crew_member_idx").on(t.crewId)]);

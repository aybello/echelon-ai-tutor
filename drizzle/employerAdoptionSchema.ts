import { boolean, index, mysqlEnum, mysqlTable, timestamp, varchar } from "drizzle-orm/mysql-core";

// One replaceable preference per verified account. No contact list or message history.
export const employerPreferences = mysqlTable("employer_preferences", {
  accountKey: varchar("accountKey", { length: 64 }).primaryKey(),
  situation: mysqlEnum("situation", ["employed", "student", "seeking", "independent", "skip"]).notNull(),
  employer: varchar("employer", { length: 120 }),
  region: varchar("region", { length: 5 }),
  employerKey: varchar("employerKey", { length: 64 }),
  teamsInterest: boolean("teamsInterest").notNull().default(false),
  ambassador: boolean("ambassador").notNull().default(false),
  consentedAt: timestamp("consentedAt"),
  updatedAt: timestamp("updatedAt").notNull().defaultNow(),
}, t => [index("employer_preferences_group_idx").on(t.employerKey)]);

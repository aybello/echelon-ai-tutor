import { index, int, mysqlEnum, mysqlTable, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";

// One UTC day per paid channel and sales currency. Missing days are not zero spend.
export const acquisitionSpend = mysqlTable("acquisition_spend", {
  id: int("id").autoincrement().primaryKey(),
  day: varchar("day", { length: 10 }).notNull(),
  channel: mysqlEnum("channel", ["google", "meta"]).notNull(),
  currency: mysqlEnum("currency", ["cad", "usd"]).notNull(),
  cents: int("cents"),
  version: int("version").notNull(),
  editedBy: int("editedBy").notNull(),
  editedAt: timestamp("editedAt").defaultNow().notNull(),
}, t => [uniqueIndex("acquisition_spend_day_unique").on(t.day, t.channel, t.currency)]);

// Append-only admin decisions. Retain no official document, link, exam number or notes.
export const examOutcomeReviews = mysqlTable("exam_outcome_reviews", {
  id: int("id").autoincrement().primaryKey(),
  outcomeId: int("outcomeId").notNull(),
  revision: varchar("revision", { length: 64 }).notNull(),
  decision: mysqlEnum("decision", ["verified", "withdrawn"]).notNull(),
  reviewedBy: int("reviewedBy").notNull(),
  reviewedAt: timestamp("reviewedAt").defaultNow().notNull(),
}, t => [index("outcome_reviews_latest_idx").on(t.outcomeId, t.id)]);

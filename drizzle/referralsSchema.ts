import { index, int, mysqlEnum, mysqlTable, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";

// Links contain no identity information. Never resolve them to a name in public.
export const referralLinks = mysqlTable("referral_links", {
  code: varchar("code", { length: 32 }).primaryKey(),
  purchaseId: int("purchaseId").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, t => [uniqueIndex("referral_link_purchase_uidx").on(t.purchaseId)]);

// One live reservation or terminal claim per canonical mailbox, across all codes.
export const referralClaims = mysqlTable("referral_claims", {
  buyerHash: varchar("buyerHash", { length: 64 }).primaryKey(),
  code: varchar("code", { length: 32 }).notNull(),
  sessionId: varchar("sessionId", { length: 128 }),
  status: mysqlEnum("status", ["pending", "awarded", "reversed", "ineligible"]).default("pending").notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
}, t => [
  uniqueIndex("referral_claim_session_uidx").on(t.sessionId),
  index("referral_claim_code_idx").on(t.code, t.status),
]);

// Checkout verification is independent of login. No saved raw addresses or codes.
export const referralVerifications = mysqlTable("referral_verifications", {
  mailboxHash: varchar("mailboxHash", { length: 64 }).primaryKey(),
  verifier: varchar("verifier", { length: 64 }).notNull(),
  attempts: int("attempts").default(0).notNull(),
  sentAt: timestamp("sentAt").notNull(),
}, () => []);

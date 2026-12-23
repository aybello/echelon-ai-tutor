import {
  bigint,
  index,
  mysqlTable,
  text,
  varchar,
} from "drizzle-orm/mysql-core";

// Short-lived, opaque signed receipt. No email, access token or plaintext answer key.
export const mockHandoffs = mysqlTable(
  "mock_handoffs",
  {
    sessionId: varchar("sessionId", { length: 36 }).primaryKey(),
    scope: varchar("scope", { length: 64 }).notNull(),
    expiresAt: bigint("expiresAt", { mode: "number" }).notNull(),
    savedAt: bigint("savedAt", { mode: "number" }).notNull(),
    receipt: text("receipt").notNull(),
    progress: text("progress").notNull(),
    device: varchar("device", { length: 36 }),
  },
  t => [
    index("mock_handoffs_scope_idx").on(t.scope, t.savedAt),
    index("mock_handoffs_expiry_idx").on(t.expiresAt),
  ]
);

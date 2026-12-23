import { bigint, index, int, mysqlEnum, mysqlTable, varchar } from "drizzle-orm/mysql-core";

export const recruitmentDelivery = mysqlTable("recruitment_invitation_delivery", {
  id: varchar("id", { length: 36 }).primaryKey(),
  orgId: int("orgId").notNull(),
  assessmentId: varchar("assessmentId", { length: 36 }).notNull(),
  assignmentId: varchar("assignmentId", { length: 36 }).notNull(),
  startedAtMs: bigint("startedAtMs", { mode: "number" }).notNull(),
  state: mysqlEnum("state", ["pending", "accepted", "uncertain"]).notNull(),
}, t => [
  index("recruitment_delivery_assessment_idx").on(t.orgId, t.assessmentId, t.assignmentId, t.startedAtMs),
  index("recruitment_delivery_throttle_idx").on(t.orgId, t.startedAtMs),
]);

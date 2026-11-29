import { datetime, index, int, json, mysqlTable, text, uniqueIndex, varchar } from "drizzle-orm/mysql-core";
import type { DeskAccount, DeskBriefSources, DeskPlan, DeskScope, DeskTask } from "../shared/managedDesk";

export const managedDeskAccounts = mysqlTable("managed_desk_accounts", {
  orgId: int("orgId").primaryKey(), serviceOwnerUserId: int("serviceOwnerUserId"), serviceOwnerEmail: varchar("serviceOwnerEmail", { length: 320 }),
  state: varchar("state", { length: 24 }).$type<DeskAccount["state"]>().notNull(), scope: json("scope").$type<DeskScope>(),
  scopeConfirmedAt: datetime("scopeConfirmedAt", { fsp: 3 }), scopeConfirmedByEmail: varchar("scopeConfirmedByEmail", { length: 320 }),
  version: int("version").notNull(), createdAt: datetime("createdAt", { fsp: 3 }).notNull(), updatedAt: datetime("updatedAt", { fsp: 3 }).notNull(),
}, t => [index("managed_desk_accounts_owner_idx").on(t.serviceOwnerUserId)]);
export const managedDeskPlans = mysqlTable("managed_desk_plans", {
  id: varchar("id", { length: 36 }).primaryKey(), orgId: int("orgId").notNull(), memberId: int("memberId").notNull(), courseKey: varchar("courseKey", { length: 64 }).notNull(),
  goal: text("goal").notNull(), plannedWork: text("plannedWork").notNull(), weeklyMinutes: int("weeklyMinutes").notNull(), targetDate: datetime("targetDate", { fsp: 3 }), nextReviewAt: datetime("nextReviewAt", { fsp: 3 }).notNull(),
  status: varchar("status", { length: 24 }).$type<DeskPlan["status"]>().notNull(), notes: text("notes").notNull(), version: int("version").notNull(), createdAt: datetime("createdAt", { fsp: 3 }).notNull(), updatedAt: datetime("updatedAt", { fsp: 3 }).notNull(),
}, t => [index("managed_desk_plans_org_idx").on(t.orgId, t.memberId)]);
export const managedDeskTasks = mysqlTable("managed_desk_tasks", {
  id: varchar("id", { length: 36 }).primaryKey(), orgId: int("orgId").notNull(), title: varchar("title", { length: 500 }).notNull(), ownerEmail: varchar("ownerEmail", { length: 320 }).notNull(), dueAt: datetime("dueAt", { fsp: 3 }).notNull(),
  status: varchar("status", { length: 24 }).$type<DeskTask["status"]>().notNull(), notes: text("notes").notNull(), sourceType: varchar("sourceType", { length: 24 }).$type<DeskTask["sourceType"]>().notNull(), sourceId: varchar("sourceId", { length: 36 }),
  version: int("version").notNull(), createdAt: datetime("createdAt", { fsp: 3 }).notNull(), updatedAt: datetime("updatedAt", { fsp: 3 }).notNull(),
}, t => [index("managed_desk_tasks_org_due_idx").on(t.orgId, t.dueAt)]);
export const managedDeskBriefs = mysqlTable("managed_desk_briefs", {
  id: varchar("id", { length: 36 }).primaryKey(), orgId: int("orgId").notNull(), period: varchar("period", { length: 7 }).notNull(), body: text("body").notNull(), sourceSnapshot: json("sourceSnapshot").$type<DeskBriefSources>().notNull(), generatedAt: datetime("generatedAt", { fsp: 3 }).notNull(),
  status: varchar("status", { length: 24 }).$type<"draft" | "published">().notNull(), version: int("version").notNull(), publishedAt: datetime("publishedAt", { fsp: 3 }), approvedByEmail: varchar("approvedByEmail", { length: 320 }),
  createdAt: datetime("createdAt", { fsp: 3 }).notNull(), updatedAt: datetime("updatedAt", { fsp: 3 }).notNull(),
}, t => [uniqueIndex("managed_desk_briefs_org_period_unique").on(t.orgId, t.period)]);
/** Append-only: service writes insert a full JSON snapshot for every entity revision. */
export const managedDeskRevisions = mysqlTable("managed_desk_revisions", {
  id: varchar("id", { length: 36 }).primaryKey(), orgId: int("orgId").notNull(), entityType: varchar("entityType", { length: 24 }).notNull(), entityId: varchar("entityId", { length: 36 }).notNull(), version: int("version").notNull(),
  actorEmail: varchar("actorEmail", { length: 320 }).notNull(), action: varchar("action", { length: 40 }).notNull(), snapshot: json("snapshot").$type<Record<string, unknown>>().notNull(), createdAt: datetime("createdAt", { fsp: 3 }).notNull(),
}, t => [uniqueIndex("managed_desk_revision_unique").on(t.orgId, t.entityType, t.entityId, t.version)]);
export const managedDeskFeedback = mysqlTable("managed_desk_feedback", {
  id: varchar("id", { length: 36 }).primaryKey(), orgId: int("orgId").notNull(), actorEmail: varchar("actorEmail", { length: 320 }).notNull(), rating: int("rating").notNull(), comment: text("comment").notNull(), createdAt: datetime("createdAt", { fsp: 3 }).notNull(),
}, t => [index("managed_desk_feedback_org_idx").on(t.orgId)]);

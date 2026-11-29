import { createContext, createElement, Fragment, useContext, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import type { z } from "zod";
import type {
  DeskAccount,
  DeskBrief,
  DeskPlan,
  DeskScope,
  DeskTask,
  deskSaveScopeInput,
  deskStateInput,
  deskCreatePlanInput,
  deskUpdatePlanInput,
  deskCreateTaskInput,
  deskUpdateTaskInput,
  deskVersionInput,
} from "@shared/managedDesk";

export type DeskMember = {
  id: number;
  name: string | null;
  email: string;
  courseKeys: string[];
};
export type DeskData = {
  orgId: number;
  actorEmail: string;
  organizationName: string;
  pricing: "free";
  delivery: "in_app_only";
  account: DeskAccount | null;
  members: DeskMember[];
  plans: DeskPlan[];
  tasks: DeskTask[];
  briefs: DeskBrief[];
  certificates: {
    id: number;
    version: number;
    certificateType: string;
    expiresAt: Date;
    followUpStatus: string;
  }[];
  internalHelpPending: boolean;
  feedback?: {
    id: string;
    orgId: number;
    actorEmail: string;
    rating: number;
    comment: string;
    createdAt: Date;
  }[];
};
type Mutation<I, O> = { mutate: (input: I) => Promise<O> };
export type DeskAPI = {
  saveScope: Mutation<z.infer<typeof deskSaveScopeInput>, DeskAccount>;
  setServiceState: Mutation<z.infer<typeof deskStateInput>, DeskAccount>;
  confirmScope?: Mutation<z.infer<typeof deskVersionInput>, DeskAccount>;
  createPlan: Mutation<z.infer<typeof deskCreatePlanInput>, DeskPlan>;
  updatePlan: Mutation<z.infer<typeof deskUpdatePlanInput>, DeskPlan>;
  createTask: Mutation<z.infer<typeof deskCreateTaskInput>, DeskTask>;
  updateTask: Mutation<z.infer<typeof deskUpdateTaskInput>, DeskTask>;
};
export const EMPTY_SCOPE: DeskScope = {
  coveredMemberIds: [],
  coveredCourseKeys: [],
  supervisorName: "",
  escalationContact: "",
  contactCadence: "weekly",
  maxFollowUps: 1,
  workingHours: "",
  responseCommitment: "",
  reportDay: 1,
  exclusions: "",
};
export const dateInput = (value: Date | string | null) => (value ? new Date(value).toISOString().slice(0, 10) : "");
export function inputDate(value: string): Date {
  const date = new Date(`${value}T00:00:00.000Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(date.getTime()) || dateInput(date) !== value) throw new Error("Enter a valid date.");
  return date;
}
export const displayDate = (value: Date | string | null) =>
  value
    ? new Date(value).toLocaleDateString("en-CA", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      })
    : "Not set";
export const statusLabel = (value: string) => (value === "not_assessed" ? "Not yet assessed" : value.replace(/_/g, " ").replace(/^./, c => c.toUpperCase()));
export const eligibleCourses = (members: DeskMember[], ids: number[]) =>
  [...new Set(members.filter(m => ids.includes(m.id)).flatMap(m => m.courseKeys))].sort();
export function toggleMember(scope: DeskScope, id: number, members: DeskMember[]): DeskScope {
  if (!scope.coveredMemberIds.includes(id) && !members.some(m => m.id === id && m.courseKeys.length)) return scope;
  const ids = scope.coveredMemberIds.includes(id) ? scope.coveredMemberIds.filter(v => v !== id) : [...scope.coveredMemberIds, id];
  if (ids.length > 10) return scope;
  const courses = eligibleCourses(members, ids);
  return {
    ...scope,
    coveredMemberIds: ids,
    coveredCourseKeys: scope.coveredCourseKeys.filter(k => courses.includes(k)),
  };
}
export function pageItems<T>(items: T[], page: number, size = 5) {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(Math.max(1, page), pages);
  return {
    items: items.slice((current - 1) * size, current * size),
    current,
    pages,
  };
}
export function patchDesk(data: DeskData, result: DeskAccount | DeskPlan | DeskTask | DeskBrief): DeskData {
  if (result.orgId !== data.orgId) return data;
  if (!("id" in result))
    return {
      ...data,
      account: result,
      internalHelpPending: !result.serviceOwnerUserId,
    };
  const key = "period" in result ? "briefs" : "memberId" in result ? "plans" : "tasks";
  const rows = data[key] as (DeskPlan | DeskTask | DeskBrief)[];
  return {
    ...data,
    [key]: [result, ...rows.filter(row => row.id !== result.id)],
  };
}
export function isDeskAuthorizationDenial(error: unknown): boolean {
  const code = (error as { data?: { code?: string } } | null)?.data?.code;
  return code === "UNAUTHORIZED" || code === "FORBIDDEN";
}
const DeskDeniedContext = createContext<() => void>(() => {});
/** A denial removes the entire private tree (including portal dialogs) before
 * the mutation handler returns. Retry remounts queries and requires fresh reads. */
export function DeskAccessBoundary({ children, fallback }: { children: ReactNode; fallback: (retry: () => void) => ReactNode }) {
  const [denied, setDenied] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const mounted = useRef(true);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const deny = () => { if (mounted.current) flushSync(() => setDenied(true)); };
  const retry = () => {
    setAttempt(value => value + 1);
    setDenied(false);
  };
  return denied ? fallback(retry) : createElement(DeskDeniedContext.Provider, { value: deny }, createElement(Fragment, { key: attempt }, children));
}
export function assertDeskResult(
  result: { orgId: number; version: number; id?: string },
  orgId: number,
  expectedVersion: number,
  id?: string
) {
  if (result.orgId !== orgId || result.version !== expectedVersion + 1 || (id !== undefined && result.id !== id)) {
    throw new Error("The saved response did not match this record. Refresh and retry.");
  }
}
export function deskSnapshotKey(value: unknown): string {
  return JSON.stringify(value, (_key, item) => item && typeof item === "object" && !Array.isArray(item)
    ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b))) : item);
}
export function useDeskAction() {
  const denied = useContext(DeskDeniedContext);
  const alive = useRef(true),
    lock = useRef(false);
  const [pending, setPending] = useState(false),
    [error, setError] = useState("");
  useLayoutEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  async function run<T>(job: () => Promise<T>, done?: (value: T) => void) {
    if (lock.current || !alive.current) return;
    lock.current = true;
    setPending(true);
    setError("");
    try {
      const result = await job();
      if (alive.current) done?.(result);
    } catch (e) {
      if (isDeskAuthorizationDenial(e)) {
        denied();
        return;
      }
      if (alive.current) setError(e instanceof Error ? e.message : "Could not save. Your draft is still here.");
    } finally {
      lock.current = false;
      if (alive.current) setPending(false);
    }
  }
  return { pending, error, run, setError };
}

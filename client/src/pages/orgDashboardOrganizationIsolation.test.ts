import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Actual dashboard/child callbacks, with hook state and mutation capture only.
// The child store follows React's key identity; no server, email, or DB is used.
const harness = vi.hoisted(() => ({
  dashboard: [] as any[], child: [] as any[], active: [] as any[],
  cursor: 0, childKey: undefined as string | null | undefined, mutations: [] as any[],
  deskReady: false,
  primaryOwner: true,
  usFlex: false,
  deliveries: [] as (boolean[] | "error" | "invalid")[],
  holdPreview: false, finishPreview: () => {}, pendingBulk: false, retrying: false,
}));
vi.mock("react", async original => ({
  ...await original<typeof import("react")>(),
  useState: (initial: any) => {
    const store = harness.active;
    const index = harness.cursor++;
    if (!(index in store)) store[index] = typeof initial === "function" ? initial() : initial;
    return [store[index], (value: any) => {
      store[index] = typeof value === "function" ? value(store[index]) : value;
    }];
  },
  useReducer: (reducer: (state: any, action: any) => any, initial: any, init?: (arg: any) => any) => {
    const store = harness.active;
    const index = harness.cursor++;
    if (!(index in store)) store[index] = init ? init(initial) : initial;
    return [store[index], (action: any) => {
      store[index] = reducer(store[index], action);
    }];
  },
  useRef: (initial: any) => {
    const index = harness.cursor++;
    return harness.active[index] ??= { current: initial };
  },
  useEffect: vi.fn(),
  useLayoutEffect: vi.fn(),
  useMemo: (factory: any) => factory(),
}));
vi.mock("wouter", () => ({ Link: "fixture-link", useLocation: () => ["/team", vi.fn()], useSearch: () => "" }));
vi.mock("@/_core/hooks/useLogout", () => ({ useLogout: () => ({ logout: vi.fn(), isPending: false }) }));
vi.mock("@/components/ui/select", () => ({
  Select: "fixture-select", SelectContent: "fixture-select-content", SelectItem: "fixture-select-item",
  SelectTrigger: "fixture-select-trigger", SelectValue: "fixture-select-value",
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock("@/lib/trpc", () => ({ trpc: new Proxy({}, { get: (_target, namespace) => {
  if (namespace === "useUtils") return () => ({});
  return new Proxy({}, { get: (_target, procedure) => ({
    useQuery: (input: any) => {
      const orgId = input?.orgId ?? 7;
      let data: any;
      if (procedure === "listManagedOrganizations") data = [
        { id: 7, name: "Synthetic A", status: "active" }, { id: 8, name: "Synthetic B", status: "active" },
      ];
      if (procedure === "getOrgOverview") data = {
        orgId, orgName: orgId === 8 ? "Synthetic B" : "Synthetic A", province: harness.usFlex ? "united-states" : "ontario",
        managerEmail: `manager-${orgId}@example.test`,
        isPrimaryOwner: harness.primaryOwner,
        tier: harness.usFlex ? "course-pass" : "all-access", billingType: harness.usFlex ? "course-pass" : "stripe", stripeSubscriptionId: "synthetic-subscription",
        status: "active", seatsTotal: 10, seatsAssigned: 1, seatsUsedThisTerm: 1,
        termEnd: new Date("2030-01-01"), termStart: new Date("2026-01-01"),
        activeThisWeek: 0, avgReadiness: 0, onTrackCount: 0,
      };
      if (procedure === "listMembers") data = [{
        id: orgId * 10, email: "shared-operator@echelon.test", name: "Synthetic operator",
        status: "assigned", operatorStatus: "not_started", accuracy: null,
        courseKey: orgId === 8 ? "class1-water" : "class2-water",
      }];
      if (procedure === "listLicences") data = [{
        id: orgId * 10, courseKey: harness.usFlex ? "us-class1-water" : "class1-water", termMonths: harness.usFlex ? 6 : 3,
        status: "unused",
        activationDeadline: new Date("2030-01-01"),
      }];
      if (namespace === "managedDesk" && procedure === "status" && harness.deskReady) data = { orgId, available: true, actorEmail: `manager-${orgId}@example.test` };
      return { data, isFetchedAfterMount: true, isSuccess: namespace !== "managedDesk" || harness.deskReady, isLoading: false, isFetching: false, isError: false, error: null, refetch: vi.fn() };
    },
    useMutation: (options?: any) => {
      const store = harness.active;
      const index = harness.cursor++;
      const mutation = store[index] ??= { data: undefined };
      if (procedure === "bulkInviteLicences" && harness.pendingBulk) {
        return { isPending: true, data: harness.retrying ? { results: [{ invitationSent: false }] } : undefined };
      }
      return {
        data: mutation.data, isError: !!mutation.error, variables: mutation.variables, isPending: !!mutation.pending,
        reset: () => { mutation.data = mutation.variables = undefined; mutation.pending = mutation.error = false; },
        mutate: (input: any) => {
          harness.mutations.push({ namespace, procedure, input });
          if (procedure === "bulkInviteLicences") {
            const outcome = harness.deliveries.shift();
            if (outcome === undefined) throw new Error("Unexpected invitation attempt");
            mutation.variables = input;
            mutation.data = undefined;
            mutation.error = outcome === "error";
            if (outcome === "error") {
              options?.onError?.(new Error("Connection lost"), input);
              return;
            }
            const valid = outcome !== "invalid";
            mutation.data = {
              preview: {
                valid, requested: input.rows.length, inventory: [],
                rows: input.rows.map((row: any) => ({ ...row, valid, error: valid ? null : "No inventory" })),
              },
              results: outcome === "invalid" ? [] : input.rows.map((row: any, i: number) => ({
                ...row, invitationSent: outcome[i], error: outcome[i] ? null : "Email delivery failed.",
              })),
            };
            options?.onSuccess?.(mutation.data, input);
          }
          if (procedure === "previewBulkOnboarding") {
            mutation.variables = input;
            const finish = () => {
              mutation.pending = false;
              mutation.variables = input;
              mutation.data = { valid: true, requested: input.rows.length, rows: [], inventory: [] };
            };
            if (harness.holdPreview) {
              mutation.pending = true;
              harness.finishPreview = finish;
            } else finish();
          }
        },
      };
    },
  }) });
} }) }));

import { OrgDashboard } from "./OrgDashboard";
import { FlexLicencePanel } from "@/components/FlexLicencePanel";
import { ManagedTrainingDesk } from "@/components/ManagedTrainingDesk";
import FeatureAnnouncements from "@/components/FeatureAnnouncements";
import { Dialog } from "@/components/ui/dialog";

function elements(tree: any): any[] {
  if (Array.isArray(tree)) return tree.flatMap(elements);
  if (!React.isValidElement(tree)) return [];
  return [tree, ...elements((tree as any).props.children)];
}
function text(tree: any): string {
  if (Array.isArray(tree)) return tree.map(text).join("");
  if (React.isValidElement(tree)) return text((tree as any).props.children);
  return typeof tree === "string" || typeof tree === "number" ? String(tree) : "";
}
function renderDashboard() {
  harness.active = harness.dashboard;
  harness.cursor = 0;
  return OrgDashboard();
}
function renderFlex(tree: any) {
  const panel = elements(tree).find(element => element.type === FlexLicencePanel);
  expect(panel).toBeTruthy();
  if (panel.key !== harness.childKey) {
    harness.child = [];
    harness.childKey = panel.key;
  }
  harness.active = harness.child;
  harness.cursor = 0;
  return FlexLicencePanel(panel.props);
}
function action(tree: any, label: string) {
  const found = elements(tree).find(element => element.props.onClick && text(element.props.children) === label);
  expect(found, `callback ${label}`).toBeTruthy();
  return found;
}
function dialog(tree: any, title: string) {
  const found = elements(tree).find(element => element.type === Dialog && text(element).includes(title));
  expect(found, `dialog ${title}`).toBeTruthy();
  return found;
}
function changeOrg(tree: any, id: number) {
  elements(tree).find(element => element.type === "fixture-select").props.onValueChange(String(id));
  return renderDashboard();
}
function startA() { return changeOrg(renderDashboard(), 7); }
function input(tree: any, predicate: (props: any) => boolean, value: string) {
  const field = elements(tree).find(element => element.props.onChange && predicate(element.props));
  expect(field).toBeTruthy();
  field.props.onChange({ target: { value } });
}
function openAssignment(tree: any) {
  dialog(tree, "Add Operator").props.onOpenChange(true);
  return renderDashboard();
}
function selectCourse(tree: any) {
  elements(tree).find(element => element.props.id === "assign-course-class1-water").props.onCheckedChange(true);
}
beforeEach(() => {
  harness.dashboard = []; harness.child = []; harness.active = []; harness.cursor = 0;
  harness.childKey = undefined; harness.mutations = []; harness.deskReady = false;
  harness.primaryOwner = true;
  harness.deliveries = [];
  harness.usFlex = harness.holdPreview = false;
  harness.pendingBulk = harness.retrying = false;
  harness.finishPreview = () => {};
  vi.stubGlobal("React", React);
});
afterEach(() => vi.unstubAllGlobals());

describe("organization-local pending forms", () => {
  it("advertises the desk only after its scoped server query succeeds", () => {
    let tree = startA();
    const announcement = () => elements(tree).find(element => element.type === FeatureAnnouncements);
    expect(announcement()?.props).toMatchObject({ available: false, identityKey: "manager-7@example.test", organizationId: 7 });
    harness.deskReady = true;
    tree = renderDashboard();
    expect(announcement()?.props.available).toBe(true);
    announcement()?.props.onTryFeature();
    tree = renderDashboard();
    const first = elements(tree).find(element => element.type === ManagedTrainingDesk);
    expect(first?.props.orgId).toBe(7);
    tree = changeOrg(tree, 8);
    expect(elements(tree).some(element => element.type === ManagedTrainingDesk)).toBe(false);
    expect(announcement()?.props).toMatchObject({ identityKey: "manager-8@example.test", organizationId: 8 });
    announcement()?.props.onTryFeature();
    tree = renderDashboard();
    const second = elements(tree).find(element => element.type === ManagedTrainingDesk);
    expect(second?.props.orgId).toBe(8);
    expect(second?.key).not.toBe(first?.key);
    expect(announcement()?.props).toMatchObject({ identityKey: "manager-8@example.test", organizationId: 8 });
  });

  it("keeps organization-keyed sibling panels distinct during reconciliation", () => {
    let tree = startA();
    for (const orgId of [7, 8]) {
      if (orgId === 8) tree = changeOrg(tree, orgId);
      const section = elements(tree).find(element => element.type === "section" && element.props["aria-label"] === "Operator management");
      expect(section).toBeTruthy();
      const children = (Array.isArray(section.props.children) ? section.props.children.flat() : [section.props.children])
        .filter((element: any) => React.isValidElement(element) && element.key !== null);
      const keys = children.map((element: any) => element.key);
      expect(new Set(keys).size, `duplicate sibling keys for organization ${orgId}`).toBe(keys.length);
      const panel = children.filter((element: any) => element.type === FlexLicencePanel);
      expect(panel).toHaveLength(1);
      expect(panel[0].props.orgId).toBe(orgId);
    }
  });

  it("discards A's inline draft and only saves B after a fresh edit", () => {
    let tree = startA();
    elements(tree).find(element => element.props["aria-label"] === "Edit courses for Synthetic operator").props.onClick();
    tree = renderDashboard();
    expect(action(tree, "Save")).toBeTruthy();
    tree = changeOrg(tree, 8);
    expect(elements(tree).some(element => element.props.onClick && text(element.props.children) === "Save")).toBe(false);
    expect(harness.mutations).toEqual([]);
    elements(tree).find(element => element.props["aria-label"] === "Edit courses for Synthetic operator").props.onClick();
    tree = renderDashboard(); action(tree, "Save").props.onClick();
    expect(harness.mutations).toEqual([{ namespace: "org", procedure: "updateSeatCourse", input: {
      orgId: 8, expectedActorEmail: "manager-8@example.test", email: "shared-operator@echelon.test", courseKeys: ["class1-water"],
    } }]);
  });

  it("closes and clears the single assignment draft on switching", () => {
    let tree = openAssignment(startA());
    input(tree, props => props.type === "email", "a-cohort@echelon.test");
    input(tree, props => props.placeholder === "e.g. Sample Learner 3", "A learner");
    selectCourse(tree); tree = renderDashboard();
    expect(dialog(tree, "Add Operator").props.open).toBe(true);
    tree = changeOrg(tree, 8);
    expect(dialog(tree, "Add Operator").props.open).toBe(false);
    tree = openAssignment(tree);
    expect(elements(dialog(tree, "Add Operator")).filter(element => element.props.onChange).map(element => element.props.value)).toEqual(["", ""]);
    expect(elements(tree).find(element => element.props.id === "assign-course-class1-water").props.checked).toBe(false);
    action(dialog(tree, "Add Operator"), "Add Operator").props.onClick();
    expect(harness.mutations).toEqual([]);
  });

  it("clears the annual bulk cohort, course selection, and bulk mode", () => {
    let tree = openAssignment(startA()); action(tree, "Bulk (paste list)").props.onClick();
    tree = renderDashboard();
    input(tree, props => props.rows === 6, "a-cohort@echelon.test"); selectCourse(tree);
    tree = changeOrg(renderDashboard(), 8);
    expect(dialog(tree, "Add Operator").props.open).toBe(false);
    tree = openAssignment(tree); action(tree, "Bulk (paste list)").props.onClick();
    tree = renderDashboard();
    expect(elements(tree).find(element => element.props.rows === 6).props.value).toBe("");
    expect(elements(tree).find(element => element.props.id === "assign-course-class1-water").props.checked).toBe(false);
    action(dialog(tree, "Add Operator"), "Add Operator").props.onClick();
    expect(harness.mutations).toEqual([]);
  });

  it("disarms revoke confirmation instead of retargeting the shared email", () => {
    let tree = startA(); action(tree, "Remove access").props.onClick(); tree = renderDashboard();
    expect(dialog(tree, "Revoke Access").props.open).toBe(true);
    tree = changeOrg(tree, 8);
    expect(dialog(tree, "Revoke Access").props.open).toBe(false);
    action(dialog(tree, "Revoke Access"), "Revoke Access").props.onClick();
    expect(harness.mutations).toEqual([]);
  });

  it("disarms and resets the pending exam outcome", () => {
    let tree = startA(); action(tree, "Record result").props.onClick(); tree = renderDashboard();
    action(tree, "Failed").props.onClick(); input(tree, props => props.type === "date", "2026-11-01");
    tree = changeOrg(renderDashboard(), 8);
    expect(dialog(tree, "Record Exam Result").props.open).toBe(false);
    expect(elements(tree).find(element => element.props.type === "date").props.value).toBe("");
    action(tree, "Save Result").props.onClick(); expect(harness.mutations).toEqual([]);
    // The earlier "Failed" choice is gone, and no result is chosen for the manager.
    action(tree, "Record result").props.onClick(); tree = renderDashboard(); action(tree, "Save Result").props.onClick();
    expect(harness.mutations).toEqual([]);
    action(tree, "Passed").props.onClick(); tree = renderDashboard(); action(tree, "Save Result").props.onClick();
    expect(harness.mutations).toEqual([{ namespace: "org", procedure: "recordExamOutcome", input: {
      orgId: 8, memberEmail: "shared-operator@echelon.test", courseKey: "class1-water", result: "passed", examDate: undefined,
    } }]);
  });

  it("closes the pending annual seat purchase and resets its quantity", () => {
    let tree = startA(); action(tree, "Add Annual Seats").props.onClick(); tree = renderDashboard();
    input(tree, props => props.type === "number", "15"); tree = changeOrg(renderDashboard(), 8);
    expect(dialog(tree, "Add Annual Seats").props.open).toBe(false);
    expect(elements(tree).find(element => element.props.type === "number").props.value).toBe(0);
    expect(action(tree, "Add Seats").props.disabled).toBe(true);
    action(tree, "Add Seats").props.onClick(); expect(harness.mutations).toEqual([]);
  });

  it("does not offer annual billing controls to a delegated manager", () => {
    harness.primaryOwner = false;
    const tree = startA();
    expect(elements(tree).some(element => element.props.onClick && text(element.props.children) === "Add Annual Seats")).toBe(false);
    expect(harness.mutations).toEqual([]);
  });

  it("preserves a draft when selecting the already selected organization", () => {
    let tree = startA();
    elements(tree).find(element => element.props["aria-label"] === "Edit courses for Synthetic operator").props.onClick();
    tree = changeOrg(renderDashboard(), 7); action(tree, "Save").props.onClick();
    expect(harness.mutations).toEqual([{ namespace: "org", procedure: "updateSeatCourse", input: {
      orgId: 7, expectedActorEmail: "manager-7@example.test", email: "shared-operator@echelon.test", courseKeys: ["class2-water"],
    } }]);
  });

  it("remounts the real Flex panel, clearing the validated A cohort before B", () => {
    let dashboard = startA(); let tree = renderFlex(dashboard);
    action(tree, "Bulk onboard").props.onClick(); tree = renderFlex(dashboard);
    input(tree, props => props.rows === 4, "a-cohort@echelon.test,class1-water");
    tree = renderFlex(dashboard); action(tree, "Import pasted rows").props.onClick();
    tree = renderFlex(dashboard); action(tree, "Validate cohort").props.onClick();
    tree = renderFlex(dashboard); expect(action(tree, "Send 1 invitations").props.disabled).toBe(false);
    expect(harness.mutations).toHaveLength(1);
    expect(harness.mutations[0]).toMatchObject({ namespace: "teamFlex", procedure: "previewBulkOnboarding", input: { orgId: 7 } });
    dashboard = changeOrg(dashboard, 8); tree = renderFlex(dashboard);
    expect(dialog(tree, "Bulk onboard Course Pass operators").props.open).toBe(false);
    expect(elements(tree).some(element => element.props.onClick && text(element.props.children) === "Send 1 invitations")).toBe(false);
    expect(action(tree, "Send 0 invitations").props.disabled).toBe(true);
    action(tree, "Bulk onboard").props.onClick(); tree = renderFlex(dashboard);
    expect(action(tree, "Send 1 invitations").props.disabled).toBe(true);
    expect(elements(tree).find(element => element.props.type === "email").props.value).toBe("");
    expect(harness.mutations.filter(mutation => mutation.procedure === "bulkInviteLicences")).toEqual([]);
  });

  describe("Flex cohort review", () => {
    function openCohort() {
      const dashboard = startA();
      const panel = () => renderFlex(dashboard);
      action(panel(), "Bulk onboard").props.onClick();
      const paste = (value: string) => {
        input(panel(), props => props.rows === 4, value);
        action(panel(), "Import pasted rows").props.onClick();
      };
      const upload = (read: () => Promise<string>) => elements(panel()).find(element =>
        element.props.type === "file").props.onChange({ target: { files: [{ text: read }] } });
      return { panel, paste, upload };
    }

    it.each([
      ["operator@email.test,us-class1-water", ["operator@email.test"]],
      ["work.email@example.test,us-class1-water\nsecond@example.test,us-class1-water", ["work.email@example.test", "second@example.test"]],
      ["operator@email.test\nsecond@example.test", ["operator@email.test", "second@example.test"]],
      ['"Operator Email","Course"\r\n"first@example.test","us-class1-water"', ["first@example.test"]],
      ["operator_email\tcourse\nsecond@example.test\tus-class1-water", ["second@example.test"]],
    ] as const)("preserves operator rows in %s", (source, expected) => {
      harness.usFlex = true;
      const { panel, paste } = openCohort();
      paste(source);
      action(panel(), "Validate cohort").props.onClick();
      expect(harness.mutations).toHaveLength(1);
      expect(harness.mutations[0].procedure).toBe("previewBulkOnboarding");
      expect(harness.mutations[0].input.rows.map((row: any) => row.operatorEmail)).toEqual(expected);
      expect(harness.mutations[0].input.rows.every((row: any) => row.courseKey === "us-class1-water")).toBe(true);
    });

    it("retires the prior review while typing and after a header-only import", () => {
      const { panel, paste } = openCohort();
      paste("original@example.test,class1-water");
      action(panel(), "Validate cohort").props.onClick();
      expect(action(panel(), "Send 1 invitations").props.disabled).toBe(false);
      input(panel(), props => props.rows === 4, "Email,Course");
      expect(action(panel(), "Send 1 invitations").props.disabled).toBe(true);
      expect(action(panel(), "Validate cohort").props.disabled).toBe(true);
      action(panel(), "Import pasted rows").props.onClick();
      expect(action(panel(), "Send 0 invitations").props.disabled).toBe(true);
      expect(action(panel(), "Validate cohort").props.disabled).toBe(true);
      expect(harness.mutations).toHaveLength(1);
    });

    it("keeps a late preview from enabling a replacement cohort of the same size", () => {
      const { panel, paste } = openCohort();
      paste("old@example.test,class1-water");
      harness.holdPreview = true;
      action(panel(), "Validate cohort").props.onClick();
      paste("new@example.test,class1-water");
      harness.finishPreview();
      expect(action(panel(), "Send 1 invitations").props.disabled).toBe(true);
      expect(text(panel())).not.toContain("Inventory check");
      harness.holdPreview = false;
      action(panel(), "Validate cohort").props.onClick();
      expect(action(panel(), "Send 1 invitations").props.disabled).toBe(false);
      expect(harness.mutations.map(call => call.procedure)).toEqual(["previewBulkOnboarding", "previewBulkOnboarding"]);
    });

    it("retires stale rows when an upload begins and keeps the most recent file", async () => {
      const { panel, paste, upload } = openCohort();
      paste("old@example.test,class1-water");
      action(panel(), "Validate cohort").props.onClick();
      let finish!: (text: string) => void;
      const first = upload(() => new Promise<string>(resolve => { finish = resolve; }));
      expect(action(panel(), "Send 0 invitations").props.disabled).toBe(true);
      await upload(async () => "operator@email.test,class1-water");
      finish("late@example.test,class1-water");
      await first;
      expect(action(panel(), "Send 1 invitations").props.disabled).toBe(true);
      action(panel(), "Validate cohort").props.onClick();
      expect(harness.mutations[1].input.rows[0].operatorEmail).toBe("operator@email.test");
      expect(harness.mutations.every(call => call.procedure === "previewBulkOnboarding")).toBe(true);
    });

    it("leaves no recipients ready after a failed read or header-only file", async () => {
      const { panel, paste, upload } = openCohort();
      for (const read of [async () => "Operator Work Email", async () => { throw new Error("Unreadable CSV"); }]) {
        paste("old@example.test,class1-water");
        action(panel(), "Validate cohort").props.onClick();
        expect(action(panel(), "Send 1 invitations").props.disabled).toBe(false);
        await upload(read);
        expect(action(panel(), "Send 0 invitations").props.disabled).toBe(true);
        expect(action(panel(), "Validate cohort").props.disabled).toBe(true);
      }
      expect(harness.mutations.map(call => call.procedure)).toEqual(["previewBulkOnboarding", "previewBulkOnboarding"]);
    });

    it.each([false, true])("locks the reviewed cohort while sending, including retries = %s", retrying => {
      const { panel, paste } = openCohort();
      paste("operator@example.test,class1-water");
      action(panel(), "Validate cohort").props.onClick();
      expect(action(panel(), "Send 1 invitations").props.disabled).toBe(false);
      harness.pendingBulk = true;
      harness.retrying = retrying;
      const modal = dialog(panel(), "Bulk onboard Course Pass operators");
      const editor = elements(modal).find(node => node.type === "fieldset");
      expect(editor?.props.disabled).toBe(true);
      const controls = elements(editor);
      expect(controls.filter(node => node.props.onChange)).toHaveLength(4);
      expect(controls.some(node => node.props.type === "file")).toBe(true);
      expect(controls.some(node => node.props["aria-label"] === "Remove row 1")).toBe(true);
      for (const label of ["Import pasted rows", "Upload CSV", "Add blank row"]) action(editor, label);
      expect(action(modal, "Validate cohort").props.disabled).toBe(true);
      expect(action(modal, "Sending…").props.disabled).toBe(true);
      if (retrying) expect(action(modal, "Retry 1 failed").props.disabled).toBe(true);
      const close = action(modal, "Close");
      expect(controls).not.toContain(close);
      expect(close.props.disabled).toBeFalsy();
      close.props.onClick();
      expect(dialog(panel(), "Bulk onboard Course Pass operators").props.open).toBe(false);
      expect(harness.mutations.map(call => call.procedure)).toEqual(["previewBulkOnboarding"]);
    });

    function sendPair(usFlex: boolean, retry: boolean[] | "error" | "invalid") {
      harness.usFlex = usFlex;
      harness.deliveries = [[true, false], retry];
      const { panel, paste } = openCohort();
      paste("first@example.test\nsecond@example.test");
      action(panel(), "Validate cohort").props.onClick();
      const send = action(panel(), "Send 2 invitations");
      expect(send.props.disabled).toBe(false);
      send.props.onClick();
      const modal = () => dialog(panel(), "Bulk onboard Course Pass operators");
      const retryOne = action(modal(), "Retry 1 failed");
      expect(retryOne.props.disabled).toBe(false);
      retryOne.props.onClick();
      const attempts = harness.mutations.filter(call => call.procedure === "bulkInviteLicences");
      expect(attempts).toHaveLength(2);
      expect(attempts[1].input.rows).toEqual([attempts[0].input.rows[1]]);
      return { panel, modal, paste };
    }

    it.each([true, false])("retains both acknowledgements after retrying only the failed operator, US Flex = %s", usFlex => {
      const { panel, modal, paste } = sendPair(usFlex, [true]);
      expect(text(modal())).not.toContain("Not validated");
      expect(text(modal())).not.toContain("rows ready");
      expect(text(modal())).not.toContain("Inventory check");
      expect(text(modal())).toContain("2 invitations sent");
      expect(text(modal())).not.toContain("Send 0 invitations");
      expect(text(modal())).toContain("first@example.test");
      expect(text(modal())).toContain("second@example.test");
      expect(text(modal())).not.toContain("Retry 1 failed");
      action(modal(), "Close").props.onClick();
      action(panel(), "Bulk onboard").props.onClick();
      expect(text(modal())).toContain("2 invitations sent");
      paste("replacement@example.test");
      expect(text(modal())).not.toContain("invitations sent");
      expect(text(modal())).not.toContain("first@example.test");
      expect(action(modal(), "Send 1 invitations").props.disabled).toBe(true);
    });

    it("does not re-enable the original preview after a lost retry response", () => {
      const { modal } = sendPair(true, "error");
      expect(text(modal())).not.toContain("rows ready");
      expect(text(modal())).toContain("1 invitation sent");
      expect(text(modal())).toContain("Delivery unconfirmed");
      expect(text(modal())).not.toContain("Retry 1 failed");
      expect(action(modal(), "Send 1 invitations").props.disabled).toBe(true);
      action(modal(), "Validate cohort").props.onClick();
      expect(harness.mutations.at(-1)).toMatchObject({
        procedure: "previewBulkOnboarding", input: { rows: [{ operatorEmail: "second@example.test" }] },
      });
      expect(text(modal())).not.toContain("Delivery unconfirmed");
      expect(text(modal())).toContain("first@example.test");
      expect(action(modal(), "Send 1 invitations").props.disabled).toBe(false);
    });

    it("requires a new review after the first response is lost, even when every row is unchanged", () => {
      harness.deliveries = ["error"];
      const { panel, paste } = openCohort();
      paste("first@example.test");
      action(panel(), "Validate cohort").props.onClick();
      action(panel(), "Send 1 invitations").props.onClick();
      expect(action(panel(), "Send 1 invitations").props.disabled).toBe(true);
      expect(text(panel())).toContain("Delivery unconfirmed");
      expect(text(panel())).not.toContain("rows ready");
      action(panel(), "Validate cohort").props.onClick();
      expect(action(panel(), "Send 1 invitations").props.disabled).toBe(false);
      expect(harness.mutations.map(call => call.procedure)).toEqual([
        "previewBulkOnboarding", "bulkInviteLicences", "previewBulkOnboarding",
      ]);
    });

    it("keeps earlier successes when a repeated failure needs editing", () => {
      const { modal } = sendPair(false, [false]);
      expect(text(modal())).toContain("1 invitation sent");
      expect(text(modal())).toContain("1 failed");
      expect(text(modal())).not.toContain("rows ready");
      expect(action(modal(), "Retry 1 failed").props.disabled).toBe(false);
      input(modal(), props => props.type === "email", "corrected@example.test");
      expect(text(modal())).toContain("first@example.test");
      expect(text(modal())).not.toContain("Retry 1 failed");
      expect(action(modal(), "Send 1 invitations").props.disabled).toBe(true);
      action(modal(), "Validate cohort").props.onClick();
      expect(harness.mutations.at(-1)?.input.rows.map((row: any) => row.operatorEmail)).toEqual(["corrected@example.test"]);
    });

    it("displays updated inventory problems without hiding a confirmed invitation", () => {
      const { modal } = sendPair(true, "invalid");
      expect(text(modal())).toContain("No inventory");
      expect(text(modal())).toContain("first@example.test");
      expect(text(modal())).toContain("1 invitation sent");
      expect(action(modal(), "Send 1 invitations").props.disabled).toBe(true);
      expect(text(modal())).not.toContain("Retry 1 failed");
    });

  });

  it("clears the reviewed Flex single invitation on remount", () => {
    let dashboard = startA(); let tree = renderFlex(dashboard);
    action(tree, "Invite").props.onClick(); tree = renderFlex(dashboard);
    input(tree, props => props.type === "email", "a-cohort@echelon.test");
    tree = renderFlex(dashboard); action(tree, "Review").props.onClick(); tree = renderFlex(dashboard);
    expect(action(tree, "Send 1 invitation").props.disabled).toBe(false);
    dashboard = changeOrg(dashboard, 8); tree = renderFlex(dashboard);
    expect(dialog(tree, "Review Course Pass invitation").props.open).toBe(false);
    expect(action(tree, "Send 1 invitation").props.disabled).toBe(true);
    action(tree, "Send 1 invitation").props.onClick(); expect(harness.mutations).toEqual([]);
  });
});

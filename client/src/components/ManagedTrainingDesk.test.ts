import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { DeskAccount, DeskBrief, DeskScope } from "@shared/managedDesk";
import { EMPTY_SCOPE, eligibleCourses, inputDate, dateInput, pageItems, patchDesk, toggleMember, type DeskData } from "./managedDeskHelpers";

const state = vi.hoisted(() => ({
  data: null as any,
  accountData: null as any,
  accounts: [] as any[],
  error: null as any,
  loading: false,
  fetched: true,
  user: { id: 9, role: "admin" } as any,
  getAccount: vi.fn(),
  dashboard: vi.fn(),
  claim: vi.fn(),
}));
vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({ user: state.user, loading: false, refresh: vi.fn() }),
}));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      client: {
        managedDesk: { admin: { claimAccount: { mutate: state.claim } } },
      },
    }),
    managedDesk: {
      dashboard: {
        useQuery: (input: unknown, options: unknown) => {
          state.dashboard(input, options);
          return {
            data: state.data,
            error: state.error,
            isError: !!state.error,
            isLoading: state.loading,
            isFetchedAfterMount: state.fetched,
            refetch: vi.fn(),
          };
        },
      },
      admin: {
        accounts: {
          useQuery: () => ({
            data: state.accounts,
            isError: false,
            isLoading: false,
            isFetchedAfterMount: true,
            refetch: vi.fn(),
          }),
        },
        getAccount: {
          useQuery: (input: unknown) => {
            state.getAccount(input);
            return {
              data: state.accountData,
              error: state.error,
              isError: !!state.error,
              isLoading: false,
              isFetchedAfterMount: state.fetched,
              refetch: vi.fn(),
            };
          },
        },
      },
    },
  },
}));
import ManagedTrainingDesk, { BriefView, DeskPages } from "./ManagedTrainingDesk";
import ManagedDeskAdmin from "./ManagedDeskAdmin";

const now = new Date("2026-11-29T00:00:00Z");
const scope: DeskScope = {
  ...EMPTY_SCOPE,
  coveredMemberIds: [1],
  coveredCourseKeys: ["oit"],
  supervisorName: "Supervisor",
  escalationContact: "manager@example.test",
  workingHours: "Weekdays, Eastern",
  responseCommitment: "Two working days",
  exclusions: "No regulatory filing",
};
const account: DeskAccount = {
  orgId: 7,
  serviceOwnerUserId: null,
  serviceOwnerEmail: null,
  scope,
  scopeConfirmedAt: now,
  scopeConfirmedByEmail: "manager@example.test",
  state: "active",
  version: 3,
  createdAt: now,
  updatedAt: now,
};
const makeData = (): DeskData => ({
  orgId: 7,
  actorEmail: "otp-manager@example.test",
  organizationName: "Test Utility",
  pricing: "free",
  delivery: "in_app_only",
  account,
  members: [
    {
      id: 1,
      name: "Operator",
      email: "operator@example.test",
      courseKeys: ["oit"],
    },
  ],
  plans: [],
  tasks: [],
  certificates: [],
  briefs: [],
  internalHelpPending: true,
});
const renderManager = () =>
  renderToStaticMarkup(
    createElement(ManagedTrainingDesk, {
      orgId: 7,
      identityKey: "otp-manager@example.test",
    })
  );

describe("managed desk helpers", () => {
  it("keeps date-only values in UTC and rejects rolled or invalid dates", () => {
    expect(inputDate("2026-12-01").toISOString()).toBe("2026-12-01T00:00:00.000Z");
    expect(dateInput(now)).toBe("2026-11-29");
    for (const value of ["", "2026-02-30", "bad", "2026-1-1"]) expect(() => inputDate(value)).toThrow("valid date");
  });
  it("never adds implicit courses and removes uncovered courses when a member is removed", () => {
    const members = [
      { id: 1, name: null, email: "a@example.test", courseKeys: ["oit"] },
      { id: 2, name: null, email: "b@example.test", courseKeys: ["water"] },
    ];
    expect(eligibleCourses(members, [])).toEqual([]);
    expect(eligibleCourses(members, [2])).toEqual(["water"]);
    expect(
      toggleMember(
        {
          ...scope,
          coveredMemberIds: [1, 2],
          coveredCourseKeys: ["oit", "water"],
        },
        1,
        members
      )
    ).toMatchObject({ coveredMemberIds: [2], coveredCourseKeys: ["water"] });
  });
  it("caps selection at ten and does not mutate the saved scope", () => {
    const full = {
      ...scope,
      coveredMemberIds: Array.from({ length: 10 }, (_, i) => i + 1),
    };
    expect(toggleMember(full, 11, [])).toBe(full);
    const result = toggleMember(scope, 1, []);
    expect(result.coveredMemberIds).toEqual([]);
    expect(scope.coveredMemberIds).toEqual([1]);
  });
  it("clamps pagination to a valid five-row page", () => {
    expect(pageItems([1, 2, 3, 4, 5, 6], 100)).toEqual({
      items: [6],
      current: 2,
      pages: 2,
    });
    expect(pageItems([], -1)).toEqual({ items: [], current: 1, pages: 1 });
  });
  it("rejects mutation responses from another organization and replaces returned entity versions", () => {
    const data = makeData();
    expect(patchDesk(data, { ...account, orgId: 8 })).toBe(data);
    expect(patchDesk(data, { ...account, version: 4 }).account?.version).toBe(4);
    expect(patchDesk(data, { ...account, serviceOwnerUserId: 9 }).internalHelpPending).toBe(false);
  });
});

describe("managed desk real component rendering", () => {
  beforeAll(() => vi.stubGlobal("React", React));
  afterAll(() => vi.unstubAllGlobals());
  beforeEach(() => {
    state.data = makeData();
    state.accountData = makeData();
    state.accounts = [];
    state.error = null;
    state.loading = false;
    state.fetched = true;
    state.user = { id: 9, role: "admin" };
    state.getAccount.mockClear();
    state.dashboard.mockClear();
    state.claim.mockClear();
  });
  it("uses server authorization for an OTP manager without an OAuth user", () => {
    state.user = null;
    const html = renderManager();
    expect(state.dashboard).toHaveBeenCalledWith({ orgId: 7 }, expect.any(Object));
    expect(html).toContain("Test Utility");
    expect(html).toContain("Free initial service");
    expect(html).toContain("In-app only");
    expect(html).toContain("Routine email delivery is not included");
    expect(html).not.toContain("Sign in with");
  });
  it("partitions the query cache by the actual manager actor", () => {
    renderManager();
    const options = state.dashboard.mock.calls[0][1];
    expect(options.queryKeyHashFn(["managedDesk", { orgId: 7 }])).toContain("otp-manager@example.test");
  });
  it("still requires explicit opening claim when an account is already assigned to this admin", () => {
    state.accounts = [
      {
        orgId: 7,
        organizationName: "Test Utility",
        organizationStatus: "active",
        state: "active",
        serviceOwnerUserId: 9,
        serviceOwnerEmail: "admin@example.test",
        version: 3,
      },
    ];
    renderToStaticMarkup(createElement(ManagedDeskAdmin));
    expect(state.getAccount).not.toHaveBeenCalled();
    expect(state.claim).not.toHaveBeenCalled();
  });
  it("does not show cached learner data before this mounted identity's fresh read completes", () => {
    state.fetched = false;
    const html = renderManager();
    expect(html).toContain("Loading training desk");
    expect(html).not.toContain("Test Utility");
  });
  it("hides cached data after a denial and offers retry", () => {
    state.error = new Error("Access denied");
    const html = renderManager();
    expect(html).toContain("Access denied");
    expect(html).toContain("Retry desk");
    expect(html).not.toContain("Test Utility");
  });
  it("rejects a query result with a different explicit organization", () => {
    state.data = {
      ...makeData(),
      orgId: 8,
      organizationName: "Other customer",
    };
    expect(renderManager()).not.toContain("Other customer");
  });
  it("does not offer feedback merely because somebody else already created a plan", () => {
    state.data.plans = [{ id: "saved-plan" }];
    const html = renderManager();
    expect(html).toContain('id="desk-feedback"');
    expect(html).toContain("after you save a plan or task, or open a reviewed report");
    expect(html).not.toContain("Save private feedback");
  });
  it("presents pause and unconfirmed states truthfully", () => {
    state.data.account = { ...account, state: "paused" };
    expect(renderManager()).toContain("existing software seats and certificate records are unchanged");
    state.data.account = null;
    const html = renderManager();
    expect(html).toContain("Set service scope");
    expect(html).toContain("manager must confirm it");
  });
  it("requires an explicit admin account selection and never reads learner records just to list accounts", () => {
    state.accounts = [
      {
        orgId: 7,
        organizationName: "Test Utility",
        organizationStatus: "active",
        state: "pending_scope",
        serviceOwnerUserId: null,
        serviceOwnerEmail: null,
        version: 0,
      },
    ];
    const html = renderToStaticMarkup(createElement(ManagedDeskAdmin));
    expect(html).toContain("explicitly claim");
    expect(html).toContain("Choose organization");
    expect(state.getAccount).not.toHaveBeenCalled();
    expect(state.claim).not.toHaveBeenCalled();
  });
  it("denies non-admin users before issuing admin account queries", () => {
    state.user = { id: 9, role: "user" };
    expect(renderToStaticMarkup(createElement(ManagedDeskAdmin))).toContain("Current administrator access is required");
    expect(state.getAccount).not.toHaveBeenCalled();
  });
  it("renders a published report directly from its frozen body and snapshot, safely escaped", () => {
    const brief: DeskBrief = {
      id: "brief",
      orgId: 7,
      period: "2026-11",
      body: "Reviewed <script>alert(1)</script>",
      sourceSnapshot: {
        generatedAt: now.toISOString(),
        plans: [],
        tasks: [],
        certificates: [],
      },
      generatedAt: now,
      status: "published",
      version: 4,
      publishedAt: now,
      approvedByEmail: "reviewer@example.test",
      createdAt: now,
      updatedAt: now,
    };
    const html = renderToStaticMarkup(createElement(BriefView, { brief }));
    expect(html).toContain("Frozen version 4");
    expect(html).toContain("reviewer@example.test");
    expect(html).toContain("Read monthly brief");
    expect(html).toContain("View supporting records");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<pre");
    expect(html).not.toContain("&quot;generatedAt&quot;");
    expect(html).not.toContain('"plans":');
    expect(html).not.toContain("Send email");
  });
  it("presents frozen source counts, statuses, dates and versions without JSON or live-record substitution", () => {
    const brief: DeskBrief = {
      id: "frozen-brief", orgId: 7, period: "2026-10", body: "Approved monthly narrative <img src=x onerror=alert(1)>",
      sourceSnapshot: {
        generatedAt: "2026-10-31T00:00:00.000Z",
        plans: [
          { id: "frozen-plan-a", memberId: 1, courseKey: "oit", status: "needs_support", nextReviewAt: "2026-11-05T00:00:00.000Z", version: 7 },
          { id: "frozen-plan-b", memberId: 2, courseKey: "old-private-course-key", status: "not_assessed", nextReviewAt: "2026-11-06T00:00:00.000Z", version: 8 },
        ],
        tasks: [{ id: "frozen-task", title: "Frozen <script>task secret</script>", status: "in_progress", dueAt: "2026-11-07T00:00:00.000Z", ownerEmail: "frozen-owner@example.test", sourceType: "plan", sourceId: "frozen-plan-a", version: 9 }],
        certificates: [{ id: 7654321, certificateType: "Frozen <b>Water Treatment</b>", expiresAt: "2027-01-08T00:00:00.000Z", followUpStatus: "needs_review", version: 10 }],
      },
      generatedAt: new Date("2026-10-31T00:00:00.000Z"), status: "published", version: 4,
      publishedAt: now, approvedByEmail: "reviewer@example.test", createdAt: now, updatedAt: now,
    };
    const before = structuredClone(brief);
    // The mounted workspace has changed since this report was reviewed. The
    // standalone report must still use only the saved brief and snapshot.
    state.data.plans = [{ id: "frozen-plan-a", goal: "LIVE PLAN MUST NOT REPLACE SNAPSHOT", status: "completed", version: 999 }];
    state.data.tasks = [{ id: "frozen-task", title: "LIVE TASK MUST NOT REPLACE SNAPSHOT", version: 999 }];
    state.data.certificates = [{ id: 7654321, certificateType: "LIVE LICENCE MUST NOT REPLACE SNAPSHOT", version: 999 }];
    const html = renderToStaticMarkup(createElement(BriefView, { brief }));
    expect(html).toMatch(/>2<\/p><p[^>]*>Study plans<\/p>/);
    expect(html).toMatch(/>1<\/p><p[^>]*>Tasks<\/p>/);
    expect(html).toMatch(/>1<\/p><p[^>]*>Licence records<\/p>/);
    for (const value of ["OIT · Water Treatment", "Course no longer in catalogue", "Needs support", "Not yet assessed", "In progress", "Needs review", "Nov 5, 2026", "Nov 6, 2026", "Nov 7, 2026", "Jan 8, 2027", "frozen-owner@example.test", "Saved study plan", "Saved version 7", "Saved version 8", "Saved version 9", "Saved version 10"]) {
      expect(html).toContain(value);
    }
    expect(html).toContain("Read monthly brief");
    expect(html).toContain("View supporting records");
    expect(html).toContain("saved with this brief, not live updates");
    expect(html).toContain("Approved monthly narrative &lt;img");
    expect(html).toContain("Frozen &lt;script&gt;task secret&lt;/script&gt;");
    expect(html).toContain("Frozen &lt;b&gt;Water Treatment&lt;/b&gt;");
    for (const value of ["<pre", "<script>", "<img", "<b>", "LIVE PLAN", "LIVE TASK", "LIVE LICENCE", "old-private-course-key", "frozen-plan-a", "frozen-plan-b", "frozen-task", "7654321", '&quot;plans&quot;', '"sourceSnapshot":', '"generatedAt":']) {
      expect(html).not.toContain(value);
    }
    expect(brief).toEqual(before);
    expect(brief.sourceSnapshot.plans).toHaveLength(2);
    expect(brief.sourceSnapshot.tasks[0]).toEqual(before.sourceSnapshot.tasks[0]);
    expect(brief.sourceSnapshot.certificates[0]).toEqual(before.sourceSnapshot.certificates[0]);
  });
  it("bounds record detail rendering to five rows", () => {
    const html = renderToStaticMarkup(
      createElement(DeskPages<number>, {
        rows: [1, 2, 3, 4, 5, 6],
        empty: "None",
        children: n => createElement("p", { key: n }, `Record-${n}`),
      })
    );
    expect(html).toContain("Record-5");
    expect(html).not.toContain("Record-6");
    expect(html).toContain("Page 1 of 2");
  });
});

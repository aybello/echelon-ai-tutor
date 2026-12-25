import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Execute real component callbacks. Only React scheduling and external RPC are
// replaced here; the separate browser journey covers real React rendering.
const h = vi.hoisted(() => ({ state: [] as any[], cursor: 0, mutations: [] as any[], errors: [] as string[] }));
vi.mock("react", async original => ({
  ...await original<typeof import("react")>(),
  useState: (initial: any) => {
    const i = h.cursor++;
    if (!(i in h.state)) h.state[i] = typeof initial === "function" ? initial() : initial;
    return [h.state[i], (next: any) => { h.state[i] = typeof next === "function" ? next(h.state[i]) : next; }];
  },
  useRef: (initial: any) => { const i = h.cursor++; return h.state[i] ??= { current: initial }; },
  useEffect: vi.fn(),
  useMemo: (fn: any) => fn(),
  useContext: () => ({ language: "en", setLanguage: vi.fn() }),
  useCallback: (fn: any) => fn,
}));
vi.mock("@tanstack/react-query", async original => ({
  ...await original<typeof import("@tanstack/react-query")>(),
  useQueryClient: () => ({ getQueryState: vi.fn() }),
}));
vi.mock("@trpc/react-query", async original => ({
  ...await original<typeof import("@trpc/react-query")>(),
  getQueryKey: () => ["callback-fixture"],
}));
vi.mock("wouter", () => ({ useLocation: () => ["/teams", vi.fn()], Link: "a" }));
vi.mock("@/components/SiteNav", () => ({ default: "nav" }));
vi.mock("@/components/SiteFooter", () => ({ default: "footer" }));
vi.mock("@/components/TrustedOrganizations", () => ({ default: "div" }));
vi.mock("@/components/ui/select", () => ({ Select: "fixture-select", SelectContent: "fixture-select-content", SelectItem: "fixture-select-item", SelectTrigger: "fixture-select-trigger", SelectValue: "fixture-select-value" }));
vi.mock("sonner", () => ({ toast: { error: (s: string) => h.errors.push(s), success: vi.fn() } }));
vi.mock("@/lib/trpc", () => ({ trpc: new Proxy({}, { get: (_t, namespace) => new Proxy({}, { get: (_t, procedure) => ({
  useQuery: () => ({
    data: procedure === "checkoutIdentity" ? { managerEmail: null } : procedure === "getCommercialAvailability" ? { products: [{ key: "oit" }, { key: "class1-water" }] } : procedure === "listManagedOrganizations" ? [] : null,
    isLoading: false, isFetching: false, fetchStatus: "idle", isError: false, isSuccess: true, error: null, refetch: vi.fn(),
  }),
  useMutation: () => ({ isPending: false, mutate: (input: any) => h.mutations.push({ namespace, procedure, input }) }),
}) }) }) }));

import Teams from "./Teams";
import { teamPriceSummary } from "@/components/HomepageTeams";
import { FlexOrderBuilder } from "@/components/FlexOrderBuilder";
function all(tree: any): any[] {
  if (Array.isArray(tree)) return tree.flatMap(all);
  // The shared title area takes its buttons as a prop.
  return React.isValidElement(tree) ? [tree, ...all((tree as any).props.actions), ...all((tree as any).props.children)] : [];
}
function text(tree: any): string {
  if (Array.isArray(tree)) return tree.map(text).join("");
  return React.isValidElement(tree) ? text((tree as any).props.children) : typeof tree === "string" || typeof tree === "number" ? String(tree) : "";
}
function render(which: "flex" | "teams") { h.cursor = 0; return which === "flex" ? FlexOrderBuilder() : Teams(); }
function button(tree: any, label: string) { const b = all(tree).find(e => e.props.onClick && text(e).includes(label)); expect(b, label).toBeTruthy(); return b; }
function change(tree: any, id: string, value: string) { const e = all(tree).find(e => e.props.id === id); expect(e, id).toBeTruthy(); e.props.onChange({ target: { value } }); }
function quantity(tree: any, value: string) { all(tree).find(e => e.props["aria-label"] === "Quantity for row 1").props.onChange({ target: { value, valueAsNumber: Number(value) } }); }
function selectCourse(tree: any, value: string) { all(tree).find(e => e.type === "fixture-select" && all(e).some(c => c.props["aria-label"] === "Course for row 1")).props.onValueChange(value); }
function total(tree: any) { return text(all(tree).find(e => text(e.props.children?.[0]) === "Total before tax")); }
function openInquiry() { let t = render("teams"); button(t, "Request 3-operator pilot").props.onClick(); return render("teams"); }
beforeEach(() => {
  h.state = []; h.cursor = 0; h.mutations = []; h.errors = [];
  vi.stubGlobal("React", React);
  vi.stubGlobal("window", { location: { search: "", hostname: "echelon.test" }, localStorage: { getItem: () => null } });
});
afterEach(() => vi.unstubAllGlobals());

describe("Teams buying regressions", () => {
  it("does not lower a nine-licence preview when an empty row is added", () => {
    let t = render("flex"); selectCourse(t, "oit"); t = render("flex"); quantity(t, "9"); t = render("flex");
    const before = total(t); expect(before).toContain("441.00");
    button(t, "Add another course").props.onClick(); t = render("flex");
    expect(total(t)).toBe(before);
    expect(text(t)).toContain("Subtotal (9 licences)");
  });
  it("does not retain a quantity over the server's 100-per-row limit", () => {
    let t = render("flex"); quantity(t, "101"); t = render("flex");
    expect(all(t).find(e => e.props["aria-label"] === "Quantity for row 1").props.value).toBe(100);
  });
  it("cannot add more than twenty order rows, even if its handler is repeated", () => {
    let t = render("flex");
    for (let i = 0; i < 25; i++) { button(t, "Add another course").props.onClick(); t = render("flex"); }
    expect(all(t).filter(e => String(e.props["aria-label"] ?? "").startsWith("Quantity for row "))).toHaveLength(20);
    expect(button(t, "Add another course").props.disabled).toBe(true);
  });
  it("exposes the selected region inside the direct pilot dialog", () => {
    vi.stubGlobal("window", { location: { search: "?request=pilot" }, localStorage: { getItem: () => null } });
    const t = render("teams");
    const form = all(t).find(e => e.type === "form");
    expect(all(form).some(e => e.type === "fixture-select" && all(e).some(c => /region/i.test(c.props.id ?? "")))).toBe(true);
    expect(h.mutations).toHaveLength(0);
  });
  it("clears callback details when permission is withdrawn and sends no hidden details", () => {
    let t = openInquiry();
    change(t, "inquiry-organization", "Synthetic utility"); change(t, "inquiry-contact-name", "Synthetic manager"); change(t, "inquiry-work-email", "manager@echelon.test");
    all(t).find(e => e.type === "input" && e.props.type === "checkbox").props.onChange({ target: { checked: true } }); t = render("teams");
    change(t, "callback-phone", "4165550100"); change(t, "callback-time", "Monday morning Eastern"); t = render("teams");
    all(t).find(e => e.type === "input" && e.props.type === "checkbox").props.onChange({ target: { checked: false } }); t = render("teams");
    all(t).find(e => e.type === "form").props.onSubmit({ preventDefault() {} });
    expect(h.mutations).toHaveLength(1);
    expect(h.mutations[0].input.callbackRequested).toBe(false);
    expect(h.mutations[0].input.phone || "").toBe("");
    expect(h.mutations[0].input.preferredCallbackTime || "").toBe("");
    all(t).find(e => e.type === "input" && e.props.type === "checkbox").props.onChange({ target: { checked: true } }); t = render("teams");
    expect(all(t).find(e => e.props.id === "callback-phone").props.value).toBe("");
    expect(all(t).find(e => e.props.id === "callback-time").props.value).toBe("");
  });
  it("qualifies both starting prices without changing the default annual scope", () => {
    const t = render("teams"); const copy = text(t);
    expect(copy).toMatch(/single.stream[^]*449/i);
    expect(copy).toContain("CA$599");
    expect(copy).toContain("CA$2,995");
    expect(copy).toContain("You save CA$295 compared with two six-month terms.");
    expect(teamPriceSummary()).toMatchObject({
      annualAll: "CA$599", annualFrom: "CA$449", sixMonth: "CA$329", flexFrom: "CA$49",
    });
    const flex = text(button(t, "Teams Flex"));
    expect(flex).toContain("CA$49");
    expect(flex).toContain("Ontario OIT");
    expect(flex).toContain("Pay once · 6 months from activation");
    expect(button(t, "Teams Annual").props["aria-pressed"]).toBe(true);
    expect(text(button(t, "Teams 6-Month"))).toContain("CA$329");
    expect(copy).not.toContain("Historical customer recovery");
  });
  it("recalculates a prefilled ten-seat annual plan when switching to a single stream", () => {
    vi.stubGlobal("window", { location: { search: "?plan=annual&seats=10" }, localStorage: { getItem: () => null } });
    const t = render("teams");
    expect(text(t)).toContain("CA$5,930.10");
    expect(text(t)).toContain("You save CA$584.10 compared with two six-month terms.");
    all(t).find(e => e.type === "button" && text(e).startsWith("Single stream")).props.onClick();
    const single = text(render("teams"));
    expect(single).toContain("CA$4,445.10");
    expect(single).not.toContain("compared with two six-month terms");
  });
});

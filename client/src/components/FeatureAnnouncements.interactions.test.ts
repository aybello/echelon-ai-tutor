import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FeatureAnnouncementsProps } from "./FeatureAnnouncements";

const hooks = vi.hoisted(() => ({
  slots: [] as any[], cursor: 0, effects: [] as Array<() => void>, key: "",
  query: vi.fn(), refetch: vi.fn(), queryState: {} as any,
}));
vi.mock("react", async original => ({
  ...await original<typeof import("react")>(),
  useId: () => "feature-title",
  useState: (initial: any) => {
    const i = hooks.cursor++;
    if (!(i in hooks.slots)) hooks.slots[i] = typeof initial === "function" ? initial() : initial;
    return [hooks.slots[i], (next: any) => { hooks.slots[i] = typeof next === "function" ? next(hooks.slots[i]) : next; }];
  },
  useRef: (value: any) => {
    const i = hooks.cursor++;
    return hooks.slots[i] ??= { current: value };
  },
  useEffect: (effect: () => void, deps: any[]) => {
    const i = hooks.cursor++;
    const previous = hooks.slots[i];
    if (!previous || deps.some((dep, index) => !Object.is(dep, previous[index]))) {
      hooks.slots[i] = deps;
      hooks.effects.push(effect);
    }
  },
}));
vi.mock("@/lib/trpc", () => ({ trpc: { changelog: { list: { useQuery: (...args: any[]) => {
  hooks.query(...args); return { ...hooks.queryState, refetch: hooks.refetch };
} } } } }));
import { FeatureAnnouncements } from "./FeatureAnnouncements";
import { Dialog, DialogContent, DialogTrigger } from "./ui/dialog";
import { announcementPreferenceKey, announcementScopeKey } from "@/lib/featureAnnouncements";

type Element = React.ReactElement<Record<string, any>>;
function elements(node: any): Element[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  return React.isValidElement<Record<string, any>>(node) ? [node, ...elements(node.props.children)] : [];
}
function text(node: any): string {
  if (Array.isArray(node)) return node.map(text).join("");
  if (React.isValidElement<Record<string, any>>(node)) return text(node.props.children);
  return typeof node === "string" ? node : "";
}
function storage() {
  const data = new Map<string, string>();
  return { getItem: vi.fn((key: string) => data.get(key) ?? null), setItem: vi.fn((key: string, value: string) => { data.set(key, value); }) };
}
let local: ReturnType<typeof storage>;
const base: FeatureAnnouncementsProps = { audience: "manager", identityKey: "manager@example.test", organizationId: 7, available: true };
function render(props: FeatureAnnouncementsProps = base): any {
  const root = FeatureAnnouncements(props);
  if (!root) { hooks.slots = []; hooks.key = ""; return null; }
  if (root.key !== hooks.key) { hooks.slots = []; hooks.effects = []; hooks.key = String(root.key); }
  hooks.cursor = 0;
  return (root.type as any)(root.props);
}
function flush() { const effects = hooks.effects.splice(0); effects.forEach(effect => effect()); }
function hydrated(props: FeatureAnnouncementsProps = base) { render(props); flush(); const tree = render(props); flush(); return render(props); }
function dialog(tree: any) { return elements(tree).find(e => e.type === Dialog)!; }
function action(tree: any, name: string) { return elements(tree).find(e => e.props.onClick && text(e) === name)!; }
function history(tree: any) { return elements(tree).find(e => typeof e.type === "function" && (e.type as any).name === "PublicReleaseHistory"); }
function card(tree: any) { return elements(tree).find(e => e.type === "section" && e.props["aria-labelledby"] === "feature-title"); }

beforeEach(() => {
  hooks.slots = []; hooks.effects = []; hooks.cursor = 0; hooks.key = "";
  hooks.query.mockReset(); hooks.refetch.mockReset();
  hooks.queryState = { data: [], isError: false, isPending: false, isFetching: false };
  local = storage(); vi.stubGlobal("window", { localStorage: local }); vi.stubGlobal("React", React);
});
afterEach(() => vi.unstubAllGlobals());

describe("announcement local interaction contract", () => {
  it("hydrates a scoped card, tracks one exposure and survives failed event adapters", () => {
    const onEvent = vi.fn(() => { throw Error("optional analytics failed"); });
    const props = { ...base, onEvent };
    expect(card(render(props))).toBeUndefined();
    expect(text(hydrated(props))).toContain("Give your team's training needs");
    render(props); flush(); render(props); flush();
    expect(onEvent).toHaveBeenCalledTimes(1);
    expect(onEvent.mock.calls[0]).toEqual([expect.objectContaining({ type: "exposure", organizationId: 7, source: "card" })]);
    const key = announcementPreferenceKey(announcementScopeKey(base)!, "training-desk-v1");
    expect(JSON.parse(local.getItem(key)!).seenAt).toBeGreaterThan(0);
  });

  it("dismisses only the card, leaving permanent current-feature discovery", () => {
    let tree = hydrated();
    elements(tree).find(e => e.props["aria-label"] === "Dismiss Training Desk announcement")!.props.onClick();
    tree = render();
    expect(card(tree)).toBeUndefined();
    expect(elements(tree).some(e => e.type === DialogTrigger)).toBe(true);
    dialog(tree).props.onOpenChange(true); tree = render();
    expect(dialog(tree).props.open).toBe(true);
    const current = elements(tree).find(e => e.props["aria-label"] === "Current feature");
    expect(text(current)).toContain("Training Desk");
    expect(elements(tree).find(e => e.type === DialogContent)!.props.showCloseButton).toBe(false);
  });

  it("does not leak prior dialog or dismiss state across accounts or organizations before hydration", () => {
    let tree = hydrated(); dialog(tree).props.onOpenChange(true); tree = render();
    expect(dialog(tree).props.open).toBe(true);
    const next = { ...base, identityKey: "other@example.test" };
    tree = render(next);
    expect(dialog(tree).props.open).toBe(false);
    expect(card(tree)).toBeUndefined();
    flush(); tree = render(next); flush();
    elements(tree).find(e => e.props["aria-label"] === "Dismiss Training Desk announcement")!.props.onClick();
    tree = render({ ...next, organizationId: 8 });
    expect(dialog(tree).props.open).toBe(false);
    expect(card(tree)).toBeUndefined();
    expect(text(hydrated({ ...next, organizationId: 8 }))).toContain("Give your team's training needs");
    expect(render({ ...base, identityKey: null })).toBeNull();
  });

  it("keeps dismissal in memory when localStorage getter throws", () => {
    vi.stubGlobal("window", { get localStorage() { throw Error("blocked"); } });
    const tree = hydrated();
    elements(tree).find(e => e.props["aria-label"] === "Dismiss Training Desk announcement")!.props.onClick();
    expect(card(render())).toBeUndefined();
  });

  it("gates unready/learner features but keeps their resolved-account history button", () => {
    for (const props of [{ ...base, available: undefined }, { ...base, available: false }, { ...base, audience: "learner" as const }]) {
      const tree = hydrated(props);
      expect(text(tree)).not.toContain("Training Desk");
      expect(elements(tree).some(e => e.type === DialogTrigger)).toBe(true);
      expect(hooks.query).not.toHaveBeenCalled();
    }
  });

  it("opens history only on demand and handles loading, empty, errors/retry and escaped text releases", () => {
    let tree = hydrated(); expect(history(tree)).toBeUndefined(); expect(hooks.query).not.toHaveBeenCalled();
    dialog(tree).props.onOpenChange(true); tree = render();
    const component = history(tree)!; expect(component).toBeTruthy();
    const show = () => (component.type as any)(component.props);
    expect(text(show())).toContain("No public release notes yet");
    hooks.queryState = { isPending: true }; expect(text(show())).toContain("Loading release history");
    hooks.queryState = { isError: true, isFetching: false };
    const error = show(); expect(text(error)).toContain("could not be loaded");
    action(error, "Retry release history").props.onClick(); expect(hooks.refetch).toHaveBeenCalledOnce();
    hooks.queryState = { data: [{ id: 1, title: "<script>not HTML</script>", body: "A published update", date: "November 19", badge: "New" }] };
    const result = show(); expect(text(result)).toContain("A published update");
    expect(elements(result).some(e => e.props.dangerouslySetInnerHTML)).toBe(false);
    expect(hooks.query).toHaveBeenCalledWith(undefined, expect.objectContaining({ retry: false, refetchOnWindowFocus: false }));
  });

  it("directly tries the feature, reports try and routes feedback to the actual desk", () => {
    const onTryFeature = vi.fn(); const onFeedback = vi.fn(); const onEvent = vi.fn();
    const props = { ...base, onTryFeature, onFeedback, onEvent };
    let tree = hydrated(props);
    action(tree, "Try it ").props.onClick();
    expect(onTryFeature).toHaveBeenCalledWith(expect.objectContaining({ target: "/team?view=desk" }));
    expect(onEvent).toHaveBeenCalledWith(expect.objectContaining({ type: "try", source: "card" }));
    dialog(tree).props.onOpenChange(true); tree = render(props);
    action(tree, "Share feedback").props.onClick();
    expect(onFeedback).toHaveBeenCalledWith(expect.objectContaining({ feedbackTarget: "/team?view=desk#desk-feedback" }));
    const defaults = hydrated();
    expect(elements(defaults).find(e => e.type === "a" && text(e) === "Share feedback")!.props.href).toBe("/team?view=desk#desk-feedback");
    expect(elements(defaults).some(e => e.type === "form")).toBe(false);
  });
});

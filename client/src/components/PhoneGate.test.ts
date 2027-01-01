import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Router } from "wouter";
import { afterEach, expect, it, vi } from "vitest";
import { PhoneGate } from "./PhoneCollectionModal";

const state = vi.hoisted(() => ({ user: {phone: null} as {phone: string | null} | null }));
vi.mock("@/_core/hooks/useAuth", () => ({useAuth: () => ({user: state.user, loading: false})}));
vi.mock("@/lib/trpc", () => ({trpc: {useUtils: () => ({}), auth: {updatePhone: {useMutation: () => ({})}}}}));

afterEach(() => vi.unstubAllGlobals());

it("defers the normal account prompt only on the candidate route", () => {
  vi.stubGlobal("React", React);
  let path = "/account";
  const navigate = (next: string) => { path = next; };
  const render = () => renderToStaticMarkup(React.createElement(Router, {ssrPath: path, children: React.createElement(PhoneGate)}));
  const assignment = "/recruitment/11111111-1111-4111-8111-111111111111";
  expect(render()).toContain("pcm-overlay");
  navigate(assignment);
  expect(render()).toBe("");
  navigate("/team?view=hiring");
  expect(render()).toContain("pcm-overlay");
  for (const user of [null, {phone: "5550100"}]) {
    state.user = user;
    navigate(assignment);
    expect(render()).toBe("");
    navigate("/account");
    expect(render()).toBe("");
  }
});

import { describe, expect, it } from "vitest";
import { managerAccountDestination } from "./managerAccountRoute";

describe("manager account routing", () => {
  it("sends an active manager to the team dashboard", () => {
    expect(managerAccountDestination("")).toBe("/team");
  });

  it("retains the exact US checkout reference for an already signed-in manager", () => {
    const path = "/team?session_id=cs_live_Example-123";
    const next = "next=" + encodeURIComponent(path);
    expect(managerAccountDestination(next)).toBe(path);
    expect(managerAccountDestination(next + "&next=%2Fteam")).toBe("/team");
    expect(managerAccountDestination("billing=personal&" + next)).toBeNull();
  });

  it.each([
    "/team?session_id=cs_", "/team?session_id=pi_123", "/team?session_id=cs_123&orgId=9",
    "/team?session_id=cs_123#extra", "/team?session_id=cs_123&session_id=cs_456",
    "/team?session_id=cs_123%26next=external", "/team?session_id=cs_" + "x".repeat(126),
    "//evil.test/team?session_id=cs_123",
  ])("rejects a malformed checkout destination %s", path => {
    expect(managerAccountDestination("next=" + encodeURIComponent(path))).toBe("/team");
  });

  it("preserves the exact Flex order through an existing Canadian or US manager session", () => {
    // The same encoded sign-in link is emitted by FlexCheckoutReturn in both markets.
    const next = "?next=%2Fteam%3Fflex_order_id%3D901%26session_id%3Dcs_fixture";
    expect(managerAccountDestination(next)).toBe("/team?flex_order_id=901&session_id=cs_fixture");
    expect(managerAccountDestination(next + "&next=%2Fteam")).toBe("/team");
    expect(managerAccountDestination(next + "&billing=personal")).toBeNull();
  });

  it("accepts the largest safe order ID and supported Flex session length", () => {
    const path = "/team?flex_order_id=9007199254740991&session_id=cs_" + "a".repeat(250);
    expect(managerAccountDestination("next=" + encodeURIComponent(path))).toBe(path);
  });

  it.each([
    "/team?flex_order_id=0&session_id=cs_fixture",
    "/team?flex_order_id=-1&session_id=cs_fixture",
    "/team?flex_order_id=9007199254740992&session_id=cs_fixture",
    "/team?flex_order_id=1&flex_order_id=2&session_id=cs_fixture",
    "/team?flex_order_id=1&session_id=cs_fixture&session_id=cs_other",
    "/team?flex_order_id=1&session_id=cs_fixture&orgId=7",
    "/team?flex_order_id=1&session_id=cs_fixture#extra",
    "/team?flex_order_id=1&session_id=cs_fixture%26next=external",
    "/team?flex_order_id=1&session_id=cs_",
    "/team?flex_order_id=1&session_id=cs_" + "a".repeat(251),
    "//example.test/team?flex_order_id=1&session_id=cs_fixture",
  ])("rejects a malformed or ambiguous Flex destination %s", path => {
    expect(managerAccountDestination("next=" + encodeURIComponent(path))).toBe("/team");
  });

  it("returns managers to the license register and ignores ambiguous return targets", () => {
    expect(managerAccountDestination("?next=%2Fteam%23certificates")).toBe("/team#certificates");
    expect(managerAccountDestination("?next=%2Fteam%23certificates&next=%2Fteam")).toBe("/team");
  });
  it("preserves a team training-hours destination", () => {
    expect(managerAccountDestination("?next=%2Fteam%2Ftraining-hours"))
      .toBe("/team/training-hours");
  });

  it("keeps only an explicitly selected personal billing view on Account", () => {
    expect(managerAccountDestination("?billing=personal")).toBeNull();
    expect(managerAccountDestination("billing=personal&next=%2Fteam")).toBeNull();
  });

  it.each([
    "?billing=team", "?billing=Personal", "?billing=", "?billing=personal-extra",
    "?billing=personal&billing=team", "?billing=personal&billing=personal",
    "?billing=personal&orgId=42", "?billing=personal&orgId=",
    "?next=%2Faccount%3Fbilling%3Dpersonal",
  ])("does not bypass the manager redirect for invalid personal query %s", search => {
    expect(managerAccountDestination(search)).toBe("/team");
  });

  it("does not send a manager to an individual or external destination", () => {
    expect(managerAccountDestination("?next=%2Faccount")).toBe("/team");
    expect(managerAccountDestination("?next=https%3A%2F%2Fevil.test"))
      .toBe("/team");
  });
});

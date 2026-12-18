import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { beforeTeamSubscriptions, historicalAuthoringBytes, historicalTeamsPresentationSource } from "./historicalAuthoringBaseline";
import counts from "../../../docs/claude-class34-counts-20261115.json";

const path = "client/src/styles/TeamsRedesign.css";
const current = readFileSync(path, "utf8");
const css = beforeTeamSubscriptions(current);
const expected = counts.protectedHashes[path];
const sha = (source: string | Buffer) => createHash("sha256").update(source).digest("hex");
// Exact lines added by approved visual-only commit 2f831a1c74df5cc29bdb91f428788bfcd96f662c.
const addition = `  .teams-redesign--manager .workspace-view-tabs.workspace-view-tabs--desk {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .teams-redesign--manager .workspace-view-tabs.workspace-view-tabs--desk button {
    min-width: 0;
    min-height: 44px;
    justify-content: center;
    white-space: normal;
    line-height: 1.25;
    padding: 8px;
  }
`;
const error = "Historical Teams projection requires the exact reviewed desk addition";

describe("public Teams subscription styles", () => {
  it("recovers the exact pre-subscription stylesheet alongside the current desk", () => {
    expect(sha(css)).toBe("371d4a7eec9eb6822d6ac3f71ef274c18a6508fc0581523b2200b6c0da142f76");
    expect(current.split(addition)).toHaveLength(2);
  });
  it("rejects edits to the new public rules, the shared rules and the desk before projecting", () => {
    for (const change of [
      current.replace(".teams-plan-grid", ".other-grid"),
      current.replace(".teams-checkout-button", ".other-button"),
      current.replace(addition, "") + addition,
    ]) {
      expect(change).not.toBe(current);
      expect(() => beforeTeamSubscriptions(change)).toThrow("Unexpected Teams subscription stylesheet change");
    }
  });
});

describe("exact historical Training & Licence Desk presentation projection", () => {
  it("restores the unchanged original protected hash through the actual authoring reader", () => {
    expect(expected).toBe("8595ec87e2b2f1606664b14dac9fff6ee1ffed95cb2c858b70e1b75d0f7afa0e");
    expect(sha(historicalAuthoringBytes(path))).toBe(expected);
  });
  it("removes only the exact authorized block", () => {
    expect(css.split(addition)).toHaveLength(2);
    const projected = historicalTeamsPresentationSource(css);
    expect(projected).toBe(css.replace(addition, ""));
    expect(sha(projected)).toBe(expected);
  });
  it("rejects moving the exact authorized block from its responsive scope to EOF", () => {
    const moved = css.replace(addition, "") + addition;
    expect(moved).not.toBe(css);
    expect(moved.split(addition)).toHaveLength(2);
    expect(sha(moved.replace(addition, ""))).toBe(expected);
    expect(() => historicalTeamsPresentationSource(moved)).toThrow(error);
  });
  it("rejects missing or duplicated authorized blocks", () => {
    expect(() => historicalTeamsPresentationSource(css.replace(addition, ""))).toThrow(error);
    expect(() => historicalTeamsPresentationSource(css + addition)).toThrow(error);
  });
  it("rejects every single-byte alteration of the authorized block", () => {
    for (let i = 0; i < addition.length; i++) {
      const altered = addition.slice(0, i) + (addition[i] === "x" ? "y" : "x") + addition.slice(i + 1);
      expect(() => historicalTeamsPresentationSource(css.replace(addition, altered)), `byte ${i}`).toThrow(error);
    }
  });
  it("strictly rejects unrelated stylesheet mutations and extra altered blocks", () => {
    for (const mutated of [
      css.replace("padding: 12px;", "padding: 13px;"),
      css + "\n.unapproved { display: none; }\n",
      css + addition.replace("min-height: 44px", "min-height: 45px"),
    ]) {
      expect(mutated).not.toBe(css);
      expect(() => historicalTeamsPresentationSource(mutated)).toThrow(error);
    }
  });
  it("does not project other protected paths", () => {
    const other = "client/src/pages/admin.css";
    expect(historicalAuthoringBytes(other)).toEqual(readFileSync(other));
  });
});

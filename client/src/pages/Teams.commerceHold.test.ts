import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync(new URL("./Teams.tsx", import.meta.url), "utf8");

describe("Teams commercial launch", () => {
  it("offers annual and Flex checkout flows with the approved licence terms", () => {
    expect(source).toContain("Teams Annual");
    expect(source).toContain("Teams Flex");
    expect(source).toContain("Each operator gets 6 months of access to one course. Combine courses in one order.");
    expect(source).toContain("one named operator");
    expect(source).toContain("createTeamCheckout.mutate");
    expect(source).toContain("FlexOrderBuilder");
  });
});

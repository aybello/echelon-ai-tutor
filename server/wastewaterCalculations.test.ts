import { nyTreatmentExtra } from "./wastewaterCourses/nyTreatmentExtra";
import { nyActivatedExtra } from "./wastewaterCourses/nyActivatedExtra";
import { nyNonactivatedExtra } from "./wastewaterCourses/nyNonactivatedExtra";
import { nyCollectionExtra } from "./wastewaterCourses/nyCollectionExtra";
import { describe, expect, it } from "vitest";
import { curricula } from "./wastewaterCourses/banks";

// Keep decimals as exact fractions until the final, displayed rounding step.
// Grammar: sums of products of decimal literals or parenthesized sums.
type Fraction = [bigint, bigint];
function calculate(expression: string, places: number): bigint {
  const tokens = expression.match(/\d+(?:\.\d+)?|\.\d+|\S/g) ?? [];
  let pos = 0;
  const invalid = () => new Error("Invalid calculation: " + expression);
  function factor(): Fraction {
    const token = tokens[pos++];
    if (token === "(") {
      const value = sum();
      if (tokens[pos++] !== ")") throw invalid();
      return value;
    }
    if (token === "-") {
      const [n, d] = factor();
      return [-n, d];
    }
    if (!token || !/\d$/.test(token)) throw invalid();
    const [whole, decimals = ""] = token.split(".");
    return [BigInt(whole + decimals), 10n ** BigInt(decimals.length)];
  }
  function product(): Fraction {
    let [n, d] = factor();
    while (tokens[pos] === "*" || tokens[pos] === "/") {
      const divide = tokens[pos++] === "/";
      const [a, b] = factor();
      if (divide && a === 0n) throw invalid();
      n *= divide ? b : a;
      d *= divide ? a : b;
    }
    return [n, d];
  }
  function sum(): Fraction {
    let [n, d] = product();
    while (tokens[pos] === "+" || tokens[pos] === "-") {
      const sign = tokens[pos++] === "+" ? 1n : -1n;
      const [a, b] = product();
      n = n * b + sign * a * d;
      d *= b;
    }
    return [n, d];
  }
  const [n, d] = sum();
  if (pos !== tokens.length) throw invalid();
  const abs = (v: bigint) => v < 0n ? -v : v;
  const rounded = (abs(n) * 10n ** BigInt(places) + abs(d) / 2n) / abs(d);
  return n * d < 0n ? -rounded : rounded;
}

// Walk authored modules once, before the shared core is copied to each state.
const rows = Object.entries(curricula).flatMap(([stream, { core, local }]) =>
  [...core.map(mod => [mod.lesson.area, mod] as const), ...Object.entries(local)]
    .flatMap(([area, mod]) => (["practice", "mock"] as const).flatMap(pool =>
      mod[pool].map((item, index) => ({
        stream, area, pool, index, item, label: [stream, area, pool, index + 1].join("."),
      }))
    ))
);
for (const [name, groups] of Object.entries({ nyTreatmentExtra, nyActivatedExtra, nyNonactivatedExtra, nyCollectionExtra })) {
  groups.forEach((group, i) => group.forEach((item, index) => rows.push({
    stream: name === "nyCollectionExtra" ? "collection" : "treatment", area: name + "-" + i,
    pool: "mock", index, item, label: [name, i, index + 1].join("."),
  })));
}

describe("US wastewater assessment authorship", () => {
  it("respects precedence, rounds once and rejects malformed arithmetic", () => {
    expect(calculate("1 + 2 * (5 - 1) / 3", 2)).toBe(367n);
    expect(calculate("1.005", 2)).toBe(101n);
    for (const bad of ["", "4 / (1 - 1)", "1 +", "2 3", "(7", "x * 8", "1.2.3"]) {
      expect(() => calculate(bad, 2)).toThrow();
    }
  });

  it("recomputes the keyed answer at its printed precision for both pools and streams", () => {
    const covered = new Set<string>();
    for (const { stream, pool, label, item } of rows) {
      const [, answer, , , , , , expression] = item;
      if (expression === undefined) continue;
      covered.add(stream + "." + pool);
      const key = /^(-?(?:\d{1,3}(?:,\d{3})+|\d+))(?:\.(\d+))?(?=\s|%|$)/.exec(answer);
      if (!key) throw new Error(label + " has no numeric key: " + answer);
      const decimals = key[2] ?? "";
      const expected = BigInt(key[1].replaceAll(",", "") + decimals);
      expect.soft(calculate(expression, decimals.length), label + " · " + expression + " → " + answer).toBe(expected);
    }
    expect(covered).toEqual(new Set(["collection.practice", "collection.mock", "treatment.practice", "treatment.mock"]));
  });

  it("keeps practice and reserved prompts distinct, including across state editions", () => {
    const regional = new Set(["CT", "MA", "ME", "RI"]);
    const seen = new Map<string, typeof rows[number]>();
    for (const row of rows) {
      const stem = row.item[0].normalize("NFKC").toLowerCase()
        .replace(/(?<=\d),(?=\d{3}\b)/g, "").replace(/[’']/g, "")
        .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
      const previous = seen.get(stem);
      if (!previous) {
        seen.set(stem, row);
        continue;
      }
      // NEWEA shares three practice and two reserved items across four states.
      const shared = previous.stream === "collection" && row.stream === "collection"
        && previous.area !== row.area && regional.has(previous.area) && regional.has(row.area)
        && previous.pool === row.pool && previous.index === row.index
        && row.index < (row.pool === "practice" ? 3 : 2);
      const message = previous.label + " / " + row.label + " · " + row.item[0];
      expect.soft(shared, message).toBe(true);
      if (shared) expect.soft(row.item, message).toEqual(previous.item);
    }
  });
});

// Keep decimals as exact fractions until the final, displayed rounding step.
// Grammar: sums of products of decimal literals or parenthesized sums.
type Fraction = [bigint, bigint];
export function calculate(expression: string, places: number): bigint {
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

export type AngleUnit = "deg" | "rad";
export const expressionLimit = 160;
function invalid(
  message = "Check the numbers, operators and parentheses."
): never {
  throw new Error(message);
}
function checked(value: number) {
  if (!Number.isFinite(value))
    invalid("Use a smaller number or check the function’s range.");
  return value;
}

// Evaluate the calculator grammar only. Keep full precision for the next step.
export function calculate(
  input: string,
  angle: AngleUnit,
  previous?: number
): number {
  if (input.length > expressionLimit)
    invalid("Shorten the expression before calculating.");
  const text = input
    .replaceAll("×", "*")
    .replaceAll("÷", "/")
    .replaceAll("−", "-");
  let offset = 0;
  const token =
    /\s*(?:(?:\d+\.?\d*|\.\d+)(?:[Ee][+-]?\d+)?|[a-z]+|π|[()+*/^-])/iy;
  function next(): string {
    if (!text.slice(offset).trim()) return "";
    token.lastIndex = offset;
    const hit = token.exec(text);
    if (!hit) invalid("Use numbers, decimal points and calculator keys.");
    offset = token.lastIndex;
    return hit[0].trim().toLowerCase();
  }
  let current = next();
  function consume(value: string) {
    if (current !== value) return false;
    current = next();
    return true;
  }
  function group(): number {
    const value = sum();
    if (!consume(")"))
      invalid(
        "Close each opening parenthesis and include a multiplication sign between factors."
      );
    return value;
  }
  function term(): number {
    if (consume("(")) return group();
    if (consume("π") || consume("pi")) return Math.PI;
    if (consume("ans"))
      return previous === undefined
        ? invalid("Calculate a result before using Ans.")
        : checked(previous);
    const name = current;
    if (!name) invalid();
    current = next();
    if (/^[\d.]/.test(name)) {
      const number = checked(Number(name));
      if (number === 0 && /[1-9]/.test(name.split("e")[0]))
        invalid("Number too small to represent.");
      return number;
    }
    if (!consume("(")) invalid();
    const value = group();
    const scale = angle === "deg" ? Math.PI / 180 : 1;
    switch (name) {
      case "sqrt":
        return value < 0
          ? invalid("Use a nonnegative number inside the square root.")
          : Math.sqrt(value);
      case "ln":
      case "log":
        if (value <= 0) invalid("Logarithms need a positive number.");
        return name === "log" ? Math.log10(value) : Math.log(value);
      case "asin":
      case "acos":
        if (Math.abs(value) > 1) invalid("Enter a value between −1 and 1.");
        return (name === "asin" ? Math.asin(value) : Math.acos(value)) / scale;
      case "atan":
        return Math.atan(value) / scale;
      case "sin":
      case "cos":
      case "tan": {
        const turn = angle === "deg" ? 360 : 2 * Math.PI;
        const quarter = turn / 4;
        // Multiples of π accumulate rounding error, including at the poles.
        // Bound this comparison so small but nonzero arguments stay nonzero.
        const steps = value / quarter;
        if (Math.abs(steps) > 1e9)
          invalid("Reduce the angle to fewer complete turns.");
        const nearest = Math.round(steps);
        if (Math.abs(steps - nearest) <= 2 * Number.EPSILON * Math.abs(steps)) {
          const quadrant = ((nearest % 4) + 4) % 4;
          if (name === "tan" && quadrant % 2 === 1)
            invalid("Tangent is undefined at this angle.");
          if (name === "tan") return 0;
          return (name === "cos" ? [1, 0, -1, 0] : [0, 1, 0, -1])[quadrant];
        }
        return Math[name](angle === "deg" ? (value % turn) * scale : value);
      }
      default:
        return invalid("Choose a function from the keypad.");
    }
  }
  function power(): number {
    if (consume("-")) return -power();
    if (consume("+")) return power();
    const base = term();
    if (!consume("^")) return base;
    const exponent = power();
    if (base === 0 && exponent <= 0) invalid("Zero needs a positive exponent.");
    const result = checked(base ** exponent);
    if (base !== 0 && result === 0) invalid("Result too small to represent.");
    return result;
  }
  function product(): number {
    let result = power();
    while (current === "*" || current === "/") {
      const divide = consume("/");
      if (!divide) consume("*");
      const rhs = power();
      if (divide && rhs === 0)
        invalid("Cannot divide by zero. Change the divisor.");
      const nextValue = checked(divide ? result / rhs : result * rhs);
      if (nextValue === 0 && result !== 0 && rhs !== 0)
        invalid("Result too small to represent.");
      result = nextValue;
    }
    return result;
  }
  function sum(): number {
    let result = product();
    while (current === "+" || current === "-") {
      const subtract = consume("-");
      if (!subtract) consume("+");
      const rhs = product();
      result = checked(subtract ? result - rhs : result + rhs);
    }
    return result;
  }
  const result = sum();
  if (current) invalid("Add an operator or remove extra characters.");
  return result === 0 ? 0 : result;
}

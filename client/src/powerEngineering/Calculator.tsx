import { useId, useLayoutEffect, useRef, useState } from "react";
import { Calculator as Icon } from "lucide-react";
import { calculate, expressionLimit, type AngleUnit } from "./calculation";
import "./calculator.css";

const basic = [
  "(",
  ")",
  "^",
  "÷",
  "7",
  "8",
  "9",
  "×",
  "4",
  "5",
  "6",
  "−",
  "1",
  "2",
  "3",
  "+",
  "0",
  ".",
  "Ans",
  "=",
];
const advanced = [
  "sin",
  "cos",
  "tan",
  "π",
  "asin",
  "acos",
  "atan",
  "sqrt",
  "ln",
  "log",
  "E",
  "^2",
];
const labels: Record<string, string> = {
  "^": "Power",
  "^2": "Square",
  E: "Scientific notation",
  "=": "Calculate",
  "÷": "Divide",
  "×": "Multiply",
  "−": "Subtract",
  "+": "Add",
  "(": "Open parenthesis",
  ")": "Close parenthesis",
  ".": "Decimal point",
  π: "Pi",
  log: "Base ten logarithm",
  ln: "Natural logarithm",
  sqrt: "Square root",
  asin: "Inverse sine",
  acos: "Inverse cosine",
  atan: "Inverse tangent",
  Ans: "Previous result",
};
const display: Record<string, string> = {
  sqrt: "√",
  "^2": "x²",
  asin: "sin⁻¹",
  acos: "cos⁻¹",
  atan: "tan⁻¹",
};

function formatResult(value: number) {
  const rounded = Number(value.toPrecision(12));
  return String(Math.abs(value) >= 1e308 ? value : rounded);
}

// Keep scratch work in memory only. Mount once per learner attempt.
export function Calculator() {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [advancedMode, setAdvancedMode] = useState(false);
  const [angle, setAngle] = useState<AngleUnit>("deg");
  const [expression, setExpression] = useState("");
  const [result, setResult] = useState<number>();
  // Editing an expression keeps its original Ans operand. Starting a new
  // expression binds Ans to the most recent successful result.
  const [operand, setOperand] = useState<number>();
  const last = useRef<number | undefined>(undefined);
  const replacing = useRef(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const cursor = useRef<number | undefined>(undefined);
  const toggle = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (cursor.current != null && open) {
      input.current?.setSelectionRange(cursor.current, cursor.current);
      cursor.current = undefined;
    }
  });
  useLayoutEffect(() => {
    const field = input.current;
    if (!field) return;
    const beforeInput = () => {
      replacing.current =
        field.selectionStart === 0 && field.selectionEnd === field.value.length;
    };
    field.addEventListener("beforeinput", beforeInput);
    return () => field.removeEventListener("beforeinput", beforeInput);
  }, [open]);
  function change(s: string, fresh = false) {
    if (fresh || !/ans/i.test(s) || !/ans/i.test(expression))
      setOperand(last.current);
    setExpression(s);
    setError("");
    setResult(undefined);
  }
  function evaluate() {
    try {
      const value = calculate(expression, angle, operand);
      last.current = value;
      setResult(value);
      cursor.current = expression.length;
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Check the expression.");
      setResult(undefined);
    }
  }
  function key(k: string) {
    if (k === "=") return evaluate();
    const field = input.current;
    if (!field) return;
    let start = field.selectionStart ?? expression.length;
    let end = field.selectionEnd ?? start;
    let fresh = start === 0 && end === expression.length;
    let value = expression;
    let insert = k;
    if (k === "erase") {
      if (start === end) start = Math.max(0, start - 1);
      insert = "";
    } else {
      if (result !== undefined && start === end && end === expression.length) {
        fresh = true;
        value = ["+", "-", "*", "/", "−", "×", "÷", "^", "^2"].includes(k)
          ? "Ans"
          : "";
        start = end = value.length;
      }
      if (advanced.includes(k) && /^[a-z]/.test(k)) insert += "(";
    }
    const next = value.slice(0, start) + insert + value.slice(end);
    if (k !== "erase" && next.length > expressionLimit) {
      setError("Shorten the expression first.");
      return;
    }
    cursor.current = start + insert.length;
    change(next, fresh);
  }
  function close() {
    setOpen(false);
    toggle.current?.focus();
  }
  function pad(keys: string[]) {
    return (
      <div className="pe-grid">
        {keys.map(k => (
          <button
            key={k}
            type="button"
            aria-label={labels[k]}
            className={k === "=" ? "pe-equals" : undefined}
            onClick={() => key(k)}
          >
            {display[k] ?? k}
          </button>
        ))}
      </div>
    );
  }
  return (
    <div
      className="pe-calc"
      onKeyDown={e => {
        if (open && e.key === "Escape") {
          e.stopPropagation();
          close();
        }
      }}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        ref={toggle}
        onClick={() => setOpen(!open)}
      >
        <Icon aria-hidden />
        {open ? "Hide calculator" : "Calculator"}
      </button>
      <section id={id} hidden={!open} aria-label="Practice calculator">
        {open && (
          <>
            <div className="pe-row">
              <button
                type="button"
                aria-pressed={advancedMode}
                onClick={() => setAdvancedMode(!advancedMode)}
              >
                Scientific
              </button>
              {(["deg", "rad"] as const).map(a => (
                <button
                  type="button"
                  key={a}
                  aria-pressed={angle === a}
                  onClick={() => {
                    if (a !== angle) {
                      setAngle(a);
                      change(expression);
                    }
                  }}
                >
                  {a === "deg" ? "Degrees" : "Radians"}
                </button>
              ))}
            </div>
            <div className="pe-readout">
              <label htmlFor={id + "-in"}>Expression</label>
              <input
                id={id + "-in"}
                ref={input}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                aria-invalid={!!error}
                aria-describedby={error ? id + "-error" : undefined}
                value={expression}
                onChange={e => {
                  change(e.target.value, replacing.current);
                  replacing.current = false;
                }}
                onKeyDown={e => {
                  if (
                    e.nativeEvent.isComposing ||
                    e.altKey ||
                    e.ctrlKey ||
                    e.metaKey
                  )
                    return;
                  if (
                    result !== undefined &&
                    /^[0-9.+*/^-]$/.test(e.key) &&
                    e.currentTarget.selectionStart === expression.length
                  ) {
                    e.preventDefault();
                    key(e.key);
                    return;
                  }
                  if (e.key === "Enter" || e.key === "=") {
                    e.preventDefault();
                    e.stopPropagation();
                    evaluate();
                  }
                }}
              />
              {error && (
                <p id={id + "-error"} role="alert">
                  {error}
                </p>
              )}
              <output role="status" aria-label="Result" aria-live="polite">
                {result === undefined ? "" : formatResult(result)}
              </output>
            </div>
            <div className="pe-row">
              <button type="button" onClick={close}>
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  last.current = undefined;
                  change("");
                }}
              >
                Clear all
              </button>
              <button type="button" onClick={() => key("erase")}>
                Delete
              </button>
            </div>
            {advancedMode && pad(advanced)}
            {pad(basic)}
            <small>
              Use × between factors. E enters a power of ten. Ans keeps the
              previous result at full precision.
            </small>
          </>
        )}
      </section>
    </div>
  );
}

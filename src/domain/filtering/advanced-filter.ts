import type { FilterRule } from "./filtering";

export type LogicFilter = {
  expressions: { name: string; expression: string }[];
  result: string;
};
export type GlobalFilterOptions = FilterRule & { field: string; logic?: LogicFilter };
export const maxLogicExpressions = 24;
export const maxLogicExpressionLength = 2000;
export const maxLogicNameLength = 64;

type Value = boolean | number | string;
type Scope = {
  field: (name: string) => string;
  alias: (index: number) => Value;
  invalidNumber: () => void;
};
type Expression = { kind: "boolean" | "number" | "text"; read: (scope: Scope) => Value };
type ErrorCode = "syntax" | "name" | "duplicate" | "reference" | "boolean" | "number" | "limit";
export type LogicFilterError = { code: ErrorCode; row: number | null; reference?: string };
const identifier = /^[\p{L}_][\p{L}\p{M}\p{N}_]*$/u;
const bindingName = /^[\p{L}_][\p{L}\p{M}\p{N}_ ]*$/u;
const canonical = (name: string) => name.trim().normalize("NFC").toLowerCase();
const keywords: Readonly<Record<string, string>> = {
  and: "and",
  or: "or",
  not: "not",
  contains: "contains",
  true: "true",
  false: "false",
  و: "and",
  أو: "or",
  ليس: "not",
  يحتوي: "contains",
};
const keyword = (token: string) =>
  Object.hasOwn(keywords, canonical(token)) ? keywords[canonical(token)] : "";
const comparator = new Set(["=", "==", "!=", "<", ">", "<=", ">=", "contains"]);
const decimalPattern = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?$/;
function readNumber(value: Value) {
  if (typeof value === "number") return value;
  if (typeof value !== "string") return NaN;
  const decimal = value
    .trim()
    .replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) & 15))
    .replace(/٫/g, ".")
    .replace(/−/g, "-");
  return decimalPattern.test(decimal) ? Number(decimal) : NaN;
}

class ExpressionError extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly reference?: string,
  ) {
    super(code);
  }
}
const fail = (code: ErrorCode, reference?: string): never => {
  throw new ExpressionError(code, reference);
};

function parse(source: string, resolve: (name: string) => Expression) {
  if (typeof source !== "string" || source.length > maxLogicExpressionLength) fail("limit");
  const text = source.trim();
  const tokens: string[] = [];
  const tokenPattern =
    /\s*(\{\{[^{}]{1,250}\}\}|"(?:[^"\\]|\\.)*"|(?:[\d٠-٩۰-۹]+(?:[.٫][\d٠-٩۰-۹]+)?|[.٫][\d٠-٩۰-۹]+)(?:[eE][+\-−]?[\d٠-٩۰-۹]+)?|[\p{L}_][\p{L}\p{M}\p{N}_]*|&&|\|\||==|!=|<=|>=|[()!<>=+\-−*/×÷%^])/guy;
  for (let cursor = 0; cursor < text.length; ) {
    tokenPattern.lastIndex = cursor;
    const token = tokenPattern.exec(text);
    if (!token) throw new ExpressionError("syntax");
    if (tokens.length === 256) fail("limit");
    tokens.push(token[1]);
    cursor = tokenPattern.lastIndex;
  }
  let index = 0;
  const next = () => tokens[index] ?? "";
  const bool = (expression: Expression) => {
    if (expression.kind !== "boolean") fail("boolean");
    return expression;
  };
  const atom = (depth: number): Expression => {
    if (depth > 32) fail("limit");
    const token = tokens[index++];
    if (!token) return fail("syntax");
    if (token === "(") {
      const inner = or(depth + 1);
      if (tokens[index++] !== ")") fail("syntax");
      return inner;
    }
    if (token.startsWith("{{")) return resolve(token.slice(2, -2).trim());
    if (token.startsWith('"')) {
      let value: string;
      try {
        value = JSON.parse(token);
      } catch {
        return fail("syntax");
      }
      return { kind: "text", read: () => value };
    }
    const key = keyword(token);
    if (key === "true" || key === "false") return { kind: "boolean", read: () => key === "true" };
    if (identifier.test(token)) {
      if (key) return fail("syntax");
      return resolve(token);
    }
    const value = readNumber(token);
    if (!Number.isFinite(value)) return fail("syntax");
    return { kind: "number", read: () => value };
  };
  const requireNumeric = (value: Expression) => {
    if (value.kind === "boolean") fail("number");
    return value;
  };
  const operation = (left: Expression, op: string, right: Expression): Expression => {
    requireNumeric(left);
    requireNumeric(right);
    return {
      kind: "number",
      read(scope) {
        const a = readNumber(left.read(scope));
        const b = readNumber(right.read(scope));
        if (!Number.isFinite(a) || !Number.isFinite(b)) return NaN;
        switch (op) {
          case "+":
            return a + b;
          case "-":
          case "−":
            return a - b;
          case "*":
          case "×":
            return a * b;
          case "/":
          case "÷":
            return b === 0 ? NaN : a / b;
          case "%":
            return a % b;
          case "^":
            return a ** b;
          default:
            return NaN;
        }
      },
    };
  };
  const unary = (depth: number): Expression => {
    if (depth > 32) fail("limit");
    const op = next();
    if (op === "+" || op === "-" || op === "−") {
      index++;
      const operand = requireNumeric(unary(depth + 1));
      return {
        kind: "number",
        read: (scope) => (op === "+" ? 1 : -1) * readNumber(operand.read(scope)),
      };
    }
    const base = atom(depth);
    if (next() !== "^") return base;
    index++;
    return operation(base, "^", unary(depth + 1));
  };
  const arithmetic = (depth: number, lower: (d: number) => Expression, operators: string[]) => {
    let result = lower(depth);
    while (operators.includes(next())) {
      const op = tokens[index++];
      result = operation(result, op, lower(depth));
    }
    return result;
  };
  const product = (depth: number) => arithmetic(depth, unary, ["*", "×", "/", "÷", "%"]);
  const sum = (depth: number) => arithmetic(depth, product, ["+", "-", "−"]);
  const compare = (depth: number): Expression => {
    const left = sum(depth);
    const op = keyword(next()) || next();
    if (!comparator.has(op)) return left;
    index++;
    const right = sum(depth);
    const equality = op === "=" || op === "==" || op === "!=";
    if (
      (left.kind === "boolean" || right.kind === "boolean") &&
      (!equality || left.kind !== right.kind)
    )
      fail("boolean");
    return {
      kind: "boolean",
      read: (scope) => {
        const a = left.read(scope),
          b = right.read(scope);
        const sa = String(a).normalize("NFC").toLowerCase(),
          sb = String(b).normalize("NFC").toLowerCase();
        if (
          (left.kind === "number" && !Number.isFinite(a)) ||
          (right.kind === "number" && !Number.isFinite(b))
        ) {
          scope.invalidNumber();
          return false;
        }
        if (op === "contains") return sa.includes(sb);
        if (equality && left.kind !== "number" && right.kind !== "number")
          return op === "!=" ? sa !== sb : sa === sb;
        if (!sa.trim() || !sb.trim()) return false;
        const n = Number.isFinite(Number(a)) ? Number(a) : readNumber(a),
          m = Number.isFinite(Number(b)) ? Number(b) : readNumber(b);
        if (!Number.isFinite(n) || !Number.isFinite(m)) return false;
        switch (op) {
          case "!=":
            return n !== m;
          case "=":
          case "==":
            return n === m;
          case ">":
            return n > m;
          case "<":
            return n < m;
          case ">=":
            return n >= m;
          default:
            return n <= m;
        }
      },
    };
  };
  const not = (depth: number): Expression => {
    if (depth > 32) fail("limit");
    if (next() !== "!" && keyword(next()) !== "not") return compare(depth);
    index++;
    const value = bool(not(depth + 1));
    return { kind: "boolean", read: (scope) => !value.read(scope) };
  };
  const join = (
    depth: number,
    lower: (d: number) => Expression,
    key: "and" | "or",
    symbol: string,
  ) => {
    let result = lower(depth);
    while (next() === symbol || keyword(next()) === key) {
      index++;
      const left = bool(result),
        right = bool(lower(depth));
      result = {
        kind: "boolean",
        read:
          key === "and"
            ? (scope) => !!left.read(scope) && !!right.read(scope)
            : (scope) => !!left.read(scope) || !!right.read(scope),
      };
    }
    return result;
  };
  const and = (depth: number) => join(depth, not, "and", "&&");
  const or = (depth: number): Expression => join(depth, and, "or", "||");
  const result = or(0);
  if (index !== tokens.length) fail("syntax");
  return result;
}

/** Compile sequential bindings and a boolean result once; evaluate them in order for each node. */
export function compileLogicFilter(rule: LogicFilter, keys: readonly string[]) {
  let row: number | null = null;
  try {
    if (!Array.isArray(rule?.expressions) || rule.expressions.length > maxLogicExpressions)
      fail("limit");
    const fields = new Map(keys.map((key) => [canonical(key), key]));
    const bindings = new Map<string, { index: number; kind: Expression["kind"] }>();
    const resolve = (name: string): Expression => {
      const key = canonical(name);
      const alias = bindings.get(key);
      if (alias !== undefined)
        return { kind: alias.kind, read: (scope) => scope.alias(alias.index) };
      const field = fields.get(key);
      if (field !== undefined) return { kind: "text", read: (scope) => scope.field(field) };
      return fail("reference", name);
    };
    const compiled = rule.expressions.map((binding, index) => {
      row = index;
      if (!binding || typeof binding.name !== "string") return fail("name");
      const name = canonical(binding.name);
      if (name.length > maxLogicNameLength || !bindingName.test(name) || keyword(name))
        fail("name");
      if (bindings.has(name) || fields.has(name)) fail("duplicate", binding.name);
      const expression = parse(binding.expression, resolve);
      if (expression.kind === "text") fail("boolean");
      bindings.set(name, { index, kind: expression.kind });
      return expression;
    });
    row = null;
    const result = parse(rule.result, resolve);
    if (result.kind !== "boolean") fail("boolean");
    return {
      error: null,
      test(field: Scope["field"]) {
        const values: Value[] = [];
        let invalid = false;
        const scope: Scope = {
          field,
          alias: (index) => (values[index] ??= compiled[index].read(scope)),
          invalidNumber: () => {
            invalid = true;
          },
        };
        return result.read(scope) === true && !invalid;
      },
    };
  } catch (error) {
    const detail: LogicFilterError =
      error instanceof ExpressionError
        ? { code: error.code, row, reference: error.reference }
        : { code: "syntax", row };
    return { error: detail, test: (_field: Scope["field"]) => false };
  }
}

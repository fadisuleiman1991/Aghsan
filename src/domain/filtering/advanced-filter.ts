import {foldSearchText} from "./search-text";
import { canonicalListName, newDuplicateLocalizedListName } from "../trees/unique-list-name";
import { validPropertyDate } from "../properties/typed-property-values";
import type { LocalizedLibraryName } from "../library/localized-library-name";
import type { FilterRule } from "./filtering";

export type SavedExpression = { name: string; expression: string; localizedName?:LocalizedLibraryName };
export type LogicFilter = {
  expressions: SavedExpression[];
  result: string;
};
export type GlobalFilterOptions = FilterRule & { field: string; logic?: LogicFilter; smart?:boolean };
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
export const canonicalLogicName = canonicalListName;
const namedExpressions=(items:readonly SavedExpression[])=>{
  const counts=new Map<string,number>();
  return items.map(item=>{
    const alias=canonicalLogicName(item.name),count=counts.get(alias)??0;
    counts.set(alias,count+1);
    return {id:JSON.stringify([alias,count]),name:item.name,localizedName:item.localizedName};
  });
};
/** Logic aliases retain their source name because it is their reference identity.
 * Check new names and every effective translated display label without
 * rewriting any existing alias or allowing a field key to be shadowed. */
export function logicExpressionNameConflict(items:readonly SavedExpression[],fields:readonly string[],candidate:SavedExpression,index:number):"field"|"duplicate"|undefined {
  const name=candidate.name.trim();
  if(!name)return;
  if(fields.some(field=>canonicalLogicName(field)===canonicalLogicName(name)))return "field";
  const before=namedExpressions(items);
  const next=index<0?[...items,candidate]:items.map((item,i)=>i===index?candidate:item);
  if(newDuplicateLocalizedListName(namedExpressions(next),before))return "duplicate";
}
/** Migrating names from a legacy self-contained view must not introduce new
 * ambiguity in the saved expression library. */
export function logicExpressionLibraryConflict(next:readonly SavedExpression[],prior:readonly SavedExpression[]):boolean {
  return !!newDuplicateLocalizedListName(namedExpressions(next),namedExpressions(prior));
}
const keywords: Readonly<Record<string, string>> = {
  and: "and",
  or: "or",
  not: "not",
  contains: "contains",
  true: "true",
  false: "false",
  // Legacy Arabic spelling remains parseable for existing saved expressions.
  // The help and examples expose only the canonical English keywords.
  و: "and",
  أو: "or",
  ليس: "not",
  يحتوي: "contains",
};
const keyword = (token: string) =>
  Object.hasOwn(keywords, canonicalLogicName(token)) ? keywords[canonicalLogicName(token)] : "";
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

export function logicTokens(source: string) {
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
  return tokens;
}
function parse(source: string, resolve: (name: string) => Expression) {
  const tokens=logicTokens(source);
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
        const sa = foldSearchText(String(a)),
          sb = foldSearchText(String(b));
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
        // Civil ISO calendar strings can be compared without converting them
        // to timestamps. Date-only bounds include the whole calendar day.
        if (!equality && typeof a === "string" && typeof b === "string" &&
            validPropertyDate(a) && validPropertyDate(b)) {
          const value = a.length === 10 ? a + "T00:00" : a;
          const bound = b.length === 10
            ? b + (op === ">" || op === "<=" ? "T23:59" : "T00:00")
            : b;
          switch (op) {
            case ">": return value > bound;
            case ">=": return value >= bound;
            case "<": return value < bound;
            case "<=": return value <= bound;
          }
        }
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
    const fields = new Map(keys.map((key) => [canonicalLogicName(key), key]));
    const bindings = new Map<string, { index: number; kind: Expression["kind"] }>();
    const resolve = (name: string): Expression => {
      const key = canonicalLogicName(name);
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
      const name = canonicalLogicName(binding.name);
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
    function evaluate(field: Scope["field"], read:(scope:Scope)=>Value){
      const values: Value[] = [];
      let invalid=false;
      const scope:Scope={field,alias:index=>(values[index]??=compiled[index].read(scope)),invalidNumber:()=>{invalid=true;}};
      const value=read(scope);
      return invalid||(typeof value==="number"&&!Number.isFinite(value))?undefined:value;
    }
    return {
      error:null,
      test(field:Scope["field"]){return evaluate(field,scope=>result.read(scope))===true;},
      bindingKind(name:string){return bindings.get(canonicalLogicName(name))?.kind;},
      readBinding(name:string,field:Scope["field"]){const binding=bindings.get(canonicalLogicName(name));return binding?evaluate(field,scope=>scope.alias(binding.index)):undefined;},
    };
  } catch (error) {
    const detail: LogicFilterError =
      error instanceof ExpressionError
        ? { code: error.code, row, reference: error.reference }
        : { code: "syntax", row };
    return { error: detail, test: (_field: Scope["field"]) => false };
  }
}

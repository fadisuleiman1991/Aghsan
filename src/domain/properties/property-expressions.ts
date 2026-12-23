import { messages } from "../../shared/i18n/translations";
// A small bounded expression language. No JavaScript, eval, function calls or object access.
type Expr =
  | { kind: "value"; value: string | number }
  | { kind: "ref"; key: string }
  | { kind: "binary"; op: string; left: Expr; right: Expr }
  | { kind: "unary"; op: string; value: Expr };
export function parsePropertyExpression(source: string) {
  if (!source.trim() || source.length > 2000) throw Error(messages.invalidDefaultValueExpression);
  const tokens: string[] = [];
  const re =
    /\s*(\{\{[^{}]{1,250}\}\}|(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|"(?:[^"\\]|\\.)*"|[()+\-*/%])/gy;
  let position = 0;
  while (position < source.trimEnd().length) {
    re.lastIndex = position;
    const match = re.exec(source);
    if (!match || tokens.length >= 500) throw Error(messages.invalidDefaultValueExpression);
    tokens.push(match[1]);
    position = re.lastIndex;
  }
  let index = 0;
  const references = new Set<string>();
  function read(min = 0, depth = 0): Expr {
    if (depth > 40) throw Error(messages.invalidDefaultValueExpression);
    const token = tokens[index++];
    let left: Expr;
    if (token === "(") {
      left = read(0, depth + 1);
      if (tokens[index++] !== ")") throw Error(messages.invalidDefaultValueExpression);
    } else if (token === "+" || token === "-")
      left = { kind: "unary", op: token, value: read(3, depth + 1) };
    else if (token?.startsWith("{{")) {
      const key = token.slice(2, -2).trim();
      references.add(key);
      left = { kind: "ref", key };
    } else if (token?.startsWith('"')) {
      try { left = { kind: "value", value: JSON.parse(token) }; }
      catch { throw Error(messages.invalidDefaultValueExpression); }
    }
    else if (token !== undefined && Number.isFinite(Number(token)))
      left = { kind: "value", value: Number(token) };
    else throw Error(messages.invalidDefaultValueExpression);
    while (index < tokens.length) {
      const op = tokens[index],
        priority = op === "+" || op === "-" ? 1 : ["*", "/", "%"].includes(op) ? 2 : 0;
      if (!priority || priority < min) break;
      index++;
      left = { kind: "binary", op, left, right: read(priority + 1, depth + 1) };
    }
    return left;
  }
  const expression = read();
  if (index !== tokens.length) throw Error(messages.invalidDefaultValueExpression);
  function evaluate(resolve: (key: string) => string | number) {
    const number = (v: string | number) => {
      const n = Number(v);
      if (!Number.isFinite(n)) throw Error(messages.theExpressionResultDoesNotMatchThe);
      return n;
    };
    const visit = (e: Expr): string | number => {
      if (e.kind === "value") return e.value;
      if (e.kind === "ref") return resolve(e.key);
      if (e.kind === "unary")
        return e.op === "-" ? -number(visit(e.value)) : number(visit(e.value));
      const a = visit(e.left),
        b = visit(e.right);
      const result =
        e.op === "+"
          ? typeof a === "number" && typeof b === "number"
            ? a + b
            : String(a) + String(b)
          : e.op === "-"
            ? number(a) - number(b)
            : e.op === "*"
              ? number(a) * number(b)
              : e.op === "/"
                ? number(a) / number(b)
                : number(a) % number(b);
      if ((typeof result === "number" && !Number.isFinite(result)) || String(result).length > 10000)
        throw Error(messages.theExpressionResultDoesNotMatchThe);
      return result;
    };
    return String(visit(expression));
  }
  function assertNumeric(isNumericReference: (key: string) => boolean) {
    function visit(e: Expr): void {
      if (e.kind === "value") {
        if (typeof e.value !== "number") throw Error(messages.numericPropertyExpressionOnly);
      } else if (e.kind === "ref") {
        if (!isNumericReference(e.key)) throw Error(messages.numericPropertyExpressionOnly);
      } else if (e.kind === "unary") visit(e.value);
      else { visit(e.left); visit(e.right); }
    }
    visit(expression);
  }
  return { references: [...references], evaluate, assertNumeric };
}

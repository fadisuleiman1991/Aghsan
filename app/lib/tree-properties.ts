import {
  createDefaultResolver,
  validatePropertyDefaults,
} from "./property-defaults";
import type { Node, Property } from "./model";
export type PropertyType = "text" | "number" | "select" | "tree";
export type PropertyDefinition = {
  id: string;
  name: string;
  type: PropertyType;
  options: string[];
  children: PropertyDefinition[];
  defaultMode?: "constant" | "expression";
  defaultValue?: string;
  readOnly?: boolean;
  translatable?: boolean;
};
export function validateDefinitions(input: unknown): PropertyDefinition[] {
  const ids = new Set<string>();
  function level(value: unknown, depth = 0): PropertyDefinition[] {
    if (!Array.isArray(value) || value.length > 100 || depth > 12)
      throw Error("تعريف الخصائص غير صالح.");
    const names = new Set<string>();
    return value.map((v: any) => {
      if (
        !v ||
        typeof v.id !== "string" ||
        !v.id ||
        v.id.length > 100 ||
        ids.has(v.id) ||
        typeof v.name !== "string" ||
        !v.name.trim() ||
        v.name.trim().length > 200 ||
        names.has(v.name.trim()) ||
        !["text", "number", "select", "tree"].includes(v.type)
      )
        throw Error("اسم الخاصية ومعرّفها يجب أن يكونا فريدين.");
      ids.add(v.id);
      names.add(v.name.trim());
      let options: string[] = [];
      if (v.type === "select") {
        if (
          !Array.isArray(v.options) ||
          !v.options.length ||
          v.options.length > 500 ||
          v.options.some(
            (s: any) =>
              typeof s !== "string" || !s.trim() || s.trim().length > 200,
          )
        )
          throw Error("حدّد القيم المسموحة للخاصية.");
        options = v.options.map((s: string) => s.trim());
        if (new Set(options).size !== options.length)
          throw Error("القيم المحددة يجب ألا تتكرر.");
      }
      if (v.translatable != null && typeof v.translatable !== "boolean") throw Error("ترجمات غير صالحة.");
      if (
        (v.defaultMode != null &&
          !["none", "constant", "expression"].includes(v.defaultMode)) ||
        (v.readOnly != null && typeof v.readOnly !== "boolean")
      )
        throw Error("تعبير القيمة الافتراضية غير صالح.");
      const configured =
        v.defaultMode === "constant" || v.defaultMode === "expression";
      if (
        configured &&
        (typeof v.defaultValue !== "string" || v.defaultValue.length > 10000)
      )
        throw Error("تعبير القيمة الافتراضية غير صالح.");
      if (v.readOnly && !configured)
        throw Error("حدد قيمة افتراضية للخاصية المقروءة فقط.");
      return {
        ...(configured
          ? {
              defaultMode: v.defaultMode,
              defaultValue: v.defaultValue,
              readOnly: !!v.readOnly,
            }
          : {}),
        ...(v.translatable ? {translatable:true}:{}),
        id: v.id,
        name: v.name.trim(),
        type: v.type,
        options,
        children: v.type === "tree" ? level(v.children || [], depth + 1) : [],
      };
    });
  }
  const result = level(input);
  validatePropertyDefaults(result);
  if (new TextEncoder().encode(JSON.stringify(result)).byteLength > 350000)
    throw Error("تعريف الخصائص أكبر من الحد المسموح.");
  return result;
}
function named(props: Property[]) {
  const counts = new Map<string, number>(),
    used = new Set<string>(),
    reserved = new Set(props.map((p) => p.name.trim() || "خاصية"));
  return props.map((p) => {
    const base = p.name.trim() || "خاصية";
    let i = (counts.get(base) || 0) + 1;
    let name = i === 1 ? base : `${base} (${i})`;
    while (used.has(name) || (i > 1 && reserved.has(name))) {
      i++;
      name = `${base} (${i})`;
    }
    counts.set(base, i);
    used.add(name);
    return { p, name };
  });
}
// Infer only during legacy conversion or import; saved schemas never derive from a node editor.
export function inferDefinitions(nodes: Node[]): PropertyDefinition[] {
  let sequence = 0;
  function level(groups: Property[][]): PropertyDefinition[] {
    const names = new Map<string, Property[]>();
    for (const props of groups)
      for (const { p, name } of named(props)) {
        const list = names.get(name) || [];
        list.push(p);
        names.set(name, list);
      }
    return [...names].map(
      ([name, props]) =>
        ({
          id: "legacy-" + sequence++,
          name,
          type: props.some((p) => p.children.length) ? "tree" : "text",
          options: [],
          children: level(props.map((p) => p.children)),
        }) as PropertyDefinition,
    );
  }
  return validateDefinitions(level(nodes.map((n) => n.props)));
}
export function normalizeProperties(
  nodes: Node[],
  definitions: PropertyDefinition[],
): Node[] {
  function level(props: Property[], defs: PropertyDefinition[]): Property[] {
    const used = new Set<string>();
    return named(props).map(({ p, name }) => {
      const d =
        defs.find((d) => d.id === p.id) || defs.find((d) => d.name === name);
      if (!d || used.has(d.id))
        throw Error("أضف تعريف الخاصية من إعدادات الشجرة أولًا.");
      used.add(d.id);
      const value = p.value;
      if (
        d.type === "number" &&
        value.trim() !== "" &&
        !Number.isFinite(Number(value))
      )
        throw Error("قيمة الخاصية الرقمية غير صالحة.");
      if (d.type === "select" && value !== "" && !d.options.includes(value))
        throw Error("القيمة ليست ضمن القيم المسموحة للخاصية.");
      if (d.type !== "tree" && p.children.length)
        throw Error("الخصائص الفرعية تتطلب النوع الشجري.");
      return {
        id: d.id,
        name: d.name,
        value,
        ...(d.translatable && p.translations ? {translations:p.translations}:{}),
        children: d.type === "tree" ? level(p.children, d.children) : [],
      };
    });
  }
  const fill = createDefaultResolver(definitions);
  return nodes.map((n) => {
    const node = fill(n);
    return { ...node, props: level(node.props, definitions) };
  });
}
export function resolveProperties(record: any, nodes: Node[]) {
  const definitions =
    record.property_schema == null
      ? inferDefinitions(nodes)
      : validateDefinitions(
          typeof record.property_schema === "string"
            ? JSON.parse(record.property_schema)
            : record.property_schema,
        );
  return {
    nodes: normalizeProperties(nodes, definitions),
    propertyDefinitions: definitions,
  };
}
export function definitionColumns(
  definitions: PropertyDefinition[],
  prefix = "",
): { definition: PropertyDefinition; label: string; key: string }[] {
  return definitions.flatMap((d) => {
    const label = prefix ? prefix + " / " + d.name : d.name;
    return [
      { definition: d, label, key: "p:" + d.id },
      ...definitionColumns(d.children, label),
    ];
  });
}
export function propertyValue(props: Property[], id: string): string {
  for (const p of props) {
    if (p.id === id) return p.value;
    const child = propertyValue(p.children, id);
    if (child !== "") return child;
  }
  return "";
}
// A schema edit can rename/reorder definitions without changing their stable values.
// Dropped fields are removed only by an explicit, undoable schema edit in the client.
export function projectProperties(
  nodes: Node[],
  definitions: PropertyDefinition[],
): Node[] {
  const ids = new Map<string, PropertyDefinition>();
  for (const { definition } of definitionColumns(definitions))
    ids.set(definition.id, definition);
  const project = (props: Property[]): Property[] =>
    props.flatMap((p) => {
      const d = ids.get(p.id);
      return d
        ? [
            {
              ...p,
              name: d.name,
              children: d.type === "tree" ? project(p.children) : [],
            },
          ]
        : [];
    });
  return nodes.map((n) => ({ ...n, props: project(n.props) }));
}
// Copy/transfer branches: reconcile property identity and reject conflicting typed definitions.
export function mergePropertySchemas(
  destination: PropertyDefinition[],
  source: PropertyDefinition[],
  nodes: Node[],
) {
  const merged = structuredClone(destination),
    mapping = new Map<string, string>();
  const pairs: {
    source: PropertyDefinition;
    dest: PropertyDefinition;
    added: boolean;
  }[] = [];
  function merge(dest: PropertyDefinition[], src: PropertyDefinition[]) {
    for (const s of src) {
      let d = dest.find((d) => d.name === s.name);
      const added = !d;
      if (d) {
        if (
          d.type !== s.type ||
          (s.type === "select" &&
            s.options.some((o) => !d!.options.includes(o)))
        )
          throw Error("تعريفات الخصائص بين الشجرتين غير متوافقة.");
      } else {
        d = { ...structuredClone(s), id: crypto.randomUUID(), children: [] };
        dest.push(d);
      }
      mapping.set(s.id, d.id);
      pairs.push({ source: s, dest: d, added });
      merge(d.children, s.children);
    }
  }
  merge(merged, source);
  for (const { source: s, dest: d, added } of pairs) {
    const expression =
      s.defaultMode === "expression"
        ? (s.defaultValue || "").replace(
            /\{\{\s*p:([^{}]+?)\s*\}\}/g,
            (_, id) => "{{p:" + (mapping.get(id) || id) + "}}",
          )
        : s.defaultValue;
    if (added && s.defaultMode) d.defaultValue = expression;
    if (
      !added &&
      (d.defaultMode !== s.defaultMode ||
        !!d.readOnly !== !!s.readOnly ||
        (d.defaultValue || "") !== (expression || ""))
    )
      throw Error("تعريفات الخصائص بين الشجرتين غير متوافقة.");
  }
  const remap = (props: Property[]): Property[] =>
    props.map((p) => ({
      ...p,
      id: mapping.get(p.id) || p.id,
      children: remap(p.children),
    }));
  return {
    propertyDefinitions: validateDefinitions(merged),
    nodes: normalizeProperties(
      nodes.map((n) => ({ ...n, props: remap(n.props) })),
      merged,
    ),
  };
}

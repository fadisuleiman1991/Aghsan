import {emptyPropertyLink,validPropertyLink} from "./link-property-value";
import {populatedPropertyValues} from "./multiple-property-values";
import { validPropertyDate,validPropertyFile } from "./typed-property-values";
import { propertyApplies } from "./property-applicability";
import { messages } from "../../shared/i18n/translations";
import type { Node, Property } from "../trees/model";
import type { PropertyDefinition } from "./tree-properties";
import { parsePropertyExpression } from "./property-expressions";
import { supportsPropertyExpression } from "./property-types";
const general = new Set(["name", "description", "color", "image", "kind"]);
function indexDefinitions(definitions: PropertyDefinition[]) {
  const byId = new Map<string, PropertyDefinition>(),
    byName = new Map<string, PropertyDefinition[]>();
  function walk(defs: PropertyDefinition[], prefix = "") {
    for (const d of defs) {
      byId.set(d.id, d);
      for (const key of new Set([d.name, prefix ? prefix + " / " + d.name : d.name]))
        byName.set(key, [...(byName.get(key) || []), d]);
      walk(d.children, prefix ? prefix + " / " + d.name : d.name);
    }
  }
  walk(definitions);
  const resolve = (key: string) => {
    if (general.has(key)) return null;
    const matches = key.startsWith("p:")
      ? [byId.get(key.slice(2))].filter(Boolean)
      : byName.get(key) || [];
    if (matches.length !== 1) throw Error(messages.aPropertyReferenceIsMissingOrAmbiguous);
    return matches[0]!;
  };
  return { byId, resolve };
}
// Stored legacy formulas remain readable; on editing, only the unchanged
// existing formula and unchanged referenced field types may retain old behavior.
export function validatePropertyDefaults(definitions: PropertyDefinition[], legacy?: true | PropertyDefinition[]) {
  const prior = Array.isArray(legacy) ? indexDefinitions(legacy) : undefined;
  const { byId, resolve } = indexDefinitions(definitions),
    edges = new Map<string, string[]>();
  for (const d of byId.values()) {
    if (d.defaultMode === "constant") validateValue(d, d.defaultValue || "");
    if (d.defaultMode === "expression") {
      const parsed = parsePropertyExpression(d.defaultValue || "");
      const refs = parsed.references.map((key) => ({ key, definition: resolve(key) }));
      if (refs.some(({definition}) => definition?.type === "heading")) throw Error(messages.propertyCategoryCannotHaveValue);
      if(refs.some(({definition})=>definition?.multiple))throw Error(messages.multiplePropertyExpressionReference);
      const previous = prior?.byId.get(d.id);
      const grandfathered = legacy === true || (
        previous?.type === d.type && previous.defaultMode === "expression" &&
        previous.defaultValue === d.defaultValue && refs.every(({key, definition}) => {
          try {
            const old = prior!.resolve(key);
            return old?.id === definition?.id && old?.type === definition?.type;
          } catch { return false; }
        })
      );
      if (!grandfathered) {
        if (!supportsPropertyExpression(d.type)) throw Error(messages.unsupportedPropertyExpressionType);
        if (d.type === "number") parsed.assertNumeric(key => resolve(key)?.type === "number");
      }
      edges.set(d.id, refs.map(({definition}) => definition?.id).filter((k): k is string => !!k));
    }
  }
  const active = new Set<string>(),
    done = new Set<string>();
  function visit(id: string) {
    if (done.has(id)) return;
    if (active.has(id)) throw Error(messages.propertyExpressionsContainADependencyCycle);
    active.add(id);
    for (const next of edges.get(id) || []) visit(next);
    active.delete(id);
    done.add(id);
  }
  for (const id of edges.keys()) visit(id);
}
function validateValue(d: PropertyDefinition, value: string) {
  if (d.type === "link" && !validPropertyLink(value)) throw Error(messages.linkPropertyInvalid);
  if (
    value.length > 10000 ||
    (d.type === "date" && !validPropertyDate(value)) ||
    (d.type === "file" && !validPropertyFile(value)) ||
    (d.type === "number" && value !== "" && !Number.isFinite(Number(value))) ||
    (d.type === "select" && value !== "" && !d.options.includes(value))
  )
    throw Error(messages.theExpressionResultDoesNotMatchThe);
}
export function createDefaultResolver(definitions: PropertyDefinition[]) {
  const { byId, resolve } = indexDefinitions(definitions);
  const parsed = new Map(
    [...byId.values()]
      .filter((d) => d.defaultMode === "expression")
      .map((d) => [d.id, parsePropertyExpression(d.defaultValue || "")]),
  );
  const scopes = new Map<string, PropertyDefinition[]>();
  function indexScopes(defs: PropertyDefinition[], parents: PropertyDefinition[] = []) {
    for (const def of defs) {
      const current = def.levelIds ? [...parents, def] : parents;
      scopes.set(def.id, current);
      indexScopes(def.children, current);
    }
  }
  indexScopes(definitions);
  function childValue(props: Property[], id: string): string | undefined {
    for (const p of props) {
      if (p.id === id) return p.value;
      const nested = childValue(p.children, id);
      if (nested !== undefined) return nested;
    }
  }
  function manualNumber(p: Property) {
    const raw = p.manualValue ?? p.value;
    return Number.isFinite(Number(raw)) ? raw : "";
  }
  return (node: Node, childNodes: Node[] = []): Node => {
    if (node.shortcutTo) return node;
    const existing = new Map<string, Property>();
    const applicable = new Set<string>();
    function visit(defs: PropertyDefinition[]) {
      for (const d of defs)
        if (propertyApplies(d, node)) {
          applicable.add(d.id);
          visit(d.children);
        }
    }
    visit(definitions);
    function collect(props: Property[], defs: PropertyDefinition[]) {
      for (const p of props) {
        const d = defs.find((d) => d.id === p.id) || defs.find((d) => d.name === p.name);
        if (d) {
          existing.set(d.id, p);
          collect(p.children, d.children);
        }
      }
    }
    collect(node.props, definitions);
    const cache = new Map<string, string>(),
      active = new Set<string>();
    function value(d: PropertyDefinition): string {
      if (!applicable.has(d.id)) return "";
      if (cache.has(d.id)) return cache.get(d.id)!;
      if (active.has(d.id)) throw Error(messages.propertyExpressionsContainADependencyCycle);
      active.add(d.id);
      const stored = existing.get(d.id);
      if (d.type === "heading" && (populatedPropertyValues(stored).length || stored?.value || stored?.manualValue !== undefined || Object.keys(stored?.translations ?? {}).length))
        throw Error(messages.propertyCategoryCannotHaveValue);
      let result = stored?.value || "";
      if (d.defaultMode === "childrenSum")
        result = childNodes.length
          ? String(
              childNodes.reduce(
                (sum, child) =>
                  sum +
                  (!child.shortcutTo &&
                  scopes.get(d.id)?.every((def) => propertyApplies(def, child))
                    ? Number(childValue(child.props, d.id) || 0)
                    : 0),
                0,
              ),
            )
          : (stored?.manualValue ?? result);
      else if (d.defaultMode && (d.readOnly || !stored))
        result =
          d.defaultMode === "constant"
            ? d.defaultValue || ""
            : parsed.get(d.id)!.evaluate((key) => {
                const ref = resolve(key);
                return ref
                  ? ref.type === "number"
                    ? Number(value(ref) || 0)
                    : value(ref)
                  : String(node[key as keyof Node] ?? "");
              });
      if(d.type==="link"&&stored?.values===undefined&&emptyPropertyLink(result))result="";
      validateValue(d, result);
      active.delete(d.id);
      cache.set(d.id, result);
      return result;
    }
    function fill(defs: PropertyDefinition[], props: Property[]): Property[] {
      const result = props.map((p) => {
        const d = defs.find((d) => d.id === p.id) || defs.find((d) => d.name === p.name);
        return d && applicable.has(d.id)
          ? {
              ...p,
              value: value(d),
              manualValue:
                d.defaultMode === "childrenSum" && childNodes.length ? manualNumber(p) : undefined,
              children: fill(d.children, p.children),
            }
          : p;
      });
      for (const d of defs)
        if (applicable.has(d.id) && !existing.has(d.id)) {
          const children = fill(d.children, []);
          if (d.defaultMode || children.length)
            result.push({
              id: d.id,
              name: d.name,
              value: value(d),
              ...(d.defaultMode === "childrenSum" && childNodes.length ? { manualValue: "" } : {}),
              children,
            });
        }
      return result;
    }
    return { ...node, props: fill(definitions, node.props) };
  };
}

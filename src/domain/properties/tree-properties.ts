import {emptyPropertyLink,validPropertyLink} from "./link-property-value";
import { normalizeRichValues } from "../trees/rich-text";
import {populatedPropertyValues,validatePropertyValueList,duplicatePropertyValueIndices,repairExistingMultipleValues} from "./multiple-property-values";
import { validPropertyDate,validPropertyFile } from "./typed-property-values";
import { validNodeLevelId } from "../trees/node-levels";
import {
  validateTreeTextTranslations,
  type TreeTextTranslation,
} from "../trees/translated-tree-text";
import { findTranslation } from "../trees/manual-data-translations";
import { messages } from "../../shared/i18n/translations";
import { createDefaultResolver, validatePropertyDefaults } from "./property-defaults";
import type { Node, Property } from "../trees/model";
import { canonicalPropertyType, duplicateAllowedValue, hasPropertyOptions, propertyTypes, type PropertyType } from "./property-types";
export type { PropertyType } from "./property-types";
export type PropertyDefinition = {
  id: string;
  name: string;
  type: PropertyType;
  options: string[];
  children: PropertyDefinition[];
  defaultMode?: "constant" | "expression" | "childrenSum";
  defaultValue?: string;
  readOnly?: boolean;
  required?: boolean;
  multiple?: boolean;
  levelIds?: string[];
  translatable?: boolean;
  dataTranslations?: TreeTextTranslation[];
};
export function validateDefinitions(input: unknown, legacy?: true | PropertyDefinition[]): PropertyDefinition[] {
  const ids = new Set<string>();
  function level(value: unknown, depth = 0): PropertyDefinition[] {
    if (!Array.isArray(value) || value.length > 100 || depth > 12)
      throw Error(messages.invalidPropertyDefinitions);
    const names = new Set<string>();
    return value.map((v: any) => {
      const type = canonicalPropertyType(v?.type) as PropertyType;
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
        !(propertyTypes as readonly string[]).includes(type)
      )
        throw Error(messages.propertyNamesAndIdsMustBeUnique);
      ids.add(v.id);
      names.add(v.name.trim());
      let options: string[] = [];
      if (hasPropertyOptions(type)) {
        if (
          !Array.isArray(v.options) ||
          !v.options.length ||
          v.options.length > 500 ||
          v.options.some((s: any) => typeof s !== "string" || !s.trim() || s.trim().length > 200)
        )
          throw Error(messages.specifyThePropertySAllowedValues);
        options = v.options.map((s: string) => s.trim());
        if (duplicateAllowedValue(options) !== undefined)
          throw Error(messages.allowedValuesMustBeUnique);
      }
      if (v.multiple != null && typeof v.multiple !== "boolean") throw Error(messages.invalidMultiplePropertyValues);
      if (v.required != null && typeof v.required !== "boolean")
        throw Error(messages.invalidPropertyDefinitions);
      if (
        v.levelIds != null &&
        (!Array.isArray(v.levelIds) ||
          !v.levelIds.length ||
          v.levelIds.length > 50 ||
          new Set(v.levelIds).size !== v.levelIds.length)
      )
        throw Error(messages.invalidPropertyLevels);
      const levelIds: string[] | undefined = v.levelIds?.map(validNodeLevelId);
      if (v.translatable != null && typeof v.translatable !== "boolean")
        throw Error(messages.invalidTranslations);
      if (
        (v.defaultMode != null &&
          !["none", "constant", "expression", "childrenSum"].includes(v.defaultMode)) ||
        (v.readOnly != null && typeof v.readOnly !== "boolean")
      )
        throw Error(messages.invalidDefaultValueExpression);
      const configured = v.defaultMode === "constant" || v.defaultMode === "expression";
      if (configured && (typeof v.defaultValue !== "string" || v.defaultValue.length > 10000))
        throw Error(messages.invalidDefaultValueExpression);
      const sum = v.defaultMode === "childrenSum";
      if(v.multiple===true&&(type==="heading"||v.readOnly||sum||v.defaultMode==="expression"))
        throw Error(messages.multiplePropertyComputedConflict);

      if (type === "file" && (configured || v.readOnly || v.translatable)) throw Error(messages.filePropertyNoDefault);
      if ((type === "date" || type === "link") && v.translatable) throw Error(messages.invalidTranslations);
      if (sum && type !== "number") throw Error(messages.invalidNumericPropertyValue);
      if (v.readOnly && !configured && !sum) throw Error(messages.setADefaultForTheReadOnly);
      if (type === "heading" && (configured || sum || v.required || v.readOnly || v.translatable || v.options?.length))
        throw Error(messages.propertyCategoryCannotHaveValue);
      return {
        ...(configured
          ? {
              defaultMode: v.defaultMode,
              defaultValue: type === "link" && emptyPropertyLink(v.defaultValue) ? "" : v.defaultValue,
              readOnly: !!v.readOnly,
            }
          : sum
            ? { defaultMode: "childrenSum" as const }
            : {}),
        ...(v.required === true ? { required: true } : {}),
        ...(v.multiple === true ? { multiple: true } : {}),
        ...(levelIds ? { levelIds } : {}),
        ...(v.translatable && !sum ? { translatable: true } : {}),
        ...(v.dataTranslations !== undefined
          ? { dataTranslations: validateTreeTextTranslations(v.dataTranslations) }
          : {}),
        id: v.id,
        name: v.name.trim(),
        type,
        options,
        children: level(v.children || [], depth + 1),
      };
    });
  }
  const result = level(input);
  validatePropertyDefaults(result, legacy);
  if (new TextEncoder().encode(JSON.stringify(result)).byteLength > 350000)
    throw Error(messages.thePropertySchemaExceedsTheSizeLimit);
  return result;
}
function named(props: Property[]) {
  const counts = new Map<string, number>(),
    used = new Set<string>(),
    reserved = new Set(props.map((p) => p.name.trim() || messages.property2));
  return props.map((p) => {
    const base = p.name.trim() || messages.property2;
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
      ([name, props]) => {
        const type = props.some(p => p.children.length) && props.every(p => !populatedPropertyValues(p).length && p.values===undefined && p.manualValue === undefined && !Object.keys(p.translations ?? {}).length) ? "heading" : "text";
        return {id: "legacy-" + sequence++, name, type, options: [], ...(props.some(p=>p.values!==undefined)?{multiple:true}:{}), children: level(props.map(p => p.children))} as PropertyDefinition;
      },
    );
  }
  return validateDefinitions(level(nodes.map((n) => n.props)));
}
export function normalizeProperties(
  nodes: Node[],
  definitions: PropertyDefinition[],
  // A single node draft can use its already-normalized children from the current tree.
  draftChildren?: Node[],
): Node[] {
  function level(props: Property[], defs: PropertyDefinition[]): Property[] {
    const used = new Set<string>();
    return named(props).map(({ p, name }) => {
      const d = defs.find((d) => d.id === p.id) || defs.find((d) => d.name === name);
      if (!d || used.has(d.id)) throw Error(messages.firstDefineThisPropertyInTreeSettings);
      used.add(d.id);
      if(p.values!==undefined)validatePropertyValueList(p.values,p.value);
      const values=populatedPropertyValues(p).filter(v=>d.type!=="link"||!emptyPropertyLink(v));
      if(d.multiple&&duplicatePropertyValueIndices(values,d).length)throw Error(messages.duplicatePropertyValues);
      if(!d.multiple&&values.length>1)throw Error(messages.multiplePropertyCannotDisable);
      const value=d.multiple || p.values!==undefined ? values[0]??"" : d.type==="link"&&emptyPropertyLink(p.value)?"":p.value;
      const check=d.multiple?values:[value];
      for(const entry of check){
        if (d.type === "number" && entry.trim() !== "" && !Number.isFinite(Number(entry)))
          throw Error(messages.invalidNumericPropertyValue);
        if (d.type === "date" && !validPropertyDate(entry)) throw Error(messages.invalidDatePropertyValue);
        if (d.type === "file" && !validPropertyFile(entry)) throw Error(messages.invalidFilePropertyValue);
        if (d.type === "link" && !validPropertyLink(entry)) throw Error(messages.linkPropertyInvalid);
        if (d.type === "select" && entry !== "" && !d.options.includes(entry))
          throw Error(messages.thisValueIsNotOneOfThe);
      }
      if (d.type === "heading" && (value !== "" || p.manualValue !== undefined || Object.keys(p.translations ?? {}).length))
        throw Error(messages.propertyCategoryCannotHaveValue);
      const richText = (d.type==="multiline"||d.type==="text") ? normalizeRichValues(p.richText,check) : undefined;
      return {
        id: d.id,
        name: d.name,
        value,
        ...(d.multiple?{values}:{}),
        ...(richText ? { richText } : {}),
        ...(d.defaultMode === "childrenSum" && p.manualValue !== undefined
          ? { manualValue: p.manualValue }
          : {}),
        ...(d.translatable && p.translations && value===p.value ? { translations: p.translations } : {}),
        children: level(p.children, d.children),
      };
    });
  }
  const fill = createDefaultResolver(definitions);
  function normalize(n: Node, children?: Node[]) {
    const node = fill(n, children);
    return { ...node, props: level(node.props, definitions) };
  }
  if (draftChildren) return nodes.map((n) => normalize(n, draftChildren));
  if (
    !definitionColumns(definitions).some(
      ({ definition }) => definition.defaultMode === "childrenSum",
    )
  )
    return nodes.map((n) => normalize(n));

  // Work from leaves up so a child's effective total is available to its parent.
  // An iterative queue is safe for deep trees and supports imported subtrees.
  const raw = new Map(nodes.map((n) => [n.id, n]));
  const childCounts = new Map<string, number>();
  for (const n of nodes)
    if (n.parentId && raw.has(n.parentId))
      childCounts.set(n.parentId, (childCounts.get(n.parentId) || 0) + 1);
  const queue = nodes.filter((n) => !childCounts.has(n.id));
  const childNodes = new Map<string, Node[]>();
  const result = new Map<string, Node>();
  for (let i = 0; i < queue.length; i++) {
    const n = queue[i],
      effective = normalize(n, childNodes.get(n.id));
    result.set(n.id, effective);
    const parent = n.parentId ? raw.get(n.parentId) : undefined;
    if (!parent) continue;
    const siblings = childNodes.get(parent.id) || [];
    siblings.push(effective);
    childNodes.set(parent.id, siblings);
    const remaining = childCounts.get(parent.id)! - 1;
    childCounts.set(parent.id, remaining);
    if (!remaining) queue.push(parent);
  }
  if (result.size !== nodes.length) throw Error(messages.aTreeCannotContainACycle);
  return nodes.map((n) => result.get(n.id)!);
}
export function resolveProperties(record: any, nodes: Node[]) {
  const definitions =
    record.property_schema == null
      ? inferDefinitions(nodes)
      : validateDefinitions(
          typeof record.property_schema === "string"
            ? JSON.parse(record.property_schema)
            : record.property_schema,
          true, // Stored definitions predate the numeric expression type restriction.
        );
  return {
    nodes: normalizeProperties(repairExistingMultipleValues(nodes,definitions), definitions),
    propertyDefinitions: definitions,
  };
}
export function definitionColumns(
  definitions: PropertyDefinition[],
  prefix = "",
  language?: string,
  parentLevels?: string[],
  includeCategories = false,
): { definition: PropertyDefinition; label: string; key: string }[] {
  return definitions.flatMap((d) => {
    const name = language
      ? findTranslation(d.dataTranslations, d.name, language) || d.name
      : d.name;
    const label = prefix ? prefix + " / " + name : name;
    return [
      ...(d.type === "heading" && !includeCategories ? [] : [{
        definition: !d.levelIds && parentLevels ? { ...d, levelIds: parentLevels } : d,
        label,
        key: "p:" + d.id,
      }]),
      ...definitionColumns(d.children, label, language, d.levelIds ?? parentLevels, includeCategories),
    ];
  });
}
/** Structural definitions participate in validation and value ancestry, but never in value columns. */
export function definitionEntries(definitions: PropertyDefinition[], language?: string) {
  return definitionColumns(definitions, "", language, undefined, true);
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
export function projectProperties(nodes: Node[], definitions: PropertyDefinition[]): Node[] {
  const ids = new Map<string, PropertyDefinition>();
  for (const { definition } of definitionEntries(definitions)) ids.set(definition.id, definition);
  const project = (props: Property[]): Property[] =>
    props.flatMap((p) => {
      const d = ids.get(p.id);
      return d
        ? [
            {
              ...p,
              name: d.name,
              ...(d.defaultMode !== "childrenSum" && p.manualValue !== undefined
                ? { value: p.manualValue, manualValue: undefined }
                : {}),
              children: project(p.children),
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
          !!d.multiple !== !!s.multiple ||
          !!d.required !== !!s.required ||
          JSON.stringify([...(d.levelIds ?? [])].sort()) !==
            JSON.stringify([...(s.levelIds ?? [])].sort()) ||
          (hasPropertyOptions(s.type) && s.options.some((o) => !d!.options.includes(o)))
        )
          throw Error(messages.theTwoTreesHaveIncompatiblePropertyDefinitions);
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
      throw Error(messages.theTwoTreesHaveIncompatiblePropertyDefinitions);
  }
  const remap = (props: Property[]): Property[] =>
    props.map((p) => ({
      ...p,
      id: mapping.get(p.id) || p.id,
      children: remap(p.children),
    }));
  return {
    propertyDefinitions: validateDefinitions(merged, destination),
    propertyMap: mapping,
    nodes: normalizeProperties(
      nodes.map((n) => ({ ...n, props: remap(n.props) })),
      merged,
    ),
  };
}

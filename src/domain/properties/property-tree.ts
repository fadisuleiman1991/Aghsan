import { isMetaTree } from "../meta/meta-tree";
import { librarySummaryLabels, isLibrarySummaryKey, librarySummaryType } from "../meta/library-tree-metadata";
import { messages, catalog, dictionary } from "../../shared/i18n/translations";
import { dataColors } from "../../shared/theme/colors";
import { baseTypes, children, type Node, type Property, type Tree } from "../trees/model";
import { isNodeAuditDateColumn, nodeAuditLabels } from "../trees/node-audit-columns";
import { nodeCountColumnLabels } from "../trees/node-count-columns";
import { quizColumnLabels, quizKindLabel } from "../trees/quiz-columns";
import { quizKinds } from "../trees/quiz";
import { defaultNodeLevels } from "../trees/node-levels";
import { orderedTaskStages, taskStageTitle } from "../trees/task-stages";
import {
  definitionColumns,
  definitionEntries,
  inferDefinitions,
  normalizeProperties,
  validateDefinitions,
  type PropertyDefinition,
} from "./tree-properties";
import { validatePropertyLevels, validateRequiredPropertyChanges } from "./property-applicability";
import { canonicalPropertyType, duplicateAllowedValue, hasPropertyOptions, propertyTypeLabels, propertyTypes } from "./property-types";

// A projection has its own local view/draft identity but never becomes a second
// server tree. The original property IDs are the identities of editable rows.
export const canonicalPropertySourceId = "system-property-schema";
export const typePropertySourcePrefix = "type_schema_";
export const typePropertySourceId = (id: string) => id.startsWith(typePropertySourcePrefix) ? id.slice(typePropertySourcePrefix.length) : null;
export const isTypePropertySource = (tree: Pick<Tree, "id">) => typePropertySourceId(tree.id) !== null;
export type PropertySchemaType = { id: string; name: string; semantics: string; owner?: string; propertyDefinitions?: PropertyDefinition[]; schemaVersion?: number };
/** Type-level definitions are templates. A tree receives its own independent schema at creation. */
export function makeTypePropertySource(type: PropertySchemaType, name: string): Tree {
  const base = baseTypes.some(t => t.id === type.id);
  return {
    id: typePropertySourcePrefix + type.id, owner: base ? "aghsan-system" : type.owner || "aghsan-system", folder: null,
    name, type: type.id, visibility: "private", pending: 0, version: type.schemaVersion ?? 0, updated: 0, nodes: [],
    propertyDefinitions: type.id === "properties" ? propertyTreeDefinitions() : type.propertyDefinitions ?? [],
  };
}
export const propertyTreeBackLabel = (source: Pick<Tree, "id">) =>
  isTypePropertySource(source) ? messages.returnToTreeTypes : source.id === canonicalPropertySourceId ? messages.propertyTreeBack : messages.propertyTreeReturn;
export const generatedPropertySourceIds = new Set([canonicalPropertySourceId, "system-interface", "system-operations", "system-code", "system-tests", "system-permissions", "system-users"]);
export const isLockedPropertySource = (tree: Pick<Tree, "id">) => generatedPropertySourceIds.has(tree.id) || isPropertyTree(tree) || baseTypes.some(t => t.id === typePropertySourceId(tree.id));
export const propertyTreePrefix = "property_tree_";
export function propertyPresentationPreference(values: Record<string, unknown>, key: string) {
  const match = /^tree:property_tree_[a-zA-Z0-9_-]+:(columns|operationsColumns|cardFaces)$/.exec(key);
  return values[key] === undefined && match
    ? values["tree:" + canonicalPropertySourceId + ":" + match[1]]
    : values[key];
}
export const isPropertyTree = (tree?: Pick<Tree, "id"> | null) =>
  !!tree?.id.startsWith(propertyTreePrefix);
export const propertySourceId = (id: string) =>
  id.startsWith(propertyTreePrefix) ? id.slice(propertyTreePrefix.length) : null;
export const propertyGroupIds = ["general", "metadata", "treeType", "custom"] as const;
export type PropertyGroupId = (typeof propertyGroupIds)[number];
const groupNames = [
  messages.tableColumnsGeneral,
  messages.tableColumnsMetadata,
  messages.tableColumnsTreeType,
  messages.tableColumnsCustom,
];
export const propertyMeta = {
  type: "pt-type",
  options: "pt-options",
  defaultMode: "pt-default-mode",
  defaultValue: "pt-default-value",
  required: "pt-required",
  multiple: "pt-multiple",
  readonly: "pt-readonly",
  levels: "pt-levels",
  translatable: "pt-translatable",
} as const;
/** Schema metadata remains visible to users even while presenting operation groups. */
export const propertySchemaColumns = ["p:" + propertyMeta.type, "p:" + propertyMeta.options] as const;
export const propertyViewMeta = {
  tableVisible: "pt-table-visible",
  tablePinned: "pt-table-pinned",
  tableOrder: "pt-table-order",
  gridFront: "pt-grid-front",
  gridFrontName: "pt-grid-front-name",
  gridFrontOrder: "pt-grid-front-order",
  gridBack: "pt-grid-back",
  gridBackName: "pt-grid-back-name",
  gridBackOrder: "pt-grid-back-order",
  slidesFront: "pt-slides-front",
  slidesFrontName: "pt-slides-front-name",
  slidesFrontOrder: "pt-slides-front-order",
  slidesBack: "pt-slides-back",
  slidesBackName: "pt-slides-back-name",
  slidesBackOrder: "pt-slides-back-order",
} as const;
export const propertyViewIds = new Set<string>(Object.values(propertyViewMeta));
// Labels do not depend on tree data. Rendered cells must not rebuild the schema.
export const propertyViewNames: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(propertyViewMeta).map(([key, id]) => [
    id, messages[("propertyView" + key[0].toUpperCase() + key.slice(1)) as keyof typeof messages],
  ]),
);
export const propertyViewBooleanIds = new Set<string>(Object.entries(propertyViewMeta)
  .filter(([key]) => !key.endsWith("Order")).map(([, id]) => id));
export const propertyViewGroupId = "property-view-display";
/** Presentation-only hierarchy; the stored IDs and values remain flat. */
export function propertyPresentationDefinitions(definitions: readonly PropertyDefinition[]): readonly PropertyDefinition[] {
  const view = definitions.filter(d => propertyViewIds.has(d.id));
  if (view.length !== propertyViewIds.size || view.some(d => d.children.length)) return definitions;
  return [...definitions.filter(d => !propertyViewIds.has(d.id)), {
    ...metaDefinition(propertyViewGroupId, messages.showProperties, "heading"),
    children: view,
  }];
}
const propertyLabels = propertyTypes.map(type=>propertyTypeLabels[type]);
const modes = ["constant", "expression", "childrenSum"] as const;
const modeLabels = [
  messages.constantValue,
  messages.defaultValueExpression,
  messages.sumOfChildValues,
];
function variants(source: string, label = source) {
  const entry = Object.hasOwn(dictionary, label) ? dictionary[label] : undefined;
  return {
    source,
    values: entry
      ? { ar: entry.ar, en: entry.en, de: entry.de }
      : { ar: label, en: label, de: label },
  };
}
function metaDefinition(
  id: string,
  name: string,
  type: PropertyDefinition["type"],
  options: string[] = [],
  optionNames: string[] = [],
): PropertyDefinition {
  return {
    id,
    name,
    type,
    options,
    children: [],
    dataTranslations: [
      variants(name),
      ...options.map((option, i) => variants(option, optionNames[i] || option)),
    ],
  };
}
export function propertyTreeDefinitions(): PropertyDefinition[] {
  return [
    metaDefinition(
      propertyMeta.type,
      messages.propertyType,
      "select",
      [...propertyTypes],
      propertyLabels,
    ),
    { ...metaDefinition(propertyMeta.options, messages.propertyAllowedValuesShort, "multiline"), translatable: true },
    metaDefinition(
      propertyMeta.defaultMode,
      messages.defaultFill,
      "select",
      [...modes],
      modeLabels,
    ),
    metaDefinition(propertyMeta.defaultValue, messages.defaultValue, "multiline"),
    metaDefinition(
      propertyMeta.required,
      messages.propertyRequiredValue,
      "select",
      ["yes", "no"],
      [messages.propertyTreeYes, messages.propertyTreeNo],
    ),
    metaDefinition(propertyMeta.multiple,messages.propertyMultipleValues,"select",["yes","no"],[messages.propertyTreeYes,messages.propertyTreeNo]),
    metaDefinition(
      propertyMeta.readonly,
      messages.systemReadOnly,
      "select",
      ["yes", "no"],
      [messages.propertyTreeYes, messages.propertyTreeNo],
    ),
    metaDefinition(propertyMeta.levels, messages.propertyAppliesTo, "multiline"),
    metaDefinition(
      propertyMeta.translatable,
      messages.propertyTreeTranslatable,
      "select",
      ["yes", "no"],
      [messages.propertyTreeYes, messages.propertyTreeNo],
    ),
    ...Object.entries(propertyViewMeta).map(([key, id]) =>
      metaDefinition(
        id,
        propertyViewNames[id],
        key.endsWith("Order") ? "number" : "select",
        key.endsWith("Order") ? [] : ["yes", "no"],
        key.endsWith("Order") ? [] : [messages.propertyTreeYes, messages.propertyTreeNo],
      ),
    ),
  ];
}
export function canonicalPropertySource(): Tree {
  return {
    id: canonicalPropertySourceId, owner: "aghsan-system", folder: null,
    name: messages.treeProperties, localizedName: { source: messages.treeProperties, variants: { ...catalog.treeProperties } }, type: "properties", visibility: "private",
    pending: 0, version: 0, updated: 0, nodes: [], propertyDefinitions: propertyTreeDefinitions(),
  };
}
function propsFor(d: PropertyDefinition): Property[] {
  const values: Record<string, string> = {
    [propertyMeta.type]: String(canonicalPropertyType(d.type)),
    [propertyMeta.options]: d.options.join("\n"),
    [propertyMeta.defaultMode]: d.defaultMode || "",
    [propertyMeta.defaultValue]: d.defaultValue || "",
    [propertyMeta.required]: d.required ? "yes" : "no",
    [propertyMeta.multiple]: d.multiple ? "yes" : "no",
    [propertyMeta.readonly]: d.readOnly ? "yes" : "no",
    [propertyMeta.levels]: d.levelIds?.join("\n") || "",
    [propertyMeta.translatable]: d.translatable ? "yes" : "no",
  };
  return propertyTreeDefinitions().map((def) => ({
    id: def.id,
    name: def.name,
    value: values[def.id] || "",
    children: [],
  }));
}
const general = {
  name: messages.name,
  kind: messages.representation,
  depth: messages.depth,
  nodePosition: messages.nodePosition,
  description: messages.description,
  image: messages.nodeAttachment,
  color: messages.color,
};
const metadata = {
  temporaryLevel: messages.directEntryTemporaryColumn,
  shortcutOriginal: messages.nodeShortcutTarget,
  relationTypeId: messages.relationToParent,
  allowedParentRelationTypeIds: messages.allowedParentRelations,
  allowedChildRelationTypeIds: messages.allowedChildRelations,
  ...nodeCountColumnLabels,
};
function builtInGroups(tree: Tree, semantics: string, audit: boolean) {
  if (isMetaTree(tree)) return [
    general,
    { ...nodeCountColumnLabels, metaTreeId: librarySummaryLabels.metaTreeId, metaOwnerName: librarySummaryLabels.metaOwnerName, metaUpdated: librarySummaryLabels.metaUpdated, metaVersion: librarySummaryLabels.metaVersion },
    {
      metaNodeCount: messages.libraryContentNodeCount, metaVisibility: messages.visibility, metaType: messages.type,
      metaArchived: messages.libraryArchiveColumn,
      metaPermissionGiven: messages.collaborationOutgoing,
      metaPermissionReceived: messages.collabReceivedColumn,
      ...Object.fromEntries(Object.entries(librarySummaryLabels).filter(([key])=> !["metaTreeId","metaOwnerName","metaUpdated","metaVersion"].includes(key))),
    },
    {},
  ];
  const actualMetadata = isLockedPropertySource(tree) && !isTypePropertySource(tree)
    ? Object.fromEntries(Object.entries(metadata).filter(([key]) =>
        key === "shortcutOriginal" ? tree.nodes.some((node) => !!node.shortcutTo)
          : key === "relationTypeId" || key === "allowedParentRelationTypeIds" || key === "allowedChildRelationTypeIds"
            ? !!tree.relationTypes?.length : true))
    : metadata;
  return [
    general,
    { ...actualMetadata, ...(audit || tree.id === canonicalPropertySourceId || isTypePropertySource(tree) ? nodeAuditLabels : {}) },
    semantics === "quiz"
      ? quizColumnLabels
      : semantics === "tasks"
        ? { status: messages.taskStatusLabel, taskAssignee: messages.taskAssigneeColumnLabel }
        : {},
    {},
  ];
}
/** Built-in fields are protected, but their schema still has useful read-only
 * metadata. Enumerate only actual choices from the underlying domain models. */
function builtinPropertyMetadata(tree: Tree, key: string): Property[] {
  const numeric = ["depth", "directChildCount", "descendantCount", "quizPoints", "quizGrade", "quizPassMinimum", "metaNodeCount"].includes(key);
  const multiline = ["description", "quizPrompt", "quizOptions", "quizCorrectExplanation", "quizWrongExplanation"].includes(key);
  const relationOptions = (tree.relationTypes ?? []).map(type => type.label);
  const choices: Record<string, string[]> = {
    kind: (tree.nodeLevels ?? defaultNodeLevels).map(level => level.label || (level.id === "category" ? messages.category : messages.item)),
    temporaryLevel: [messages.directEntryTemporaryStatus, messages.directEntryPermanentStatus],
    status: orderedTaskStages(tree.taskStages).map(stage => taskStageTitle(stage, s=>s)),
    quizKind: quizKinds.map(kind => quizKindLabel(kind, s=>s)),
    metaVisibility: [messages.private, messages.public, messages.awaitingAdministratorApproval],
    metaArchived: [messages.libraryArchived, messages.libraryNotArchived],
    relationTypeId: relationOptions,
    allowedParentRelationTypeIds: relationOptions,
    allowedChildRelationTypeIds: relationOptions,
  };
  const names = choices[key];
  const type = isLibrarySummaryKey(key) ? librarySummaryType(key) : isNodeAuditDateColumn(key) ? "date" : numeric ? "number" : multiline ? "multiline" : names || key === "metaType" ? "select" : "text";
  const props: Property[] = [
    {id:propertyMeta.type,name:messages.propertyType,value:type,children:[]},
  ];
  if (names?.length) {
    const translations = Object.fromEntries(["ar","en","de"].map(language=>[language,names.map(name=>{
      const entry = Object.hasOwn(dictionary,name) ? dictionary[name] : undefined;
      return entry?.[language as "ar"|"en"|"de"] ?? name;
    }).join("\n")]));
    props.push({id:propertyMeta.options,name:messages.propertyAllowedValuesShort,value:names.join("\n"),translations,children:[]});
  }
  if (isLibrarySummaryKey(key) || [...Object.keys(nodeCountColumnLabels), ...Object.keys(nodeAuditLabels), "depth", "nodePosition", "quizGrade", "metaNodeCount"].includes(key))
    props.push({id:propertyMeta.readonly,name:messages.systemReadOnly,value:"yes",children:[]});
  return props;
}
const groupTag = "property-group:";
const builtinTag = "property-builtin:";
export const isProtectedPropertyRow = (n: Node) =>
  n.metaSource?.startsWith(groupTag) || n.metaSource?.startsWith(builtinTag);
export const isPropertyGroup = (n: Node) => n.metaSource?.startsWith(groupTag);
export const propertyRowKey = (n: Node) =>
  isPropertyGroup(n) || n.kind === "category" || n.props.some(p => p.id === propertyMeta.type && canonicalPropertyType(p.value) === "heading")
    ? null
    : n.metaSource?.startsWith(builtinTag)
      ? n.metaSource.slice(builtinTag.length)
      : "p:" + n.id;
export const isCustomPropertyGroup = (n?: Node) => n?.metaSource === groupTag + "custom";
/** A new definition cannot belong to a read-only system field. If the user
 * invokes Add anywhere on a protected row (or on a stale/empty scope), offer
 * the ordinary custom group, or the bare root of a type template. This is
 * only for new nodes; validation of existing/moved definitions stays strict. */
export function propertyCreationParent(nodes: readonly Node[], requested: string | null): string | null {
  const target = requested ? nodes.find(n=>n.id===requested) : undefined;
  if (target && (!isProtectedPropertyRow(target) || isCustomPropertyGroup(target))) return target.id;
  return nodes.find(isCustomPropertyGroup)?.id ?? null;
}

function fixedPrefix(definitions: PropertyDefinition[]) {
  const ids = definitionEntries(definitions).map(({ definition }) => definition.id);
  let prefix = "@properties:";
  while (ids.some((id) => id.startsWith(prefix))) prefix = "_" + prefix;
  return prefix;
}
export function makePropertyTree(
  original: Tree,
  semantics: string,
  canReadAudit: boolean,
  t: (s: string) => string,
): Tree {
  const definitions = original.propertyDefinitions ?? inferDefinitions(original.nodes);
  const prefix = fixedPrefix(definitions);
  const nodes: Node[] = [];
  const node = (
    id: string,
    parentId: string | null,
    kind: Node["kind"],
    name: string,
    order: number,
    extra: Partial<Node> = {},
  ): Node => ({
    id,
    parentId,
    kind,
    name,
    order,
    description: "",
    image: "",
    color: dataColors.properties,
    props: [],
    ...extra,
  });
  const locked = isLockedPropertySource(original);
  function append(defs: PropertyDefinition[], parent: string | null) {
    defs.forEach((d, order) => {
      nodes.push(
        node(d.id, parent, "item", d.name, order, {
          props: propsFor(d),
          ...(locked ? { metaSource: builtinTag + "p:" + d.id } : {}),
          dataTranslations: d.dataTranslations,
        }),
      );
      append(d.children, d.id);
    });
  }
  // An editable type template consists of its definitions alone. It does not
  // contain inherited fields, artificial headings or a "custom" group.
  if (isTypePropertySource(original) && !locked) append(definitions,null);
  else {
    const groups = builtInGroups(original, semantics, canReadAudit);
    propertyGroupIds.forEach((key, i) => {
      if (isTypePropertySource(original) && key !== "treeType") return;
      const group = prefix + "group:" + key;
      nodes.push(
        node(group, null, "category", groupNames[i], i, {
          metaSource: groupTag + key,
          dataTranslations: [variants(groupNames[i])],
        }),
      );
      Object.entries(groups[i]).forEach(([key, label], order) =>
        nodes.push(
          node(prefix + "field:" + key, group, "item", label, order, {
            metaSource: builtinTag + key,
            props: builtinPropertyMetadata(original, key),
            dataTranslations: [variants(label)],
          }),
        ),
      );
      if (key === (locked ? "treeType" : "custom")) {
        if (original.id === canonicalPropertySourceId || typePropertySourceId(original.id) === "properties") {
          const ordinary = definitions.filter(d => !propertyViewIds.has(d.id));
          append(ordinary, group);
          const display = prefix + "group:" + propertyViewGroupId;
          nodes.push(node(display, group, "category", messages.showProperties, ordinary.length, {
            metaSource: groupTag + propertyViewGroupId, dataTranslations: [variants(messages.showProperties)],
          }));
          append(definitions.filter(d => propertyViewIds.has(d.id)), display);
        } else append(definitions, group);
      }
    });
  }
  return {
    id: propertyTreePrefix + original.id,
    owner: original.owner,
    folder: null,
    name: original.id === canonicalPropertySourceId
      ? t(messages.systemPropertiesOfProperties)
      : t(messages.treeProperties) + " · " + (isMetaTree(original) ? t(messages.systemLibraryTree) : original.name),
    type: "properties",
    visibility: "private",
    pending: 0,
    version: original.version,
    updated: original.updated,
    nodes,
    propertyDefinitions: propertyTreeDefinitions(),
  };
}
function equalFixed(a: Node, b: Node) {
  // The actual definition of these rows is fixed; normal view state is not.
  return (
    a.id === b.id &&
    a.parentId === b.parentId &&
    a.kind === b.kind &&
    a.name === b.name &&
    a.metaSource === b.metaSource &&
    a.order === b.order &&
    (!isPropertyGroup(a) || !b.props.length) &&
    a.color === b.color &&
    JSON.stringify(a.dataTranslations) === JSON.stringify(b.dataTranslations) &&
    !b.shortcutTo &&
    JSON.stringify(a.props.filter((p) => !propertyViewIds.has(p.id))) ===
      JSON.stringify(b.props.filter((p) => !propertyViewIds.has(p.id))) &&
    !b.image &&
    !b.description
  );
}
/** Old type drafts had protected semantic groups around editable definitions.
 * Keep actual definition IDs, values and nesting when lifting their roots. */
export function migrateTypeTemplateRows(nodes: Node[]) {
  const group = nodes.find(isCustomPropertyGroup);
  if (!group) return nodes;
  return nodes.filter(n=>!isProtectedPropertyRow(n)).map(n=>n.parentId===group.id?{...n,parentId:null}:n);
}
/** Validate newly entered option lists before they become property-tree rows.
 * An existing invalid recovery draft can still be opened and repaired. */
export function propertyRowDuplicateAllowedValue(node: Node): string | undefined {
  if (isProtectedPropertyRow(node)) return;
  const type = canonicalPropertyType(node.props.find(p=>p.id===propertyMeta.type)?.value);
  if (!hasPropertyOptions(type)) return;
  return duplicateAllowedValue(node.props.find(p=>p.id===propertyMeta.options)?.value ?? "");
}
export function validatePropertyRowOptionChanges(before: readonly Node[], after: readonly Node[]) {
  const prior = new Map(before.map(node=>[node.id,node]));
  const field = (node: Node | undefined,id: string) => node?.props.find(p=>p.id===id)?.value;
  for (const node of after) {
    const old = prior.get(node.id);
    if ((!old || field(old,propertyMeta.type)!==field(node,propertyMeta.type) ||
      field(old,propertyMeta.options)!==field(node,propertyMeta.options)) &&
      propertyRowDuplicateAllowedValue(node)!==undefined)
      throw Error(messages.allowedValuesMustBeUnique);
  }
}
/** Older editable drafts stored explanatory field captions as metadata names.
 * Migrate only the known built-in IDs with their exact old name, preserving
 * values, translations, and all protected-row checks. */
function shortPropertyMetadataCaptions(node: Node): Node {
  let changed = false;
  const props = node.props.map(prop => {
    const name = prop.id === propertyMeta.options && prop.name === messages.allowedValuesOnePerLine
      ? messages.propertyAllowedValuesShort
      : prop.id === propertyMeta.readonly && prop.name === messages.readOnlyValueUpdatesAutomatically
        ? messages.systemReadOnly : prop.name;
    if (name === prop.name) return prop;
    changed = true;
    return { ...prop, name };
  });
  return changed ? { ...node, props } : node;
}
export function preparePropertyRows(before: readonly Node[], after: Node[], rootTemplate = false): Node[] {
  const fixed = before.filter(isProtectedPropertyRow).map(shortPropertyMetadataCaptions);
  after = after.map(shortPropertyMetadataCaptions);
  const byId = new Map(after.map((n) => [n.id, n]));
  for (const n of fixed) {
    const next = byId.get(n.id);
    if (!next || !equalFixed(n, next)) throw Error(messages.propertyTreeFixedRows);
  }
  const group = fixed.find(isCustomPropertyGroup);
  if (!group && !rootTemplate) throw Error(messages.invalidPropertyDefinitions);
  const root = group?.id ?? null;
  const protectedIds = new Set(fixed.map((n) => n.id));
  const normalized = after.map((n) =>
    protectedIds.has(n.id)
      ? n
      : { ...n, kind: "item" as const, levelId: undefined, parentId: n.parentId || root },
  );
  const lookup = new Map(normalized.map((n) => [n.id, n]));
  for (const n of normalized) {
    if (protectedIds.has(n.id)) continue;
    if (n.shortcutTo || n.metaSource || n.image) throw Error(messages.propertyTreeOnlyDefinitions);
    let p = n.parentId,
      seen = new Set<string>();
    while (p !== root) {
      if (!p || seen.has(p) || protectedIds.has(p) || !lookup.has(p))
        throw Error(messages.propertyTreeOnlyDefinitions);
      seen.add(p);
      p = lookup.get(p)!.parentId;
    }
  }
  const typeDef = propertyTreeDefinitions()[0];

  return normalized.map((n) => {
    if (protectedIds.has(n.id)) return n;
    const explicit = n.props.find((p) => p.id === propertyMeta.type);
    const wasCategory = byId.get(n.id)?.kind === "category";
    const type = String(canonicalPropertyType(explicit?.value || (wasCategory ? "heading" : "text")));
    return explicit?.value === type
      ? n
      : {
          ...n,
          props: [
            ...n.props.filter((p) => p.id !== propertyMeta.type),
            { id: typeDef.id, name: typeDef.name, value: type, children: [] },
          ],
        };
  });
}
/** Recovery for generated/fixed schemas stores view edits only. Labels may
 * have changed because the interface language changed between sessions. */
export function restoreLockedPropertyRows(fresh: Tree, stored: Tree): Node[] {
  const prior = new Map(stored.nodes.map((node) => [node.id, node]));
  // Old canonical drafts predate the structural display heading. It carries
  // no values, so restoring the prior field edits is lossless.
  const comparable = fresh.nodes.filter(node =>
    (node.metaSource !== groupTag + propertyViewGroupId &&
     propertyRowKey(node)!=="p:"+propertyMeta.multiple) || prior.has(node.id));
  if (fresh.id !== stored.id || comparable.length !== prior.size ||
      comparable.some((node) => !prior.has(node.id))) {
    throw Error(messages.theOriginalTreeHasChangedRestoreThe);
  }
  const normalized = normalizeProperties(fresh.nodes.map((node) => {
    if (!propertyRowKey(node)) return node;
    const edits = prior.get(node.id)?.props.filter((prop) => propertyViewIds.has(prop.id))??[];
    return {
      ...node,
      props: [...node.props.filter((prop) => !edits.some((edit) => edit.id === prop.id)), ...edits],
    };
  }), fresh.propertyDefinitions ?? propertyTreeDefinitions());
  return preparePropertyRows(fresh.nodes, normalized);
}
export function propertyDefinitionsFromTree(projected: Tree, original: Tree) {
  const previous = new Map(
    definitionEntries(original.propertyDefinitions ?? inferDefinitions(original.nodes)).map(
      ({ definition }) => [definition.id, definition],
    ),
  );
  const baseline = makePropertyTree(original, "content", false, (s) => s);
  // The generated tree's actual group IDs depend only on original definition IDs.
  const group = projected.nodes.find(isCustomPropertyGroup);
  const rootTemplate = isTypePropertySource(original) && !isLockedPropertySource(original);
  if (!rootTemplate && (!group || group.id !== baseline.nodes.find(isCustomPropertyGroup)?.id))
    throw Error(messages.invalidPropertyDefinitions);
  if (rootTemplate) preparePropertyRows([],projected.nodes,true);
  function read(parent: string | null): PropertyDefinition[] {
    return children(projected.nodes, parent).map((n) => {
      if (isProtectedPropertyRow(n) || n.shortcutTo)
        throw Error(messages.propertyTreeOnlyDefinitions);
      const p = (id: string) => n.props.find((v) => v.id === id)?.value ?? "";
      const fields = read(n.id),
        prior = previous.get(n.id),
        type = (
          canonicalPropertyType(p(propertyMeta.type) || (n.kind === "category" ? "heading" : "text"))
        ) as PropertyDefinition["type"];
      const mode = (p(propertyMeta.defaultMode) || undefined) as PropertyDefinition["defaultMode"];
      const lines = (value: string) =>
        value
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean);
      return {
        id: n.id,
        name: n.name,
        type,
        options: hasPropertyOptions(type) ? lines(p(propertyMeta.options)) : [],
        children: fields,
        ...(mode ? { defaultMode: mode, defaultValue: p(propertyMeta.defaultValue) } : {}),
        readOnly: p(propertyMeta.readonly) === "yes",
        required: p(propertyMeta.required) === "yes",
        multiple: p(propertyMeta.multiple) === "yes",
        translatable: p(propertyMeta.translatable) === "yes",
        levelIds: lines(p(propertyMeta.levels)).length ? lines(p(propertyMeta.levels)) : undefined,
        dataTranslations: n.dataTranslations ?? prior?.dataTranslations,
      };
    });
  }
  const definitions = validateDefinitions(read(rootTemplate ? null : group!.id), original.propertyDefinitions);
  validatePropertyLevels(definitions, original.nodeLevels);
  return definitions;
}
/** Rebuild the value hierarchy by stable ID after a definition is moved. A
 * value follows its definition; discarded definitions alone lose values. */
export function applyPropertyTree(original: Tree, projected: Tree): Tree {
  const definitions = propertyDefinitionsFromTree(projected, original);
  const rows = original.nodes.map((n) => {
    const values = new Map<string, Property>();
    const index = (ps: Property[]) =>
      ps.forEach((p) => {
        values.set(p.id, p);
        index(p.children);
      });
    index(n.props);
    function build(defs: PropertyDefinition[]): Property[] {
      return defs.flatMap((d) => {
        const p = values.get(d.id),
          nested = build(d.children);
        if (!p && !nested.length) return [];
        const value =
          p?.manualValue !== undefined && d.defaultMode !== "childrenSum"
            ? p.manualValue
            : (p?.value ?? "");
        return [
          {
            ...p,
            id: d.id,
            name: d.name,
            value,
            children: nested,
            ...(d.defaultMode !== "childrenSum" ? { manualValue: undefined } : {}),
          },
        ];
      });
    }
    return { ...n, props: build(definitions) };
  });
  const own = isMetaTree(original) ? rows.filter(node=>!node.id.startsWith("shared:")) : rows;
  const normalized = normalizeProperties(own, definitions);
  validateRequiredPropertyChanges(normalized, original.nodes, definitions);
  const byId = new Map(normalized.map(node=>[node.id,node]));
  const nodes = rows.map(node => byId.get(node.id) ?? node);
  return { ...original, nodes, propertyDefinitions: definitions };
}

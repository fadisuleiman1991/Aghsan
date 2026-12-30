import {
  libraryName,
  normalizeLocalizedName,
  type LocalizedLibraryName,
} from "../library/localized-library-name";
import { newDuplicateLocalizedListName } from "./unique-list-name";
import type { Node } from "./model";
import { messages as m } from "../../shared/i18n/translations";

export const parentRelationColumn = "relationTypeId";
export const childRelationsColumn = "allowedChildRelationTypeIds";
export const allowedParentRelationsColumn = "allowedParentRelationTypeIds";

export function permitsParentRelation(node: Node, typeId: string, parent?: Node | null) {
  return (
    (!node.allowedParentRelationTypeIds || node.allowedParentRelationTypeIds.includes(typeId)) &&
    (!parent?.allowedChildRelationTypeIds || parent.allowedChildRelationTypeIds.includes(typeId))
  );
}

export function relationCellText(
  node: Node,
  column: string,
  labels: ReadonlyMap<string, string>,
  t: (message: string) => string,
) {
  if (column === parentRelationColumn)
    return node.parentId ? (labels.get(node.relationTypeId ?? "") ?? "") : "";
  if (
    column !== allowedParentRelationsColumn &&
    (column !== childRelationsColumn || node.shortcutTo)
  )
    return "";
  const allowed =
    column === allowedParentRelationsColumn
      ? node.allowedParentRelationTypeIds
      : node.allowedChildRelationTypeIds;
  if (!allowed) return t(m.anyChildRelation);
  return (
    allowed
      .map((id) => labels.get(id))
      .filter(Boolean)
      .join(" · ") || t(m.noTypedChildRelations)
  );
}

export type RelationType = { id: string; label: string; localizedName?: LocalizedLibraryName };
export const relationTypeLabel = (type: RelationType, language: string) =>
  libraryName({ name: type.label, localizedName: type.localizedName }, language);
const relationId = (id: unknown): string => {
  if (typeof id !== "string" || !/^[a-zA-Z0-9_-]{1,60}$/.test(id))
    throw Error(m.invalidRelationType);
  return id;
};
export function relationTypeNameConflict(types:readonly RelationType[] = [], previous:readonly RelationType[] = []) {
  const rows=(list:readonly RelationType[])=>list.map(row=>({id:row.id,name:row.label,localizedName:row.localizedName}));
  return newDuplicateLocalizedListName(rows(types),rows(previous));
}
export function normalizeRelationTypes(value: unknown, previous?:readonly RelationType[]|true): RelationType[] | undefined {
  if (value == null) return;
  if (!Array.isArray(value) || value.length > 50) throw Error(m.invalidRelationType);
  const ids = new Set<string>();
  const rows = value.map((row: unknown) => {
    if (!row || typeof row !== "object" || Array.isArray(row)) throw Error(m.invalidRelationType);
    const { id: raw, label: rawLabel } = row as Record<string, unknown>;
    const id = relationId(raw),
      label = typeof rawLabel === "string" ? rawLabel.trim() : "";
    if (!label || label.length > 100) throw Error(m.invalidRelationType);
    if (ids.has(id)) throw Error(m.duplicateRelationType);
    ids.add(id);
    const localizedName = normalizeLocalizedName(
      (row as Record<string, unknown>).localizedName,
      label,
      100,
    );
    return localizedName ? { id, label, localizedName } : { id, label };
  });
  if(previous!==true && relationTypeNameConflict(rows,previous)) throw Error(m.duplicateRelationType);
  return rows.length ? rows : undefined;
}
export function normalizeNodeRelationFields(
  value: Record<string, unknown>,
): Pick<Node, "relationTypeId" | "allowedChildRelationTypeIds" | "allowedParentRelationTypeIds"> {
  const list = (input: unknown) => {
    if (input == null) return undefined;
    if (!Array.isArray(input) || input.length > 50) throw Error(m.invalidRelationType);
    return [...new Set(input.map(relationId))];
  };
  const child = list(value.allowedChildRelationTypeIds),
    parent = list(value.allowedParentRelationTypeIds);
  return {
    ...(value.relationTypeId == null ? {} : { relationTypeId: relationId(value.relationTypeId) }),
    ...(child !== undefined ? { allowedChildRelationTypeIds: child } : {}),
    ...(parent !== undefined ? { allowedParentRelationTypeIds: parent } : {}),
  };
}
/** The relation checks depend only on this node and its immediate parent. */
export function validateNodeRelation(
  n: Node, parent: Node | undefined, ids: ReadonlySet<string>,
) {
  if (
    n.allowedChildRelationTypeIds?.some((id) => !ids.has(id)) ||
    n.allowedParentRelationTypeIds?.some((id) => !ids.has(id)) ||
    (n.relationTypeId && !ids.has(n.relationTypeId))
  )
    throw Error(m.invalidRelationType);
  if (!n.relationTypeId) return;
  if (!n.parentId) throw Error(m.rootRelationNotAllowed);
  if (!permitsParentRelation(n, n.relationTypeId)) throw Error(m.childRejectsRelation);
  if (
    !parent ||
    (parent.allowedChildRelationTypeIds &&
      !parent.allowedChildRelationTypeIds.includes(n.relationTypeId))
  )
    throw Error(m.parentRejectsRelation);
}
export function validateNodeRelations(nodes: readonly Node[], types?: readonly RelationType[]) {
  if (
    !types?.length &&
    !nodes.some(
      (n) =>
        n.relationTypeId ||
        n.allowedChildRelationTypeIds?.length ||
        n.allowedParentRelationTypeIds?.length,
    )
  )
    return;
  const ids = new Set(types?.map((t) => t.id));
  const byId = new Map(nodes.map((n) => [n.id, n]));
  for (const n of nodes) {
    validateNodeRelation(n, n.parentId ? byId.get(n.parentId) : undefined, ids);
  }
}
export function mergeRelationTypes(destination?: RelationType[], source?: RelationType[]) {
  const byId = new Map(destination?.map((t) => [t.id, t]));
  for (const type of source ?? []) {
    const current = byId.get(type.id);
    if (current && current.label !== type.label) throw Error(m.duplicateRelationType);
    if (!current) byId.set(type.id, type);
  }
  return normalizeRelationTypes([...byId.values()],destination);
}

import type { ObservedFreeChoice } from "../filtering/mixed-choice-values";
import type { FilterType } from "../filtering/filtering";
import { messages } from "../../shared/i18n/translations";
import type { Node } from "./model";
import { librarySummaryKeys, librarySummaryLabels, librarySummaryType, librarySummaryValue } from "../meta/library-tree-metadata";
import {
  allowedParentRelationsColumn,
  childRelationsColumn,
  parentRelationColumn,
  relationCellText,
} from "./node-relations";
import { shortcutOriginalColumn } from "./node-shortcuts";

import { nodeCountColumnLabels, nodeCountColumns } from "./node-count-columns";
import type { NodeCountColumn } from "./node-count-columns";

export const temporaryLevelColumn = "temporaryLevel";

export type PresentationField = {
  type: FilterType;
  options: string[];
  optionLabels?: Record<string, string>;
  freeChoices?: () => readonly ObservedFreeChoice[];
  swatches?: boolean;
};

type Column = {
  key: string;
  label: string;
  text(node: Node): string;
  filterValue?(node: Node): string;
  field?: PresentationField;
  appliesTo?(node: Node): boolean;
};

type ColumnContext = {
  meta: boolean;
  showShortcutOriginal: boolean;
  relationLabels: ReadonlyMap<string, string>;
  typeIds: string[];
  typeNames: ReadonlyMap<string, string>;
  translate(message: string): string;
  originalName(node: Node): string;
  libraryCountValue?(node:Node):number|undefined;
  metadataDates?: Intl.DateTimeFormat;
  countValue?(node: Node, key: NodeCountColumn): string;
  depthValue?(node: Node): string;
  positionValue?(node: Node): string;
};

function select(options: string[], optionLabels: Record<string, string>): PresentationField {
  return { type: "select", options, optionLabels };
}

/**
 * Stable IDs, display strings and unlocalized filter values for archive,
 * relation and shortcut columns. Reading a hidden column is not the same
 * as including it in the current view.
 */
export function presentationMetadataColumns(ctx: ColumnContext) {
  const { translate: t, relationLabels, typeNames } = ctx;
  const visibility = {
    private: t(messages.private),
    public: t(messages.public),
    requestPublic: t(messages.awaitingAdministratorApproval),
  };
  const archive = {
    archived: t(messages.libraryArchived),
    active: t(messages.libraryNotArchived),
  };
  const archiveValue = (node: Node) => (node.metaArchived ? "archived" : "active");
  const original: Column = {
    key: shortcutOriginalColumn,
    label: t(messages.nodeShortcutTarget),
    text: ctx.originalName,
    appliesTo: (node) => !!node.shortcutTo,
  };
  const relations: Column[] = [
    {
      key: parentRelationColumn,
      label: t(messages.relationToParent),
      text: (node) => relationCellText(node, parentRelationColumn, relationLabels, t),
      filterValue: (node) => node.relationTypeId ?? "",
      field: select([...relationLabels.keys()], Object.fromEntries(relationLabels)),
    },
    {
      key: allowedParentRelationsColumn,
      label: t(messages.allowedParentRelations),
      text: (node) => relationCellText(node, allowedParentRelationsColumn, relationLabels, t),
    },
    {
      key: childRelationsColumn,
      label: t(messages.allowedChildRelations),
      text: (node) => relationCellText(node, childRelationsColumn, relationLabels, t),
    },
  ];
  const levelState = {
    temporary: t(messages.directEntryTemporaryStatus),
    permanent: t(messages.directEntryPermanentStatus),
  };
  const levelStateValue = (node: Node) => node.temporaryLevel ? "temporary" : "permanent";
  const temporary: Column = {
    key: temporaryLevelColumn, label: t(messages.directEntryTemporaryColumn),
    text: (node) => levelState[levelStateValue(node)],
    filterValue: levelStateValue, field: select(Object.keys(levelState), levelState),
  };
  const roles = {
    read: t(messages.collaborationRead),
    propose: t(messages.collaborationPropose),
    edit: t(messages.collaborationEdit),
  };
  const permissionText = (values: Node["metaPermissionGiven"]) =>
    values
      ?.map(({ name, role }) => (name ? name + " (" + roles[role] + ")" : roles[role]))
      .join(" · ") || "";
  const meta: Column[] = [
    {
      key: "metaNodeCount",
      label: t(messages.libraryContentNodeCount),
      text: node => String((ctx.libraryCountValue?ctx.libraryCountValue(node):node.metaNodeCount) ?? ""),
      field: {type:"number",options:[]},
    },
    {
      key: "metaVisibility",
      label: t(messages.visibility),
      text: (node) =>
        node.kind === "category"
          ? ""
          : visibility[
              node.metaVisibility === "public" || node.metaVisibility === "requestPublic"
                ? node.metaVisibility
                : "private"
            ],
      filterValue: (node) => node.metaVisibility || "",
      field: select(Object.keys(visibility), visibility),
    },
    {
      key: "metaType",
      label: t(messages.type),
      text: (node) => typeNames.get(node.metaType || "") || node.metaType || "",
      filterValue: (node) => node.metaType || "",
      field: select(ctx.typeIds, Object.fromEntries(typeNames)),
    },
    {
      key: "metaArchived",
      label: t(messages.libraryArchiveColumn),
      text: (node) => archive[archiveValue(node)],
      filterValue: archiveValue,
      field: select(Object.keys(archive), archive),
    },
    {
      key: "metaPermissionGiven",
      label: t(messages.collaborationOutgoing),
      text: (node) => permissionText(node.metaPermissionGiven),
    },
    {
      key: "metaPermissionReceived",
      label: t(messages.collabReceivedColumn),
      text: (node) => permissionText(node.metaPermissionReceived),
    },
    ...librarySummaryKeys.map((key): Column => ({key,label:t(librarySummaryLabels[key]),text:node=>key==="metaOwnerName"&&node.metaSummary!==undefined&&node.id.startsWith("tree:")&&!node.metaSummary.metaOwnerName?t(messages.libraryTreeOwnerSelf):librarySummaryValue(node,key,ctx.metadataDates),filterValue:node=>key==="metaOwnerName"&&node.metaSummary!==undefined&&node.id.startsWith("tree:")&&!node.metaSummary.metaOwnerName?t(messages.libraryTreeOwnerSelf):librarySummaryValue(node,key),field:{type:librarySummaryType(key),options:[]}})),
  ];
  const counts: Column[] = ctx.countValue
    ? nodeCountColumns.map((key) => ({
        key,
        label: t(nodeCountColumnLabels[key]),
        text: (node) => ctx.countValue!(node, key),
        field: { type: "number", options: [] },
      }))
    : [];
  const depth: Column[] = ctx.depthValue ? [{
    key: "depth", label: t(messages.depth), text: ctx.depthValue,
    field: {type:"number", options:[]},
  }] : [];
  const position: Column[] = ctx.positionValue ? [{
    key: "nodePosition", label: t(messages.nodePosition), text: ctx.positionValue,
    field: {type:"text", options:[]},
  }] : [];
  return {
    byKey: new Map([original, ...relations, ...meta, temporary, ...depth, ...position, ...counts].map((column) => [column.key, column])),
    leadingKeys: [
      ...(ctx.showShortcutOriginal ? [original.key] : []),
      ...(relationLabels.size ? relations.map(({ key }) => key) : []),
    ],
    afterKindKeys: [
      ...depth.map(({key})=>key),
      ...position.map(({key})=>key),
      ...(ctx.meta ? meta.map(({ key }) => key) : ["description", temporary.key]),
      ...counts.map(({ key }) => key),
    ],
  };
}

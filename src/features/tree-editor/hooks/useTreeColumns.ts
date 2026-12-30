"use client";
import {propertyLinkSearchValues} from "../../../domain/properties/link-property-value";
import { useMemo } from "react";
import { observedFreeChoices, type ObservedFreeChoice } from "../../../domain/filtering/mixed-choice-values";
import type { LibraryNameItem } from "../../../domain/library/localized-library-name";
import type { useSavedTreeNavigation } from "./useSavedTreeNavigation";
import { visibleNodeAudit } from "../../../domain/trees/node-audit";
import {
  isNodeAuditColumn,
  isNodeAuditDateColumn,
  nodeAuditDateFilterValue,
  nodeAuditColumns,
  nodeAuditColumnValue,
  nodeAuditLabels,
} from "../../../domain/trees/node-audit-columns";
import { nodeDepths, nodeDepthValue, nodePositions, nodePositionValue } from "../../../domain/trees/tree-traversal";
import { nodeCounts, nodeCountValue } from "../../../domain/trees/node-count-columns";
import { relationTypeLabel } from "../../../domain/trees/node-relations";
import {
  currentTaskStage,
  orderedTaskStages,
  taskStageTitle,
} from "../../../domain/trees/task-stages";
import {
  presentationMetadataColumns,
  type PresentationField,
} from "../../../domain/trees/presentation-columns";
import { defaultNodeLevels, levelIdFor, nodeLevelLabel } from "../../../domain/trees/node-levels";
import {
  propertyApplies,
  visibleProperties,
} from "../../../domain/properties/property-applicability";
import { messages } from "../../../shared/i18n/translations";
import { isMetaTree, libraryContentCounts } from "../../../domain/meta/meta-tree";
import { useSavedState } from "../../preferences/settings-store";
import { quizKinds, quizResults } from "../../../domain/trees/quiz";
import {
  isQuizColumn,
  quizColumns,
  quizColumnLabels,
  quizColumnValue,
  quizKindLabel,
} from "../../../domain/trees/quiz-columns";
import type { Node, Property, Tree } from "../../../domain/trees/model";
import { displayTreeTypeName } from "../../../domain/trees/model";
import {
  definitionColumns,
  definitionEntries,
  inferDefinitions,
  propertyValue,
} from "../../../domain/properties/tree-properties";
import { findTranslation } from "../../../domain/trees/manual-data-translations";
import { translatedTreeText } from "../../../domain/trees/translated-tree-text";
import { propertyValues,duplicatePropertyValueIndices } from "../../../domain/properties/multiple-property-values";
import { findNodeProperty, localizedPropertyValue, localizedPropertyValues } from "../../../domain/properties/localized-tree-properties";
import {
  capabilityValues,
  interfaceCapabilities,
  isCapabilityColumn,
} from "../../app-management/interface-capabilities";
import { interfaceConditionCell } from "../../app-management/interface-conditions";
import { isInterfaceConditionColumn, isInterfaceIconColumn, isInterfaceOccurrenceColumn } from "../../app-management/interface-condition-keys";
import { cardMetadataFields, cardValue } from "../../../domain/trees/card-faces";
import { shortcutOriginalColumn, type ShortcutDisplayMode } from "../../../domain/trees/node-shortcuts";
import { isAssignableTask, taskAssigneeColumn } from "../../../domain/trees/tasks";

export type TreePresentationType = LibraryNameItem & { id: string; semantics?: string };
type TreeColumnsOptions = {
  tree: Tree | null;
  types: readonly TreePresentationType[];
  view: ReturnType<typeof useSavedTreeNavigation>["view"];
  viewerId: string | null;
  language: string;
  dataDictionary?: Readonly<Record<string, string>>;
  answerDictionaries: readonly Readonly<Record<string, string>>[];
  $tr: (message: string) => string;
  settingsReady: boolean;
  settingsOwner: string | null;
  hasNodeShortcuts: boolean;
  shortcutMode: ShortcutDisplayMode;
  shortcutTarget: (node: Node) => Node | undefined;
  taskAssignee?: (node: Node, t: (s: string) => string) => string;
};

const noQuizAnswers: Record<string, string> = {};

/** Derive available columns, labels and display/raw values for the active view. */
export function useTreeColumns({
  tree,
  types,
  view,
  viewerId,
  language,
  dataDictionary,
  answerDictionaries,
  $tr,
  settingsReady,
  settingsOwner,
  hasNodeShortcuts,
  shortcutMode,
  shortcutTarget,
  taskAssignee,
}: TreeColumnsOptions) {
  const displayType = (type: (typeof types)[number]) => displayTreeTypeName(type, language, $tr);
  const typeNames = new Map(types.map((type) => [type.id, displayType(type)]));
  const definitions = useMemo(
    () => tree?.propertyDefinitions || inferDefinitions(tree?.nodes || []),
    [tree?.propertyDefinitions, tree?.nodes],
  );
  const propertyColumns = useMemo(
    () => definitionColumns(definitions, "", language),
    [definitions, language],
  );
  const customKeys = propertyColumns.map((c) => c.key.slice(2));
  const propertyDefinitionsById = useMemo(
    () => new Map(definitionEntries(definitions, language).map(({ definition }) => [definition.id, definition])),
    [definitions, language],
  );
  const propertyTypes = useMemo(
    () => new Map(definitionEntries(definitions, language).map(({ definition }) => [definition.id, definition.type])),
    [definitions, language],
  );
  // Lazy and cached by source data/locale. A sort or filter reading fieldInfo
  // does not scan every node merely to discover the column type.
  const mixedChoiceProviders = useMemo(() => {
    const providers=new Map<string,()=>readonly ObservedFreeChoice[]>();
    for(const [id,definition] of propertyDefinitionsById)if(definition.type==="selectText"){
      let cached:ObservedFreeChoice[]|undefined;
      providers.set(id,()=>cached??=observedFreeChoices(tree?.nodes??[],definition,language,dataDictionary));
    }
    return providers;
  },[tree?.nodes,propertyDefinitionsById,language,dataDictionary]);
  const hasTaskStatus =
    !!tree &&
    !isMetaTree(tree) &&
    (types.find((t) => t.id === tree.type)?.semantics ?? tree.type) === "tasks";
  const canShowTaskAssignee = hasTaskStatus && !!taskAssignee;
  const hasTaskAssignee = view === "table" && canShowTaskAssignee;
  const taskStages = useMemo(() => orderedTaskStages(tree?.taskStages), [tree?.taskStages]);
  const quizTree =
    !!tree &&
    !isMetaTree(tree) &&
    (types.find((t) => t.id === tree.type)?.semantics ?? tree.type) === "quiz";
  const hasQuizColumns = view === "table" && quizTree;
  const hasQuizValues = quizTree;
  const canReadAudit = !!viewerId && !!tree && tree.owner === viewerId && !isMetaTree(tree);
  const hasAuditColumns = view === "table" && canReadAudit;
  const auditDates = useMemo(
    () => new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short", calendar: "gregory" }),
    [language],
  );
  const auditFor = (id: string) => visibleNodeAudit(id, tree?.nodeAudit, tree?.draftNodeAudit);
  const [storedQuizAnswers] = useSavedState(
    "tree:" + (tree?.id ?? "none") + ":quizAnswers",
    noQuizAnswers,
  );
  const quizAnswers =
    settingsReady && settingsOwner === viewerId ? storedQuizAnswers : noQuizAnswers;
  const quizSummary = useMemo(
    () =>
      hasQuizValues && tree ? quizResults(tree.nodes, quizAnswers, answerDictionaries) : undefined,
    [hasQuizValues, tree?.nodes, quizAnswers, answerDictionaries],
  );
  const quizScores = quizSummary?.scores;
  const canShowShortcutOriginal = hasNodeShortcuts && shortcutMode !== "without";
  const hasShortcutOriginalColumn = view === "table" && canShowShortcutOriginal;
  const relationLabels = useMemo(
    () => new Map(tree?.relationTypes?.map((type) => [type.id, relationTypeLabel(type, language)])),
    [tree?.relationTypes, language],
  );
  const hasRelations = relationLabels.size > 0;
  const builtInCardFields = useMemo(
    () =>
      cardMetadataFields({
        audit: canReadAudit,
        relations: hasRelations,
        shortcuts: hasNodeShortcuts,
      }),
    [canReadAudit, hasRelations, hasNodeShortcuts],
  );
  const counts = tree && nodeCounts(tree.nodes);
  const depths = tree && nodeDepths(tree.nodes);
  const positions = tree && nodePositions(tree.nodes);
  const libraryCounts=useMemo(()=>isMetaTree(tree)&&tree?libraryContentCounts(tree.nodes):null,[tree?.id,tree?.nodes]);
  const metadataColumns = presentationMetadataColumns({
    meta: isMetaTree(tree),
    showShortcutOriginal: canShowShortcutOriginal,
    relationLabels,
    typeIds: types.map((type) => type.id),
    typeNames,
    translate: $tr,
    libraryCountValue:libraryCounts?node=>libraryCounts.get(node.id):undefined,
    metadataDates: auditDates,
    depthValue: depths ? node => nodeDepthValue(depths, node.id) : undefined,
    positionValue: positions ? node => nodePositionValue(positions, node.id) : undefined,
    countValue: counts ? (node, key) => nodeCountValue(counts, node.id, key) : undefined,
    originalName: (node) => {
      const original = shortcutTarget(node);
      return original
        ? translatedTreeText(original, original.name, language, dataDictionary)
        : $tr(messages.shortcutOriginalUnavailable);
    },
  });
  const tableSettingsKeys = [
    "name",
    ...metadataColumns.leadingKeys,
    ...(hasTaskStatus ? ["status"] : []),
    ...(canShowTaskAssignee ? [taskAssigneeColumn] : []),
    ...(quizTree ? quizColumns : []),
    "kind",
    ...metadataColumns.afterKindKeys,
    "color",
    ...(isMetaTree(tree) ? ["description"] : []),
    "image", ...propertyColumns.map((c) => c.key),
    ...(canReadAudit ? nodeAuditColumns : []),
  ];
  const keys = view === "table" ? tableSettingsKeys : tableSettingsKeys.filter(key=>
    key!==taskAssigneeColumn && !isQuizColumn(key) && !isNodeAuditColumn(key) && key!==shortcutOriginalColumn);
  const cardColumnKeys = [...new Set([
    ...keys, ...(canShowTaskAssignee ? [taskAssigneeColumn] : []),
    ...(quizTree ? quizColumns : []), ...builtInCardFields.map(({ key }) => key),
  ])];
  const label = (k: string) =>
    isNodeAuditColumn(k)
      ? $tr(nodeAuditLabels[k])
      : isQuizColumn(k)
        ? $tr(quizColumnLabels[k])
        : metadataColumns.byKey.get(k)?.label ||
          (
            {
              name: $tr(messages.name),
              status: $tr(messages.taskStatusLabel),
              [taskAssigneeColumn]: $tr(messages.taskAssigneeColumnLabel),
              kind: $tr(tree?.id==="system-permissions"?messages.permissionAssetLevel:isMetaTree(tree)?messages.type:messages.representation),
              description: $tr(messages.description),
              color: $tr(messages.color),
              image: $tr(messages.nodeAttachment),
            } as Record<string, string>
          )[k] ||
          propertyColumns.find((c) => c.key === k)?.label ||
          k.replace(/^p:/, "");
  const levelLabels = Object.fromEntries(
    (tree?.nodeLevels ?? defaultNodeLevels).map((level) => [
      level.id,
      nodeLevelLabel(level, language) ||
        $tr(level.id === "category" ? messages.category : messages.item),
    ]),
  );
  const fieldInfo = (k: string): PresentationField => {
    if(isNodeAuditDateColumn(k))return {type:"date",options:[]};
    const field = metadataColumns.byKey.get(k)?.field;
    if (field) return field;
    const propertyType = propertyDefinitionsById.get(k.slice(2))?.type;
    return k === "quizPoints" || k === "quizGrade" || k === "quizPassMinimum"
      ? { type: "number", options: [] }
      : k === "quizKind"
        ? {
            type: "select",
            options: [...quizKinds],
            optionLabels: Object.fromEntries(
              quizKinds.map((kind) => [kind, quizKindLabel(kind, $tr)]),
            ),
          }
        : k === "status"
          ? {
              type: "select",
              options: taskStages.map((stage) => stage.id),
              optionLabels: Object.fromEntries(
                taskStages.map((stage) => [stage.id, taskStageTitle(stage, $tr, language)]),
              ),
            }
          : k === "color"
            ? {
                type: "select",
                options: [...new Set((tree?.nodes || []).map((n) => n.color))].sort(),
                swatches: true,
              }
            : k === "kind"
              ? {
                  type: "select",
                  options: Object.keys(levelLabels),
                  optionLabels: levelLabels,
                }
              : {
                  type: propertyType === "date" || propertyType === "number" || propertyType === "select" || propertyType === "selectText" ? propertyType : "text",
                  options: propertyDefinitionsById.get(k.slice(2))?.options || [],
                  ...(propertyType==="selectText" ? {freeChoices:mixedChoiceProviders.get(k.slice(2))} : {}),
                  optionLabels: Object.fromEntries(
                    (propertyDefinitionsById.get(k.slice(2))?.options || []).map((option) => [
                      option,
                      findTranslation(
                        propertyDefinitionsById.get(k.slice(2))?.dataTranslations,
                        option,
                        language,
                      ) || option,
                    ]),
                  ),
                };
  };
  const appliesTo = (node: Node, key: string) =>
    isMetaTree(tree) && node.id.startsWith("shared:") && (key.startsWith("p:") || key === "description" || key === "image") ? false :
    key === taskAssigneeColumn
      ? isAssignableTask(node)
      : (metadataColumns.byKey.get(key)?.appliesTo?.(node) ??
        (!key.startsWith("p:") || isInterfaceOccurrenceColumn(tree?.id, key) ||
          propertyApplies(propertyDefinitionsById.get(key.slice(2)), node)));
  const propsFor = (node: Node) => [
    ...visibleProperties(node.props, propertyDefinitionsById, node),
    ...node.shortcutTo ? node.props.filter(p=>isInterfaceOccurrenceColumn(tree?.id,"p:"+p.id)) : [],
  ];
  function propEntries(props: Property[], prefix = "", node?: Node): [string, string][] {
    return props.flatMap(p=>{
      const key=prefix?prefix+" / "+p.name:p.name;
      const values = node&&isInterfaceConditionColumn(tree?.id,"p:"+p.id)
        ? [interfaceConditionCell(node,"p:"+p.id,language,$tr)]
        : node&&isInterfaceIconColumn(tree?.id,"p:"+p.id) ? [p.value]
        : node ? localizedPropertyValues(node,p,language,propertyTypes.get(p.id),dataDictionary,propertyDefinitionsById.get(p.id))
        : propertyValues(p);
      return [...(values.length?values:[""]).map(value=>[key,value] as [string,string]),...propEntries(p.children,key,node)];
    });
  }
  function cell(n: Node, k: string) {
    if (!appliesTo(n, k)) return "";
    const column = metadataColumns.byKey.get(k);
    if (column) return column.text(n);
    if (isInterfaceConditionColumn(tree?.id,k)) {
      return interfaceConditionCell(n,k,language,$tr);
    }
    if (isInterfaceIconColumn(tree?.id,k)) return propertyValue(n.props, k.slice(2));
    if (tree?.id === "system-interface" && isCapabilityColumn(k)) {
      const selected = new Set(capabilityValues(propertyValue(n.props, k.slice(2))));
      return interfaceCapabilities
        .filter(({ id }) => selected.has(id))
        .map(({ label }) => $tr(label))
        .join(" · ");
    }
    if (isNodeAuditColumn(k))
      return canReadAudit ? nodeAuditColumnValue(auditFor(n.id), k, language, auditDates) : "";
    if (isQuizColumn(k))
      return hasQuizValues
        ? quizColumnValue(
            n,
            k,
            quizScores?.get(n.id),
            Object.hasOwn(quizAnswers, n.id) ? quizAnswers[n.id] : undefined,
            $tr,
            quizSummary?.minimums.get(n.id),
            (source) => translatedTreeText(n, source, language, dataDictionary),
          )
        : "";
    if (k === taskAssigneeColumn) return canShowTaskAssignee ? taskAssignee?.(n, $tr) || "" : "";
    if (k === "status")
      return n.shortcutTo ? "" : taskStageTitle(currentTaskStage(n, taskStages), $tr, language);
    return k === "kind"
      ? (levelLabels[levelIdFor(n)] ?? levelLabels[n.kind])
      : cardValue(n, k, language, propertyTypes, dataDictionary, propertyDefinitionsById);
  }
  function filterValue(n: Node, key: string) {
    if(isNodeAuditDateColumn(key))return canReadAudit?nodeAuditDateFilterValue(auditFor(n.id),key):"";
    const raw = metadataColumns.byKey.get(key)?.filterValue;
    if (raw) return raw(n);
    switch (key) {
      case "status":
        return n.shortcutTo ? "" : currentTaskStage(n, taskStages).id;
      case "quizKind":
        return n.kind === "item" ? (n.quiz?.kind ?? "") : "";
      case "kind":
        return levelIdFor(n);
      default: {
        const id = key.startsWith("p:") ? key.slice(2) : "";
        const type = propertyTypes.get(id);
        return type === "date" || type === "number" || type === "select" || type === "selectText" ? propertyValue(n.props, id) : cell(n, key);
      }
    }
  }
  function multiValues(n:Node,key:string) {
    const id=key.startsWith("p:")?key.slice(2):"";
    const d=propertyDefinitionsById.get(id);
    if(!d?.multiple||!appliesTo(n,key))return [];
    const p=findNodeProperty(n.props,id);
    if(!p)return [];
    const values=propertyValues(p);
    const display=localizedPropertyValues(n,p,language,d.type,dataDictionary,d);
    const duplicates=new Set(duplicatePropertyValueIndices(values,d));
    return values.flatMap((value,index)=>duplicates.has(index)||!value.trim()?[]:[{value,display:display[index]??value}]);
  }
  function filterValues(n:Node,key:string):string[] {
    const d=propertyDefinitionsById.get(key.slice(2));
    if(key.startsWith("p:")&&d?.type==="link"){
      const values=propertyValues(findNodeProperty(n.props,d.id));
      return values.length?values.flatMap(propertyLinkSearchValues):[""];
    }
    if(!key.startsWith("p:")||!d?.multiple)return [filterValue(n,key)];
    const values=multiValues(n,key);
    return values.length?values.map(v=>["date","number","select","selectText","file"].includes(d.type)?v.value:v.display):[""];
  }
  return {
    keys,
    tableSettingsKeys,
    cardColumnKeys,
    label,
    fieldInfo,
    cell,
    filterValue,
    filterValues,
    multiValues,
    appliesTo,
    propsFor,
    propEntries,
    auditFor,
    definitions,
    propertyDefinitionsById,
    customKeys,
    builtInCardFields,
    hasTaskStatus,
    hasTaskAssignee,
    taskStages,
    quizTree,
    hasQuizColumns,
    hasAuditColumns,
    quizAnswers,
    quizScores,
    hasShortcutOriginalColumn,
    relationLabels,
  };
}

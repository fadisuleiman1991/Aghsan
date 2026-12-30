"use client";
import {CompactField} from "../../../shared/ui/CompactField";
import FieldMenu from "../../../shared/ui/FieldMenu";
import {selectionTree} from "../../../shared/ui/selection-tree";
import { messages } from "../../../shared/i18n/translations";
import { children, flatten, nodePath } from "../../../domain/trees/model";
import { useWorkspace } from "../../../workspace/context";
export default function ImportDestination({absolutePaths=false,externalLinks=false,classify=false,locked=false}:{absolutePaths?:boolean;externalLinks?:boolean;classify?:boolean;locked?:boolean}={}) {
  const { $tr, tree, importFlow } = useWorkspace();
  const {
    importTarget,
    importMode="add",setImportMode,
    importParent,
    setImportParent,
    importPosition,
    setImportPosition,
    importNodes,
  } = importFlow;

  if (importTarget !== "current" || !tree) return null;
  if(locked)return <p><bdi>{[tree.name,...nodePath(tree.nodes,importParent||null).map(n=>n.name)].join(" › ")}</bdi></p>;
  const hasCategories = !!importNodes?.some((n) => n.parentId === null && n.kind === "category");
  const destinations = flatten(tree.nodes).map(({node}) => node);
  const destinationTree = selectionTree(destinations.map(node => ({key:node.id,parent:node.parentId,name:node.name,value:node.id})));
  const siblings = children(tree.nodes, importParent || null);
  const roots = importNodes?.filter((n) => !n.parentId) || [],
    categories = siblings.filter((n) => n.kind === "category").length;
  const minPosition = roots.length && roots.every((n) => n.kind === "item") ? categories : 0;
  const maxPosition =
    roots.length && roots.every((n) => n.kind === "category") ? categories : siblings.length;
  const position = Math.max(minPosition, Math.min(importPosition, maxPosition));
  return (
    <div className="import-destination">
      {absolutePaths&&<p><bdi>{tree.name}</bdi></p>}
      {!externalLinks&&typeof setImportMode==="function"&&<CompactField label={$tr(messages.applicationSettingsMode)}>
        <FieldMenu value={importMode} onValueChange={value=>setImportMode(value as typeof importMode)}>
          {!absolutePaths&&<option value="add">{$tr(messages.assistantAdd)}</option>}
          <option value="replace">{$tr(messages.applicationSettingsReplace)}</option>
          <option value="merge">{$tr(messages.applicationSettingsMerge)}</option>
        </FieldMenu>
      </CompactField>}
      {!externalLinks&&typeof setImportMode==="function"&&!absolutePaths&&<p className="muted">{$tr(messages.importModeHelp)}</p>}
      {!absolutePaths&&<>
      <CompactField label={$tr(messages.insertUnderNode)}>
              <FieldMenu
          value={importParent}
          optionTree={destinationTree}
          onValueChange={(fieldValue) => {
            setImportParent(fieldValue);
            setImportPosition(children(tree.nodes, fieldValue || null).length);
          }}
        >
          <option value="">{$tr(messages.treeRoot)}</option>
          {destinations.map(node => (
            <option key={node.id} value={node.id} disabled={hasCategories && node.kind === "item"}>{node.name}</option>
          ))}
        </FieldMenu>
      </CompactField>
      {importMode==="add"&&!(externalLinks&&classify)&&<CompactField label={$tr(messages.insertionPosition)}>
              <FieldMenu
          value={position}
          onValueChange={(fieldValue) => setImportPosition(Number(fieldValue))}
        >
          {Array.from({ length: maxPosition - minPosition + 1 }, (_, offset) => {
            const i = offset + minPosition;
            return (
              <option key={i} value={i}>
                {i + 1} —{" "}
                {i === siblings.length
                  ? $tr(messages.atTheEnd)
                  : $tr(messages.before) + siblings[i].name}
              </option>
            );
          })}
        </FieldMenu>
      </CompactField>}
      {hasCategories &&
        importParent &&
        tree.nodes.find((n) => n.id === importParent)?.kind === "item" && (
          <p role="alert" className="form-error">
            {$tr(messages.selectACategoryOrTheTreeRoot)}
          </p>
        )}
      </>}
    </div>
  );
}

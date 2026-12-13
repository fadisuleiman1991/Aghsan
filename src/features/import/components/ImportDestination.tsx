"use client";
import FieldMenu from "../../../shared/ui/FieldMenu";
import { messages } from "../../../shared/i18n/translations";
import { children, flatten } from "../../../domain/trees/model";
import { useWorkspace } from "../../../workspace/context";
export default function ImportDestination() {
  const { $tr, tree, importFlow } = useWorkspace();
  const {
    importTarget, importParent, setImportParent, importPosition, setImportPosition, importNodes,
  } = importFlow;

  if (importTarget !== "current" || !tree) return null;
  const hasCategories = !!importNodes?.some(
    (n) => n.parentId === null && n.kind === "category",
  );
  const siblings = children(tree.nodes, importParent || null);
  const roots = importNodes?.filter((n) => !n.parentId) || [],
    categories = siblings.filter((n) => n.kind === "category").length;
  const minPosition =
    roots.length && roots.every((n) => n.kind === "item") ? categories : 0;
  const maxPosition =
    roots.length && roots.every((n) => n.kind === "category")
      ? categories
      : siblings.length;
  const position = Math.max(minPosition, Math.min(importPosition, maxPosition));
  return (
    <div className="mapping-grid import-destination">
      <label>
        {$tr(messages.insertUnderNode)}
        <FieldMenu
          value={importParent}
          onValueChange={fieldValue => {
            setImportParent(fieldValue);
            setImportPosition(
              children(tree.nodes, fieldValue || null).length,
            );
          }}
        >
          <option value="">{$tr(messages.treeRoot)}</option>
          {flatten(tree.nodes).map(({ node, depth }) => (
            <option
              key={node.id}
              value={node.id}
              disabled={hasCategories && node.kind === "item"}
            >
              {"— ".repeat(Math.min(depth, 16))}
              <bdi>{node.name}</bdi>
            </option>
          ))}
        </FieldMenu>
      </label>
      <label>
        {$tr(messages.insertionPosition)}
        <FieldMenu
          value={position}
          onValueChange={fieldValue => setImportPosition(Number(fieldValue))}
        >
          {Array.from(
            { length: maxPosition - minPosition + 1 },
            (_, offset) => {
              const i = offset + minPosition;
              return (
                <option key={i} value={i}>
                  {i + 1} —{" "}
                  {i === siblings.length
                    ? $tr(messages.atTheEnd)
                    : $tr(messages.before) + siblings[i].name}
                </option>
              );
            },
          )}
        </FieldMenu>
      </label>
      {hasCategories &&
        importParent &&
        tree.nodes.find((n) => n.id === importParent)?.kind === "item" && (
          <p role="alert" className="form-error">
            {$tr(messages.selectACategoryOrTheTreeRoot)}
          </p>
        )}
    </div>
  );
}

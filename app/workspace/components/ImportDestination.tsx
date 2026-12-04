"use client";
import { children, flatten } from "../../lib/model";
import { useWorkspace } from "../context";
export default function ImportDestination() {
  const {
    $tr,
    tree,
    importTarget,
    importParent,
    setImportParent,
    importPosition,
    setImportPosition,
    importNodes,
  } = useWorkspace();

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
        {$tr("الإدراج تحت العقدة")}
        <select
          value={importParent}
          onChange={(e) => {
            setImportParent(e.target.value);
            setImportPosition(
              children(tree.nodes, e.target.value || null).length,
            );
          }}
        >
          <option value="">{$tr("جذر الشجرة")}</option>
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
        </select>
      </label>
      <label>
        {$tr("موضع الإدراج")}
        <select
          value={position}
          onChange={(e) => setImportPosition(Number(e.target.value))}
        >
          {Array.from(
            { length: maxPosition - minPosition + 1 },
            (_, offset) => {
              const i = offset + minPosition;
              return (
                <option key={i} value={i}>
                  {i + 1} —{" "}
                  {i === siblings.length
                    ? $tr("في النهاية")
                    : $tr("قبل ") + siblings[i].name}
                </option>
              );
            },
          )}
        </select>
      </label>
      {hasCategories &&
        importParent &&
        tree.nodes.find((n) => n.id === importParent)?.kind === "item" && (
          <p role="alert" className="form-error">
            {$tr("اختر صنفاً أو جذر الشجرة لإدراج الأصناف.")}
          </p>
        )}
    </div>
  );
}

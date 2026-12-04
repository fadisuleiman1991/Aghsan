"use client";
import CountLabel from "./ui/CountLabel";
import ImportDestination from "./ImportDestination";
import ImportOptions from "./ImportOptions";
import { flatten } from "../../lib/model";
import { useWorkspace } from "../context";

export default function ImportPreviewDialog() {
  const {
    modal,
    tree,
    importTarget,
    importParent,
    importSource,
    importWarnings,
    importImageCount,
    importNeedsPreview,
    rebuildImport,
    importNodes,
    $tr,
    importName,
    setImportName,
    busy,
    acceptImport,
  } = useWorkspace();
  return (
    modal === "importPreview" &&
    (importNodes || importSource) && (
      <div>
        <ImportDestination />
        <ImportOptions />
        {!!importSource && (
          <button
            className="button full"
            disabled={busy}
            onClick={rebuildImport}
          >
            {$tr("تحديث المعاينة")}
          </button>
        )}
        {importNeedsPreview && (
          <p role="status">{$tr("حدّث المعاينة قبل إنشاء الشجرة.")}</p>
        )}
        {!!importImageCount && (
          <p>
            {importImageCount} {$tr("صورة مضمنة ستُرفع عند تأكيد الاستيراد.")}
          </p>
        )}
        {importTarget !== "current" && (
          <>
            <label>
              {$tr("اسم الشجرة")}
              <input
                value={importName}
                onChange={(e) => setImportName(e.target.value)}
                required
              />
            </label>
          </>
        )}
        <p>
          <CountLabel count={importNodes?.length || 0} label={$tr("عقدة")} />
        </p>
        <div className="import-preview">
          {flatten(importNodes || [])
            .slice(0, 200)
            .map(({ node, depth }) => (
              <div
                key={node.id}
                style={{ paddingInlineStart: Math.min(depth, 20) * 16 }}
              >
                {node.kind === "category" ? "▣" : "•"} <bdi>{node.name}</bdi>
              </div>
            ))}
          {(importNodes?.length || 0) > 200 && (
            <small>
              {$tr("المعاينة تعرض أول 200 عقدة؛ سيُستورد الملف كاملًا.")}
            </small>
          )}
        </div>
        <button
          className="button primary full"
          disabled={
            busy ||
            (importTarget !== "current" && !importName.trim()) ||
            (importTarget === "current" &&
              !!importParent &&
              tree?.nodes.find((n) => n.id === importParent)?.kind === "item" &&
              !!importNodes?.some(
                (n) => !n.parentId && n.kind === "category",
              )) ||
            importNeedsPreview ||
            !importNodes?.length
          }
          onClick={acceptImport}
        >
          {importTarget === "current"
            ? $tr("إدراج ضمن الشجرة")
            : $tr("إنشاء الشجرة من البيانات")}
        </button>
      </div>
    )
  );
}

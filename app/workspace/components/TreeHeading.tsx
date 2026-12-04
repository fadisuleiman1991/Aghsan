"use client";
import CountLabel from "./ui/CountLabel";
import ActionButton from "./ui/ActionButton";
import { Ellipsis, Save, Plus, Undo2, Redo2 } from "lucide-react";
import { useWorkspace } from "../context";

export default function TreeHeading() {
  const {
    activeType,
    $tr,
    tree,
    setModal,
    owned,
    busy,
    dirty,
    save,
    past,
    future,
    undo,
    redo,
    addNode,
    scope,
  } = useWorkspace();
  if (!tree) return null;
  return (
    <div className="tree-heading">
      <div className="tree-title">
        <div className="eyebrow">
          <span style={{ color: tree.color || activeType.color }}>
            {activeType.icon}
          </span>{" "}
          {$tr(activeType.name)} <span className="separator">·</span>{" "}
          <CountLabel count={tree.nodes.length} label={$tr("عقدة")} />
        </div>
        <h1 title={tree.name}>
          <bdi>{tree.name}</bdi>
        </h1>
      </div>
      <div className="inline tree-heading-actions">
        {owned && (
          <ActionButton
            className="button accent add-node-action"
            aria-label={$tr("إضافة فرع")}
            title={$tr("إضافة فرع")}
            disabled={busy}
            onClick={() => addNode(scope)}
          >
            <Plus size={17} />
            <span>{$tr("عقدة")}</span>
          </ActionButton>
        )}
        {owned && (
          <ActionButton
            className="button primary tree-save-action"
            aria-label={busy ? $tr("جارٍ الحفظ…") : $tr("حفظ التغييرات")}
            title={$tr("حفظ التغييرات")}
            disabled={busy || !dirty}
            onClick={save}
          >
            <Save size={17} />{" "}
            <span>{busy ? $tr("جارٍ الحفظ\u2026") : $tr("حفظ التغييرات")}</span>
          </ActionButton>
        )}
        <button
          className="icon-button"
          aria-label={$tr("تراجع")}
          title={$tr("تراجع")}
          disabled={busy || !owned || !past.length}
          onClick={undo}
        >
          <Undo2 size={18} />
        </button>
        <button
          className="icon-button"
          aria-label={$tr("تقدم")}
          title={$tr("تقدم")}
          disabled={busy || !owned || !future.length}
          onClick={redo}
        >
          <Redo2 size={18} />
        </button>
        <button
          className="button tree-operations-action"
          aria-label={$tr("عمليات الشجرة")}
          title={$tr("عمليات الشجرة")}
          disabled={busy}
          onClick={() => setModal("treeOps")}
        >
          <Ellipsis size={18} />
          <span>{$tr("عمليات الشجرة")}</span>
        </button>
      </div>
    </div>
  );
}

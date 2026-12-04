"use client";
import CountLabel from "./ui/CountLabel";
import Dialog from "./ui/Dialog";
import { useRef } from "react";
import CanvasActions from "./CanvasActions";
import BulkActions from "./BulkActions";
import {
  Box,
  ChevronDown,
  ChevronUp,
  GitBranch,
  Maximize2,
  Pencil,
  Plus,
} from "lucide-react";
import { children } from "../../lib/model";
import { useWorkspace } from "../context";
import GridView from "./GridView";
import NodeCard from "./NodeCard";
import SlidesView from "./SlidesView";
import TableView from "./TableView";
import TreeView from "./TreeView";

export default function TreeCanvas() {
  const detailDialog = useRef<HTMLDialogElement>(null);
  const {
    canvasRef,
    inspectorSize,
    inspectorCollapsed,
    setInspectorCollapsed,
    clearFilters,
    filterErrors,
    view,
    $tr,
    levelNodes,
    visibleRows,
    owned,
    scope,
    displayLimit,
    tree,
    addNode,
    outlineRows,
    setDisplayLimit,
    current,
    editNode,
  } = useWorkspace();
  if (!tree) return null;
  return (
    <div
      style={
        inspectorSize
          ? ({
              "--ui-inspector-size":
                Math.max(15, Math.min(45, inspectorSize)) + "dvh",
            } as React.CSSProperties)
          : undefined
      }
      data-motion-key="canvas-layout"
      className={
        "canvas-layout" + (inspectorCollapsed ? " inspector-collapsed" : "")
      }
    >
      <section className="canvas ui-viewport-column">
        <div className="canvas-header ui-fixed-region">
          <CanvasActions />
          {view !== "grid" && <span>
            {view === "tree"
              ? $tr("بنية الشجرة")
              : view === "table"
                  ? $tr("جدول البيانات")
                  : $tr("شرائح المستوى الحالي")}
          </span>}
          <span>
            <CountLabel
              count={
                view === "grid" || view === "slides"
                  ? levelNodes.length
                  : visibleRows.length
              }
              label={$tr("عقدة ظاهرة")}
            />
          </span>
          {owned && <BulkActions />}
        </div>
        {view === "table" && (
          <div className="table-tools">
            <button
              type="button"
              className="text-button"
              onClick={clearFilters}
            >
              {$tr("مسح الفلاتر والفرز")}
            </button>
          </div>
        )}
        <div
          ref={canvasRef}
          data-motion-key="canvas-stage"
          className={
            "canvas-scroll ui-scroll-region" +
            (view === "slides" ? " slides-viewport" : "")
          }
          tabIndex={0}
          aria-label={$tr("محتوى الشجرة")}
        >
          {filterErrors.map((message, i) => (
            <p key={i} className="form-error filter-error" role="alert">
              {message}
            </p>
          ))}
          <TreeView />
          <GridView />
          <TableView />
          <SlidesView />
          {((view === "tree" && !children(tree.nodes, scope).length) ||
            (view === "grid" && !levelNodes.length) ||
            (view === "slides" && !levelNodes.length)) && (
            <div className="empty-canvas">
              <GitBranch size={32} />
              <h3>{$tr("مساحة لغصن جديد")}</h3>
              <p>{$tr("لا توجد عقد في هذا المستوى.")}</p>
              {owned && (
                <button className="button" onClick={() => addNode(scope)}>
                  <Plus size={16} />
                  {$tr("أضف عقدة")}
                </button>
              )}
            </div>
          )}
          {(view === "tree"
            ? outlineRows.length
            : view === "grid"
              ? levelNodes.length
              : view === "table"
                ? visibleRows.length
                : 0) > displayLimit && (
            <button
              className="button load-more"
              onClick={() => setDisplayLimit((n) => n + 200)}
            >
              {$tr("عرض المزيد")}
            </button>
          )}
        </div>
      </section>
      <aside className="inspector" data-motion-key="inspector" data-motion-content={current?.id||""}>
        <div className="inspector-title ui-fixed-region">
          <button
            type="button"
            className="inspector-toggle"
            aria-expanded={!inspectorCollapsed}
            aria-controls="current-object-panel"
            aria-label={
              inspectorCollapsed ? $tr("فتح عرض العنصر") : $tr("طي عرض العنصر")
            }
            title={
              inspectorCollapsed ? $tr("فتح عرض العنصر") : $tr("طي عرض العنصر")
            }
            onClick={() => setInspectorCollapsed((value) => !value)}
          >
            {inspectorCollapsed ? (
              <ChevronUp size={17} />
            ) : (
              <ChevronDown size={17} />
            )}
            <span>{$tr("الغرض الحالي")}</span>
          </button>
          {current && (
            <button
              className="icon-button"
              aria-label={$tr("التفاصيل كاملة")}
              title={$tr("التفاصيل كاملة")}
              onClick={() => {
                setInspectorCollapsed(false);
                detailDialog.current?.showModal();
              }}
            >
              <Maximize2 size={17} />
            </button>
          )}
          {current && owned && (
            <button
              className="icon-button"
              title={$tr("تعديل الغرض")}
              onClick={() => editNode(current)}
            >
              <Pencil size={16} />
            </button>
          )}
        </div>
        <div
          id="current-object-panel"
          className="inspector-body"
          hidden={inspectorCollapsed}
          aria-label={$tr("تفاصيل الغرض الحالي")}
        >
          {current ? (
            <NodeCard node={current} inspector={true} />
          ) : (
            <div className="inspector-empty">
              <Box size={28} />
              <h3>{$tr("التفاصيل تبدأ هنا")}</h3>
              <p>{$tr("اختر عقدة لعرض صورتها ووصفها وخصائصها.")}</p>
            </div>
          )}
          {current && (
            <div className="inspector-meta">
              <span>
                {$tr("التمثيل")}
                <strong>
                  {current.kind === "category" ? $tr("صنف") : $tr("عنصر")}
                </strong>
              </span>
              <span>
                {$tr("الفروع المباشرة")}
                <strong>{children(tree.nodes, current.id).length}</strong>
              </span>
              <span>
                {$tr("خصائص مخصصة")}
                <strong>{current.props.length}</strong>
              </span>
            </div>
          )}
        </div>
      </aside>
      <Dialog
        ref={detailDialog}
        className="bulk-dialog full-node-dialog"
        aria-label={$tr("التفاصيل كاملة")}
        title={$tr("التفاصيل كاملة")}
      >
        {current && <NodeCard node={current} inspector={true} />}
      </Dialog>
    </div>
  );
}

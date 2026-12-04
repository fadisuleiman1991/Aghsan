"use client";
import { useSavedState } from "../../settings-store";
import { usePreferences } from "../../preferences";
import {
  defaultCardFaces,
  cardFields,
  cardValue,
  cardExpression,
} from "../../lib/card-faces";
import type { CardFaces } from "../../lib/card-faces";
import NodeDragHandle from "./NodeDragHandle";
import NodeSelection from "./NodeSelection";
import CountLabel from "./ui/CountLabel";
import { Box, Folder, RotateCw } from "lucide-react";
import React, { useRef, useState } from "react";
import { useCardFlip } from "../hooks/useCardFlip";
import type { Node } from "../../lib/model";
import { children } from "../../lib/model";
import { useWorkspace } from "../context";
import NodeActions from "./NodeActions";
import { PropertyList } from "./properties";

export default function NodeCard({
  node: n,
  inspector = false,
  dropEdge,
}: {
  node: Node;
  inspector?: boolean;
  dropEdge?: "before" | "after";
}) {
  const {
    cardFace,
    multiIds,
    toggleMulti,
    selected,
    owned,
    clipboard,
    clipboardIds,
    drag,
    drop,
    nodeDropTarget,
    nodeDragOver,
    setNodeDropTarget,
    finishNodeDrag,
    view,
    setSelected,
    $tr,
    activeType,
    commit,
    tree,
    showProps,
    setShowProps,
  } = useWorkspace();
  const { language } = usePreferences();
  const [faces] = useSavedState<CardFaces>(
    "tree:" + (tree?.id || "none") + ":cardFaces",
    defaultCardFaces,
  );
  const [touchPointer, setTouchPointer] = useState(false);
  const pickupSurface = useRef<HTMLElement>(null);
  const pickupSuppress = useRef(false);
  const preview = !inspector && (view === "grid" || view === "slides");
  const {
    back: descriptionFace,
    phase,
    flip,
    complete,
  } = useCardFlip(cardFace === "description", (tree?.id || "") + ":" + n.id, view === "slides");
  const fields = faces[descriptionFace ? "back" : "front"];
  const definitions = cardFields(tree?.propertyDefinitions || []);
  const selection = !inspector && owned && (
    <label className="card-selection" onClick={(e) => e.stopPropagation()}>
      <NodeSelection id={n.id} name={n.name} />
    </label>
  );
  const title = (
    <div className="card-title">
      <h3>
        {preview ? (
          <button
            type="button"
            className="card-face-toggle"
            aria-label={$tr("قلب بطاقة ") + n.name}
            aria-pressed={descriptionFace}
          >
            <bdi>{n.name}</bdi>
          </button>
        ) : (
          <bdi>{n.name}</bdi>
        )}
      </h3>
      {activeType.semantics === "tasks" && (
        <label className="task-check">
          <input
            aria-label={$tr("إنجاز ") + n.name}
            type="checkbox"
            checked={!!n.done}
            disabled={!owned}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) =>
              commit(
                tree!.nodes.map((x) =>
                  x.id === n.id ? { ...x, done: e.target.checked } : x,
                ),
              )
            }
          />
        </label>
      )}
    </div>
  );
  const imageFor = (list: CardFaces["front"]) =>
    list.some((f) => f.key === "image") &&
    (n.image ? (
      <img
        className="node-image"
        src={n.image}
        alt={n.name}
        draggable={false}
      />
    ) : (
      <div className="node-cover">
        {n.kind === "category" ? <Folder size={34} /> : <Box size={34} />}
        <span>{n.kind === "category" ? $tr("صنف") : $tr("عنصر")}</span>
      </div>
    ));
  const contentFor = (list: CardFaces["front"]) =>
    list
      .filter((f) => f.key !== "image")
      .map((field) => {
        const label =
          definitions.find((f) => f.key === field.key)?.name || field.key;
        return (
          <p key={field.key}>
            {field.showName && (
              <strong>
                {field.key.startsWith("p:") ? label : $tr(label)}:{" "}
              </strong>
            )}
            <bdi>
              {field.expression
                ? cardExpression(field.expression, n, language)
                : cardValue(n, field.key, language) ||
                  (field.key === "description" ? $tr("لا يوجد وصف.") : "—")}
            </bdi>
          </p>
        );
      });
  const footer = (
    <div className="card-footer">
      <span className="muted">
        <CountLabel
          count={children(tree!.nodes, n.id).length}
          label={$tr("فرع")}
        />
      </span>
      <NodeActions node={n} />
    </div>
  );
  const otherBack = !descriptionFace,
    otherFields = faces[otherBack ? "back" : "front"];
  return (
    <article
      ref={pickupSurface}
      onClickCapture={(e) => {
        if (pickupSuppress.current) {
          pickupSuppress.current = false;
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      className={
        "node-card " +
        (preview ? " compact-node-card " : "") +
        (n.id === selected || multiIds.has(n.id) ? "selected" : "")
      }
      data-card-face={
        preview ? (descriptionFace ? "back" : "front") : undefined
      }
      style={{ "--node-color": n.color } as React.CSSProperties}
      data-node-id={inspector ? undefined : n.id}
      data-drop-edge={inspector ? undefined : dropEdge}
      data-motion-key={
        (inspector ? "inspector-node:" : "node:") + tree?.id + ":" + n.id
      }
      data-motion-item={!inspector || undefined}
      data-motion-parent={n.parentId || ""}
      data-motion-cut={
        (clipboard?.cut &&
          clipboard.tree === tree?.id &&
          clipboardIds?.has(n.id)) ||
        undefined
      }
      data-motion-copy={
        (clipboard?.root === n.id &&
          clipboard.tree === tree?.id &&
          !clipboard.cut) ||
        undefined
      }
      data-motion-content={n.name + ":" + n.color + ":" + !!n.done}
      draggable={owned && !inspector && !touchPointer}
      onPointerDownCapture={(e) => setTouchPointer(e.pointerType !== "mouse")}
      onTouchStartCapture={() => setTouchPointer(true)}
      onDragStart={(e) => {
        if (inspector || !owned || touchPointer) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        e.stopPropagation();
        drag.current = n.id;
        e.dataTransfer.setData("application/x-aghsan-node", n.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      onDragOver={inspector ? undefined : (e) => nodeDragOver(e, n)}
      onDragEnd={finishNodeDrag}
      data-drop-zone={
        !inspector && nodeDropTarget?.id === n.id
          ? nodeDropTarget.zone
          : undefined
      }
      onDrop={inspector ? undefined : (e) => drop(e, n)}
      onClick={() => {
        if (preview) flip();
        else setSelected(n.id);
      }}
    >
      {preview ? (
        <div
          className={"card-fixed-faces card-flip-" + phase}
          onAnimationEnd={(e) => {
            if (e.target === e.currentTarget) complete();
          }}
        >
          <div className="card-live-face">
            <NodeDragHandle
              id={n.id}
              activation="hold"
              touchPickup={view === "grid"}
              pickupSurface={pickupSurface}
              pickupSuppress={pickupSuppress}
              className="card-preview-header"
            >
              <div className="card-preview-controls">
                {selection}
                <button
                  type="button"
                  className="card-face-indicator"
                  aria-label={$tr("قلب بطاقة ") + n.name}
                  aria-pressed={descriptionFace}
                >
                  <RotateCw size={14} />
                  <span>
                    {$tr(descriptionFace ? "الوجه الخلفي" : "الوجه الأمامي")}
                  </span>
                </button>
              </div>
              {(!descriptionFace || (faces.showBackTitle ?? true)) && title}
            </NodeDragHandle>
            {imageFor(fields)}
            <div className="card-body">
              <div className="card-face-content">{contentFor(fields)}</div>
              {footer}
            </div>
          </div>
          <div className="card-size-face" aria-hidden="true" inert>
            <div className="card-preview-header">
              <div className="card-preview-controls">
                <span className="card-face-indicator">
                  <RotateCw size={14} />
                  <span>
                    {$tr(otherBack ? "الوجه الخلفي" : "الوجه الأمامي")}
                  </span>
                </span>
              </div>
              {(!otherBack || (faces.showBackTitle ?? true)) && (
                <div className="card-title">
                  <h3>
                    <bdi>{n.name}</bdi>
                  </h3>
                </div>
              )}
            </div>
            {imageFor(otherFields)}
            <div className="card-body">
              <div className="card-face-content">{contentFor(otherFields)}</div>
              <div className="card-footer">
                <span className="muted">
                  <CountLabel
                    count={children(tree!.nodes, n.id).length}
                    label={$tr("فرع")}
                  />
                </span>
                <span className="card-actions-size" />
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
          {selection}
          {imageFor([{ key: "image", showName: false, expression: "" }])}
          <div className="card-body">
            {title}
            {n.description && (
              <p className="description">
                <bdi>{n.description}</bdi>
              </p>
            )}
            {n.props.length > 0 && (
              <details
                onClick={(e) => e.stopPropagation()}
                open={inspector ? showProps : true}
                onToggle={
                  inspector
                    ? (e) => setShowProps(e.currentTarget.open)
                    : undefined
                }
              >
                <summary>
                  {$tr("الخصائص الخاصة")}
                  <span>{n.props.length}</span>
                </summary>
                <PropertyList value={n.props} />
              </details>
            )}
            {footer}
          </div>
        </>
      )}
    </article>
  );
}

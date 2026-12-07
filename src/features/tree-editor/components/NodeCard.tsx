"use client";
import { messages } from "../../../shared/i18n/translations";
import { isMetaTree } from "../../../domain/meta/meta-tree";
import { useSavedState } from "../../preferences/settings-store";
import { usePreferences } from "../../preferences/preferences";
import {
  defaultCardFaces,
  cardFields,
  cardValue,
  cardExpression,
} from "../../../domain/trees/card-faces";
import type { CardFaces } from "../../../domain/trees/card-faces";
import NodeDragHandle from "./NodeDragHandle";
import NodeSelection from "./NodeSelection";
import CountLabel from "../../../shared/ui/CountLabel";
import { Box, Folder, RotateCw } from "lucide-react";
import React, { useRef, useState } from "react";
import { useCardFlip } from "../hooks/useCardFlip";
import type { Node } from "../../../domain/trees/model";
import { children } from "../../../domain/trees/model";
import { useWorkspace } from "../../../workspace/context";
import QuizFace from "./QuizFace";
import NodeIndicators, { StyledNodeName } from "./NodeIndicators";
import { useNodeTypeState } from "./NodeTypeProvider";
import NodeActions from "./NodeActions";
import MediaPreview from "./MediaPreview";
import PropertyList from "./PropertyList";
import { translatedTreeText } from "../../../domain/trees/translated-tree-text";
import { definitionColumns } from "../../../domain/properties/tree-properties";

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
    favoritesOnly,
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
    types,
    tree,
    showProps,
    setShowProps,
  } = useWorkspace();
  const { activeLanguage, dataDictionary } = usePreferences();
  const nodeTypeState = useNodeTypeState();
  const [faces] = useSavedState<CardFaces>(
    "tree:" + (tree?.id || "none") + ":cardFaces",
    defaultCardFaces,
  );
  const [touchPointer, setTouchPointer] = useState(false);
  const pickupSurface = useRef<HTMLElement>(null);
  const pickupSuppress = useRef(false);
  const slidePreview = !inspector && view === "slides";
  const preview = slidePreview || (!inspector && view === "grid");
  const {
    back: descriptionFace,
    phase,
    flip,
    complete,
  } = useCardFlip(cardFace === "description", (tree?.id || "") + ":" + n.id, view === "slides");
  const fields = faces[descriptionFace ? "back" : "front"];
  const schema = tree?.propertyDefinitions || [];
  const columnDefinitions = definitionColumns(schema);
  const definitions = cardFields(schema, activeLanguage);
  const fieldDefinitions = new Map(columnDefinitions.map(({definition}) => [definition.id, definition]));
  const propertyTypes = new Map(columnDefinitions.map(({ definition }) => [definition.id, definition.type]));
  const name = translatedTreeText(n, n.name, activeLanguage, dataDictionary);
  const description = translatedTreeText(n, n.description, activeLanguage, dataDictionary);
  const selection = !inspector && owned && (
    <label className="card-selection" onClick={(e) => e.stopPropagation()}>
      <NodeSelection id={n.id} name={name} />
    </label>
  );
  const metadata = isMetaTree(tree) && n.kind === "item" && <p className="muted">
    {$tr(messages.visibility)}: {$tr(n.metaVisibility === "public" ? messages.public : n.metaVisibility === "requestPublic" ? messages.awaitingAdministratorApproval : messages.private)} · {$tr(messages.type)}: {$tr(types?.find(t=>t.id===n.metaType)?.name || n.metaType || messages.content)}
  </p>;
  const hasCardScore = preview && nodeTypeState?.quiz && nodeTypeState.results.scores.get(n.id)?.questions;
  const scoreBadge = (back: boolean) => hasCardScore ? (
    <NodeIndicators node={n} display={back ? "card-back" : "card-front"} />
  ) : null;
  const title = (
    <div className="card-title">
      <h3>
        {preview ? (
          <button
            type="button"
            className="card-face-toggle"
            aria-label={$tr(messages.flipCard) + name}
            aria-pressed={descriptionFace}
          >
            <StyledNodeName node={n} />
          </button>
        ) : (
          <StyledNodeName node={n} />
        )}
      </h3>
      {!preview && <NodeIndicators node={n} />}
    </div>
  );
  const imageFor = (list: CardFaces["front"], measuring = false) =>
    list.some((f) => f.key === "image") &&
    (n.image ? (
      <MediaPreview className="node-image" src={n.image} label={name} measuring={measuring} />
    ) : (
      <div className="node-cover">
        {n.kind === "category" ? <Folder size={34} /> : <Box size={34} />}
        <span>{n.kind === "category" ? $tr(messages.category) : $tr(messages.item)}</span>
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
                ? cardExpression(field.expression, n, activeLanguage, propertyTypes, dataDictionary, fieldDefinitions)
                : cardValue(n, field.key, activeLanguage, propertyTypes, dataDictionary, fieldDefinitions) ||
                  (field.key === "description" ? $tr(messages.noDescription) : "—")}
            </bdi>
          </p>
        );
      });
  const footer = (
    <div className="card-footer">
      <span className="muted">
        <CountLabel
          count={children(tree!.nodes, n.id).length}
          label={$tr(messages.branches)}
        />
      </span>
      <NodeActions node={n} />
    </div>
  );
  const showTitle = !descriptionFace || (faces.showBackTitle ?? true);
  const cardHeading = showTitle && title;
  const faceContent = (
    <>
      {imageFor(fields)}
      <div className="card-body">
        <div className="card-face-content">{contentFor(fields)}</div>
        <QuizFace node={n} back={descriptionFace} />
        {!slidePreview && footer}
      </div>
    </>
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
      data-motion-content={n.name + ":" + n.color + ":" + (n.status ?? !!n.done)}
      draggable={owned && !favoritesOnly && !inspector && !touchPointer}
      onPointerDownCapture={(e) => setTouchPointer(e.pointerType !== "mouse")}
      onTouchStartCapture={() => setTouchPointer(true)}
      onDragStart={(e) => {
        if (inspector || !owned || favoritesOnly || touchPointer) {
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
        if (preview) {
          if (selected !== n.id) setSelected(n.id, false);
          flip();
        } else setSelected(n.id);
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
                {slidePreview && cardHeading}
                {scoreBadge(descriptionFace)}
                <button
                  type="button"
                  className="card-face-indicator"
                  aria-label={$tr(messages.flipCard) + name}
                  aria-pressed={descriptionFace}
                >
                  <RotateCw size={14} />
                  <span>
                    {$tr(descriptionFace ? messages.backFace : messages.frontFace)}
                  </span>
                </button>
              </div>
              {!slidePreview && <>{cardHeading}{metadata}</>}
            </NodeDragHandle>
            {slidePreview ? (
              <div
                key={`${tree?.id}:${n.id}:${descriptionFace}`}
                className="slide-card-scroll ui-scroll-region"
                role="region"
                aria-label={name}
                tabIndex={0}
              >
                {metadata}
                {faceContent}
              </div>
            ) : faceContent}
            {slidePreview && footer}
          </div>
          {!slidePreview && (
            <div className="card-size-face" aria-hidden="true" inert>
              <div className="card-preview-header">
                <div className="card-preview-controls">
                  {scoreBadge(otherBack)}
                  <span className="card-face-indicator">
                    <RotateCw size={14} />
                    <span>
                      {$tr(otherBack ? messages.backFace : messages.frontFace)}
                    </span>
                  </span>
                </div>
                {(!otherBack || (faces.showBackTitle ?? true)) && (
                  <div className="card-title">
                    <h3>
                      <StyledNodeName node={n} />
                    </h3>
                  </div>
                )}
              </div>
              {metadata}
              {imageFor(otherFields, true)}
              <div className="card-body">
                <div className="card-face-content">{contentFor(otherFields)}</div>
                <QuizFace node={n} back={otherBack} measure />
                <div className="card-footer">
                  <span className="muted">
                    <CountLabel
                      count={children(tree!.nodes, n.id).length}
                      label={$tr(messages.branches)}
                    />
                  </span>
                  <span className="card-actions-size" />
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <>
          {selection}
          {imageFor([{ key: "image", showName: false, expression: "" }])}
          <div className="card-body">
            {title}{metadata}
            {description && (
              <p className="description">
                <bdi>{description}</bdi>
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
                  {$tr(messages.customProperties)}
                  <span>{n.props.length}</span>
                </summary>
                <PropertyList node={n} types={propertyTypes} definitions={fieldDefinitions} />
              </details>
            )}
            {footer}
          </div>
        </>
      )}
    </article>
  );
}

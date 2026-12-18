"use client";
import { TaskCollaborationFields } from "../tasks/TaskCollaboration";
import {
  propertyApplies,
  visibleProperties,
} from "../../../../domain/properties/property-applicability";
import { nodeLevelName } from "../../../../domain/trees/node-levels";
import { useSystemNodeContext } from "../../../app-management/SystemNodeContext";
import { messages } from "../../../../shared/i18n/translations";
import { isMetaTree } from "../../../../domain/meta/meta-tree";
import { useSavedState } from "../../../preferences/settings-store";
import { usePreferences } from "../../../preferences/preferences";
import {
  defaultCardFaces,
  cardFacesPreferenceKey,
  cardFields,
  isCardMetadataField,
  cardValue,
  cardExpression,
} from "../../../../domain/trees/card-faces";
import { shortcutOriginalColumn } from "../../../../domain/trees/node-shortcuts";
import type { CardFaces } from "../../../../domain/trees/card-faces";
import NodeDragHandle from "../outline/NodeDragHandle";
import NodeSelection from "../NodeSelection";
import CardActionFooter from "./CardActionFooter";
import CountLabel from "../../../../shared/ui/CountLabel";
import { Box, Crosshair, Folder, Link2Off, RotateCw } from "lucide-react";
import React, { useRef, useState } from "react";
import { useCardFlip } from "../../hooks/useCardFlip";
import { useCardTouchScroll } from "../../hooks/useCardTouchScroll";
import type { Node } from "../../../../domain/trees/model";
import { children } from "../../../../domain/trees/model";
import { useWorkspace } from "../../../../workspace/context";
import { ShortcutBacklinks } from "../node-actions/ShortcutNodeList";
import QuizFace from "./QuizFace";
import NodeIndicators, { StyledNodeName } from "../NodeIndicators";
import { useNodeTypeState } from "../fields/NodeTypeProvider";
import NodeActions from "../node-actions/NodeActions";
import MediaPreview from "./MediaPreview";
import PropertyList from "../fields/PropertyList";
import { translatedTreeText } from "../../../../domain/trees/translated-tree-text";
import { definitionColumns } from "../../../../domain/properties/tree-properties";

export default function NodeCard({
  node: n,
  inspector = false,
  dropEdge,
  onShowDetails,
  onOpenFullDetails,
  staticDetails = false,
  taskBoard = false,
  taskBoardTarget,
}: {
  node: Node;
  inspector?: boolean;
  onShowDetails?: (node: Node) => void;
  onOpenFullDetails?: (node: Node) => void;
  staticDetails?: boolean;
  taskBoard?: boolean;
  taskBoardTarget?: {
    zone?: "before" | "inside" | "after";
    horizontal?: boolean;
    invalid?: boolean;
  };
  dropEdge?: "before" | "after";
}) {
  const {
    cardFace,
    multiIds,
    toggleMulti,
    selected,
    canEdit,
    favoritesOnly,
    flatShortcutView,
    clipboard,
    clipboardIds,
    startNodeDrag,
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
    openNodeShortcut,
    shortcutTarget,
    showProps,
    setShowProps,
    cell,
    builtInCardFields,
  } = useWorkspace();
  const { activeLanguage, dataDictionary } = usePreferences();
  const nodeTypeState = useNodeTypeState();
  const system = useSystemNodeContext();
  const [faces] = useSavedState<CardFaces>(cardFacesPreferenceKey(tree?.id), defaultCardFaces);
  const [touchPointer, setTouchPointer] = useState(false);
  const pickupSurface = useRef<HTMLElement>(null);
  const pickupSuppress = useRef(false);
  const lastTap = useRef<{ key: string; time: number; x: number; y: number } | null>(null);
  const slidePreview = !inspector && view === "slides";
  const preview = slidePreview || (!inspector && view === "grid");
  useCardTouchScroll(pickupSurface, preview);
  const isCardBodyTarget = (target: EventTarget | null) =>
    !(target as Element | null)?.closest?.(
      "button,a,input,select,textarea,label,summary,[contenteditable],[role=button],video,audio,iframe",
    );
  const tapIdentity = (tree?.id ?? "") + ":" + n.id;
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
  const fieldDefinitions = new Map(
    columnDefinitions.map(({ definition }) => [definition.id, definition]),
  );
  const visibleProps = visibleProperties(n.props, fieldDefinitions, n);
  const propertyTypes = new Map(
    columnDefinitions.map(({ definition }) => [definition.id, definition.type]),
  );
  const name = translatedTreeText(n, n.name, activeLanguage, dataDictionary);
  const description = translatedTreeText(n, n.description, activeLanguage, dataDictionary);
  const layoutMovable = !inspector && !!system?.movable?.(n.id);
  const selection = !inspector && (canEdit || layoutMovable) && (
    <label className="card-selection" onClick={(e) => e.stopPropagation()}>
      <NodeSelection id={n.id} name={name} includeBranch={!layoutMovable} />
    </label>
  );
  const metadata = isMetaTree(tree) && n.kind === "item" && (
    <p className="muted">
      {$tr(messages.visibility)}:{" "}
      {$tr(
        n.metaVisibility === "public"
          ? messages.public
          : n.metaVisibility === "requestPublic"
            ? messages.awaitingAdministratorApproval
            : messages.private,
      )}{" "}
      · {$tr(messages.type)}:{" "}
      {$tr(types?.find((t) => t.id === n.metaType)?.name || n.metaType || messages.content)}
    </p>
  );
  const hasCardScore =
    preview && nodeTypeState?.quiz && nodeTypeState.results.scores.get(n.id)?.questions;
  const scoreBadge = (back: boolean) =>
    hasCardScore ? <NodeIndicators node={n} display={back ? "card-back" : "card-front"} /> : null;
  const title = (
    <div className="card-title">
      <h3 title={name}>
        <StyledNodeName node={n} />
      </h3>
      {!preview && <NodeIndicators node={n} />}
    </div>
  );
  const linkedNode = n.shortcutTo ? shortcutTarget(n) : undefined;
  const originalLabel = $tr(linkedNode ? messages.nodeShortcutOpen : messages.nodeShortcutMissing);
  function openOriginal(event: React.MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    if (linkedNode && openNodeShortcut(n) && staticDetails) onOpenFullDetails?.(linkedNode);
  }
  const shortcutButton = n.shortcutTo && (
    <button
      type="button"
      className="icon-button shortcut-original-icon"
      aria-label={originalLabel}
      title={originalLabel}
      disabled={!linkedNode}
      onClick={openOriginal}
    >
      {linkedNode ? (
        <Crosshair size={17} aria-hidden="true" />
      ) : (
        <Link2Off size={17} aria-hidden="true" />
      )}
    </button>
  );
  const imageFor = (list: CardFaces["front"]) =>
    !n.shortcutTo &&
    list.some((f) => f.key === "image") &&
    (n.image ? (
      <MediaPreview className="node-image" src={n.image} label={name} priority={slidePreview} />
    ) : (
      <div className="node-cover">
        {n.kind === "category" ? <Folder size={34} /> : <Box size={34} />}
        <span>{nodeLevelName(n, tree?.nodeLevels, $tr, activeLanguage)}</span>
      </div>
    ));
  const metadataValue = (key: string) =>
    builtInCardFields?.some((field) => field.key === key) ? cell(n, key) : "";
  const contentFor = (list: CardFaces["front"]) => {
    const rows = list.map((field) => {
      if (field.key === "image") return null;
      const isBuiltIn = isCardMetadataField(field.key);
      if (n.shortcutTo && !isBuiltIn) return null;
      if (isBuiltIn && !builtInCardFields?.some((f) => f.key === field.key)) return null;
      if (
        field.key.startsWith("p:") &&
        !propertyApplies(fieldDefinitions.get(field.key.slice(2)), n)
      )
        return null;
      const value = isBuiltIn
        ? metadataValue(field.key)
        : cardValue(n, field.key, activeLanguage, propertyTypes, dataDictionary, fieldDefinitions);
      // Do not fill the card with inapplicable or private metadata, even if a template was saved.
      if (isBuiltIn && !value) return null;
      const label =
        (isBuiltIn ? builtInCardFields : definitions)?.find((f) => f.key === field.key)?.name ||
        field.key;
      const original = field.key === shortcutOriginalColumn && !!n.shortcutTo;
      const text =
        field.expression && !original
          ? cardExpression(
              field.expression,
              n,
              activeLanguage,
              propertyTypes,
              dataDictionary,
              fieldDefinitions,
              metadataValue,
            )
          : value || (field.key === "description" ? $tr(messages.noDescription) : "—");
      return (
        <p key={field.key}>
          {field.showName && <strong>{field.key.startsWith("p:") ? label : $tr(label)}: </strong>}
          {original && linkedNode ? (
            <button
              type="button"
              className="card-original-link"
              title={originalLabel}
              onClick={openOriginal}
            >
              <Crosshair size={15} aria-hidden="true" /> <bdi>{text}</bdi>
            </button>
          ) : (
            <bdi>{text}</bdi>
          )}
        </p>
      );
    });
    const namedOriginal = list.some(
      (field) => field.key === shortcutOriginalColumn && metadataValue(field.key),
    );
    return (
      <>
        {!namedOriginal && shortcutButton}
        {rows}
      </>
    );
  };
  const branchCount = children(tree!.nodes, n.id).length;
  const showTitle = !descriptionFace || (faces.showBackTitle ?? true);
  const cardHeading = showTitle && title;
  const faceContent = (
    <>
      {imageFor(fields)}
      <div className="card-body">
        <div className="card-face-content">
          {contentFor(fields)}
          {!descriptionFace && <TaskCollaborationFields node={n} />}
        </div>
        <QuizFace node={n} back={descriptionFace} />
      </div>
    </>
  );
  return (
    <article
      ref={pickupSurface}
      tabIndex={preview ? -1 : undefined}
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
        (n.id === selected ? "selected" : "") +
        (multiIds.has(n.id) ? " multi-selected" : "")
      }
      data-card-face={preview ? (descriptionFace ? "back" : "front") : undefined}
      style={{ "--node-color": n.color } as React.CSSProperties}
      data-node-id={inspector ? undefined : n.id}
      data-layout-draggable={
        (layoutMovable && system?.canDragLayout && view === "grid") || undefined
      }
      data-task-drop={taskBoardTarget?.zone}
      data-task-drop-axis={
        taskBoardTarget ? (taskBoardTarget.horizontal ? "inline" : "block") : undefined
      }
      data-task-drop-invalid={taskBoardTarget?.invalid || undefined}
      data-arrow-stop={inspector ? undefined : ""}
      data-drop-edge={inspector ? undefined : dropEdge}
      data-motion-key={(inspector ? "inspector-node:" : "node:") + tree?.id + ":" + n.id}
      data-motion-item={!inspector || undefined}
      data-motion-parent={n.parentId || ""}
      data-motion-cut={
        (clipboard?.cut && clipboard.tree === tree?.id && clipboardIds?.has(n.id)) || undefined
      }
      data-motion-copy={
        (clipboard?.root === n.id && clipboard.tree === tree?.id && !clipboard.cut) || undefined
      }
      data-motion-content={n.name + ":" + n.color + ":" + (n.status ?? !!n.done)}
      draggable={
        !taskBoard && canEdit && !favoritesOnly && !flatShortcutView && !inspector && !touchPointer
      }
      onPointerDownCapture={(e) => setTouchPointer(e.pointerType !== "mouse")}
      onTouchStartCapture={() => setTouchPointer(true)}
      onDragStart={(e) => {
        if (
          taskBoard ||
          inspector ||
          !canEdit ||
          favoritesOnly ||
          flatShortcutView ||
          touchPointer
        ) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        e.stopPropagation();
        e.dataTransfer.setData("application/x-aghsan-node", n.id);
        e.dataTransfer.effectAllowed = "move";
        startNodeDrag(n.id, e);
      }}
      onDragOver={inspector || taskBoard ? undefined : (e) => nodeDragOver(e, n)}
      onDragEnd={finishNodeDrag}
      data-drop-invalid={
        !inspector && nodeDropTarget?.id === n.id && nodeDropTarget.invalid ? true : undefined
      }
      data-drop-zone={!inspector && nodeDropTarget?.id === n.id ? nodeDropTarget.zone : undefined}
      onDrop={inspector || taskBoard ? undefined : (e) => drop(e, n)}
      onDoubleClick={
        !preview || staticDetails || !onOpenFullDetails
          ? undefined
          : (event) => {
              if (touchPointer || !isCardBodyTarget(event.target)) return;
              event.preventDefault();
              event.stopPropagation();
              if (!n.shortcutTo || !openNodeShortcut(n)) onOpenFullDetails(n);
            }
      }
      onClick={
        staticDetails || inspector
          ? undefined
          : (event) => {
              if (preview) {
                if (
                  onOpenFullDetails &&
                  touchPointer &&
                  event?.detail > 0 &&
                  isCardBodyTarget(event.target)
                ) {
                  const previous = lastTap.current;
                  const elapsed = event.timeStamp - (previous?.time ?? 0);
                  if (
                    previous?.key === tapIdentity &&
                    elapsed > 0 &&
                    elapsed <= 350 &&
                    Math.hypot(previous.x - event.clientX, previous.y - event.clientY) <= 24
                  ) {
                    lastTap.current = null;
                    event.preventDefault();
                    event.stopPropagation();
                    if (!n.shortcutTo || !openNodeShortcut(n)) onOpenFullDetails(n);
                    return;
                  }
                  lastTap.current = {
                    key: tapIdentity,
                    time: event.timeStamp,
                    x: event.clientX,
                    y: event.clientY,
                  };
                }
                if (selected !== n.id) setSelected(n.id, false);
              } else setSelected(n.id);
            }
      }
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
              enabled={!taskBoard && !layoutMovable}
              pickupSurface={pickupSurface}
              pickupSuppress={pickupSuppress}
              className="card-preview-header"
            >
              <div className="card-preview-controls">
                {layoutMovable && system?.branchActions?.(n.id)}
                {selection}
                {slidePreview && cardHeading}
                {scoreBadge(descriptionFace)}
                <button
                  type="button"
                  className="card-face-indicator"
                  aria-label={$tr(messages.flipCard) + name}
                  aria-pressed={descriptionFace}
                  onClick={(event) => {
                    event.stopPropagation();
                    flip();
                  }}
                >
                  <RotateCw size={14} />
                  <span>{$tr(descriptionFace ? messages.backFace : messages.frontFace)}</span>
                </button>
              </div>
              {!slidePreview && cardHeading}
            </NodeDragHandle>
            <div
              key={`${tree?.id}:${n.id}:${descriptionFace}`}
              className={
                (slidePreview ? "slide-card-scroll" : "grid-card-scroll") + " ui-scroll-region"
              }
              role="region"
              aria-label={name}
              tabIndex={0}
            >
              {metadata}
              {faceContent}
            </div>
            <CardActionFooter
              node={n}
              name={name}
              branchCount={branchCount}
              onShowDetails={onShowDetails}
            />
          </div>
        </div>
      ) : (
        <>
          {selection}
          {imageFor([{ key: "image", showName: false, expression: "" }])}
          <div className="card-body">
            {title}
            {metadata}
            {shortcutButton}
            {staticDetails && (
              <ShortcutBacklinks key={n.id} node={n} onNavigate={onOpenFullDetails} />
            )}
            {description && (
              <p className="description">
                <bdi>{description}</bdi>
              </p>
            )}
            {visibleProps.length > 0 && (
              <details
                onClick={(e) => e.stopPropagation()}
                open={inspector && !staticDetails ? showProps : true}
                onToggle={
                  inspector && !staticDetails
                    ? (e) => setShowProps(e.currentTarget.open)
                    : undefined
                }
              >
                <summary>
                  {$tr(messages.customProperties)}
                  <span>{visibleProps.length}</span>
                </summary>
                <PropertyList
                  node={n}
                  value={visibleProps}
                  types={propertyTypes}
                  definitions={fieldDefinitions}
                />
              </details>
            )}
            <div className="card-footer">
              <span className="muted">
                <CountLabel count={branchCount} label={$tr(messages.branches)} />
              </span>
              <NodeActions node={n} onShowDetails={onShowDetails} />
            </div>
          </div>
        </>
      )}
    </article>
  );
}

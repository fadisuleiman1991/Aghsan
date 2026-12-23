"use client";
import { isPropertyTree } from "../../../../domain/properties/property-tree";
import { TaskCollaborationFields } from "../tasks/TaskCollaboration";
import {
  propertyApplies,
  visibleProperties,
} from "../../../../domain/properties/property-applicability";
import { nodeLevelName } from "../../../../domain/trees/node-levels";
import { isInterfaceConditionColumn } from "../../../app-management/interface-condition-keys";
import { useSystemNodeContext } from "../../../app-management/SystemNodeContext";
import { messages } from "../../../../shared/i18n/translations";
import { isMetaTree } from "../../../../domain/meta/meta-tree";
import { useSavedState } from "../../../preferences/settings-store";
import { usePreferences } from "../../../preferences/preferences";
import {
  defaultCardFaces,
  cardFacesPreferenceKey,
  cardFacesForView,
  cardFields,
  isCardMetadataField,
  cardValue,
  cardExpression,
  cardTemplateParts,
  hasDefaultCardSide,
  hasPreviousQuizPreset,
  studioFace,
} from "../../../../domain/trees/card-faces";
import { shortcutOriginalColumn, shortcutsTo } from "../../../../domain/trees/node-shortcuts";
import type { CardFaces, CardFacesSettings } from "../../../../domain/trees/card-faces";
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
import ReadOnlyPropertyTree, { type PropertyOutlineNode } from "../fields/ReadOnlyPropertyTree";
import { quizOptionValues } from "../../../../domain/trees/quiz-columns";
import { translatedTreeText } from "../../../../domain/trees/translated-tree-text";
import { groupedPropertyFields, type PropertyFieldNode } from "../../property-field-tree";
import { localizedPropertyValue } from "../../../../domain/properties/localized-tree-properties";
import { definitionEntries, type PropertyDefinition } from "../../../../domain/properties/tree-properties";

export default function NodeCard({
  node: n,
  inspector = false,
  dropEdge,
  onShowDetails,
  onOpenFullDetails,
  staticDetails = false,
  taskBoard = false,
  pinchPreview = false,
  taskBoardTarget,
}: {
  node: Node;
  inspector?: boolean;
  onShowDetails?: (node: Node) => void;
  onOpenFullDetails?: (node: Node) => void;
  staticDetails?: boolean;
  taskBoard?: boolean;
  pinchPreview?:boolean;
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
    gridFlipOnClick,
    slideFlipOnClick,
    setSelected,
    $tr,
    types,
    tree,
    openNodeShortcut,
    depth,
    shortcutTarget,
    showProps,
    setShowProps,
    cell,
    cardColumnKeys: keys,
    label: columnLabel,
    builtInCardFields,
    outlineFormat,
  } = useWorkspace();
  const { activeLanguage, dataDictionary } = usePreferences();
  const nodeTypeState = useNodeTypeState();
  const system = useSystemNodeContext();
  const [faceSettings] = useSavedState<CardFacesSettings>(
    cardFacesPreferenceKey(tree?.id),
    defaultCardFaces,
  );
  const faces = cardFacesForView(faceSettings, view === "slides" ? "slides" : "grid");
  const [touchPointer, setTouchPointer] = useState(false);
  const pickupSurface = useRef<HTMLElement>(null);
  const pickupSuppress = useRef(false);
  const cardPress = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  const lastTap = useRef<{ key: string; time: number; x: number; y: number } | null>(null);
  const slidePreview = !inspector && view === "slides";
  const preview = slidePreview || (!inspector && view === "grid");
  const flipOnBody = preview && !staticDetails &&
    (slidePreview ? slideFlipOnClick === true : gridFlipOnClick === true);
  useCardTouchScroll(pickupSurface, preview && !pinchPreview);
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
  const side = descriptionFace ? "back" : "front";
  const studio = studioFace(faces.studio?.[side]);
  const studioActive = preview && !staticDetails && studio.enabled;
  const quizTree = !!nodeTypeState?.quiz;
  const isQuizQuestion = quizTree && n.kind === "item" && !!n.quiz?.prompt.trim();
  const previousQuizPreset = quizTree && hasPreviousQuizPreset(faces);
  const fields = (previousQuizPreset ? defaultCardFaces[side] : faces[side])
    .filter((field) => !field.hidden && !(isQuizQuestion && field.key === "description" &&
      (previousQuizPreset || hasDefaultCardSide(faces, side))));
  const schema = tree?.propertyDefinitions || [];
  const columnDefinitions = definitionEntries(schema);
  const definitions = cardFields(schema, activeLanguage);
  const fieldDefinitions = new Map(
    columnDefinitions.map(({ definition }) => [definition.id, definition]),
  );
  const occurrenceField = (key: string) => isInterfaceConditionColumn(tree?.id,key);
  const visibleProps = [
    ...visibleProperties(n.props, fieldDefinitions, n),
    ...n.shortcutTo ? n.props.filter(p=>occurrenceField("p:"+p.id)) : [],
  ];
  const propertyTypes = new Map(
    columnDefinitions.map(({ definition }) => [definition.id, definition.type]),
  );
  const name = translatedTreeText(n, n.name, activeLanguage, dataDictionary);
  const description = translatedTreeText(n, n.description, activeLanguage, dataDictionary);
  const layoutMovable = !inspector && !!system?.movable?.(n.id);
  const selection = !inspector && (canEdit || layoutMovable) && (
    <label className="card-selection" onClick={(e) => e.stopPropagation()}>
      <NodeSelection id={n.id} name={name} includeBranch={!layoutMovable && !flatShortcutView} />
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
  const available = new Set([...(keys ?? []), ...definitions.map(({ key }) => key),
    ...(builtInCardFields ?? []).map(({ key }) => key)]);
  const metadataValue = (key: string) => available.has(key) ? cell(n, key) : "";
  const additionalValue = (key: string) =>
    !available.has(key) ? "" : keys?.includes(key) ? cell(n, key) : undefined;
  const contentFor = (list: CardFaces["front"]) => {
    const rows = list.map((field) => {
      if (!available.has(field.key)) return null;
      if (field.key === "image") return <React.Fragment key={field.key}>{imageFor([field])}</React.Fragment>;
      const isBuiltIn = isCardMetadataField(field.key);
      if (n.shortcutTo && !isBuiltIn && !occurrenceField(field.key)) return null;
      if (field.key.startsWith("p:") && !occurrenceField(field.key) && !propertyApplies(fieldDefinitions.get(field.key.slice(2)), n)) return null;
      const supplemental = additionalValue(field.key);
      const value = isBuiltIn ? metadataValue(field.key) : supplemental ??
        cardValue(n, field.key, activeLanguage, propertyTypes, dataDictionary, fieldDefinitions);
      // Do not fill the card with inapplicable or private metadata, even if a template was saved.
      if ((isBuiltIn || !definitions.some(({ key }) => key === field.key)) && !value) return null;
      const fieldLabel = (isBuiltIn ? builtInCardFields : definitions)
        ?.find((f) => f.key === field.key)?.name;
      const label = fieldLabel
        ? (field.key.startsWith("p:") ? fieldLabel : $tr(fieldLabel))
        : (keys?.includes(field.key) ? columnLabel(field.key) : field.key);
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
              additionalValue,
            )
          : value || (field.key === "description" ? $tr(messages.noDescription) : "—");
      return (
        <p key={field.key}>
          {field.showName && <strong>{label}: </strong>}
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
  function fullPropertyDetails() {
    const appManaged = (tree?.id?.startsWith("system-") || isPropertyTree(tree)) ?? false;
    const entries = new Map<string, { label: string; value: React.ReactNode }>();
    const legacyByParent = new Map<string | null, PropertyDefinition[]>();
    const allowed = new Set([...(keys ?? []), ...(builtInCardFields ?? []).map(({ key }) => key)]);
    for (const {definition, key, label} of columnDefinitions) {
      if (definition.type === "heading" && propertyApplies(definition, n)) entries.set(key, {label, value:""});
    }
    for (const { key, name: fieldName } of [...definitions, ...(builtInCardFields ?? [])]) {
      if (key.startsWith("p:") && !occurrenceField(key) && !propertyApplies(fieldDefinitions.get(key.slice(2)), n)) continue;
      if (isCardMetadataField(key) && !allowed.has(key)) continue;
      const value = key === "image"
        ? (n.image && !n.shortcutTo ? imageFor([{ key, showName: false, expression: "" }]) : null)
        : key === shortcutOriginalColumn && n.shortcutTo
          ? shortcutButton : key === "name" ? <StyledNodeName node={n} />
            : key === "kind" ? nodeLevelName(n, tree?.nodeLevels, $tr, activeLanguage)
              : key === "description" ? description : additionalValue(key) ??
                cardValue(n, key, activeLanguage, propertyTypes, dataDictionary, fieldDefinitions);
      entries.set(key, { label: key.startsWith("p:") ? fieldName : $tr(fieldName), value });
    }
    for (const key of allowed) {
      if (entries.has(key) || key.startsWith("p:")) continue;
      entries.set(key, { label: columnLabel(key), value: cell(n, key) });
    }
    function addLegacy(props: Node["props"], parent: string | null = null) {
      for (const property of props) {
        const key = "p:" + property.id;
        if (!fieldDefinitions.has(property.id)) {
          entries.set(key, {
            label: property.name,
            value: localizedPropertyValue(n, property, activeLanguage, undefined, dataDictionary),
          });
          const siblings = legacyByParent.get(parent) ?? [];
          siblings.push({ id: property.id, name: property.name,
            type: "text", options: [], children: [] });
          legacyByParent.set(parent, siblings);
        }
        addLegacy(property.children, property.id);
      }
    }
    // Legacy values may predate their schema. Include their real hierarchy in
    // this read-only projection without adding definitions to stored trees.
    function withLegacy(defs: PropertyDefinition[], parent: string | null = null): PropertyDefinition[] {
      return [...defs, ...(legacyByParent.get(parent) ?? [])].map(def => ({
        ...def, children: withLegacy(def.children, def.id),
      }));
    }
    addLegacy(visibleProps);
    if (n.shortcutTo && !entries.has(shortcutOriginalColumn)) {
      entries.set(shortcutOriginalColumn, { label: $tr(messages.nodeShortcutTarget), value: shortcutButton });
    }
    if (tree && !n.shortcutTo && shortcutsTo(tree.nodes, n.id).length) {
      entries.set("shortcutBacklinks", {
        label: $tr(messages.nodeShortcutsToOriginal),
        value: <ShortcutBacklinks key={n.id} node={n} onNavigate={onOpenFullDetails} />,
      });
    }
    const values = [...entries].map(([key, entry]) => {
      // Retain the column's applicability check; use original option boundaries
      // rather than splitting the flattened table text (which may contain dots).
      const options = key === "quizOptions" && typeof entry.value === "string" && entry.value.trim()
        ? quizOptionValues(n, (source) => translatedTreeText(n, source, activeLanguage, dataDictionary))
        : [];
      const value = key === "quizOptions"
        ? options.length ? (
          <ul className="property-outline-options" role="list">
            {options.map((option, index) => <li key={index}><bdi>{option}</bdi></li>)}
          </ul>
        ) : ""
        : entry.value;
      return {
        key, ...entry, value,
        // A populated long-text field is stacked even if its text is short.
        // Empty values use the common inline placeholder in the outline.
        multiline: key === "description" || key === "quizPrompt" || key === "quizOptions" ||
          key === "quizCorrectExplanation" || key === "quizWrongExplanation" ||
          (key.startsWith("p:") && propertyTypes.get(key.slice(2)) === "multiline"),
      };
    });
    // Use the same ID-based property hierarchy as other property surfaces.
    // Value-bearing parents remain items rather than being reduced to headings.
    function toOutline(node: PropertyFieldNode<typeof values[number]>): PropertyOutlineNode {
      return { id: node.key, kind: node.heading ? "heading" : node.field ? "item" : "category", label: node.name,
        value: node.field?.value, multiline: node.field?.multiline, children: node.children.map(toOutline) };
    }
    const groups = groupedPropertyFields(values, withLegacy(schema), $tr, appManaged, activeLanguage)
      .filter(group => group.fields.length)
      .map(group => ({ id: group.id, kind: "category" as const, label: group.label,
        children: group.fields.map(toOutline) }));
    return <ReadOnlyPropertyTree roots={groups} spacing={outlineFormat?.spacing} />;
  }

  const template = faces.templates?.[descriptionFace ? "back" : "front"];
  function templateContent(text: string) {
    const parts = cardTemplateParts(text);
    const originalInTemplate = parts.some((part) => "field" in part && part.field === shortcutOriginalColumn);
    const imageInTemplate = parts.some((part) => "field" in part && part.field === "image");
    return (
      <>
        {!originalInTemplate && shortcutButton}
        {!imageInTemplate && imageFor(fields)}
        <div className="card-face-template" dir="auto">
          {parts.map((part, index) => {
            if ("text" in part) return <React.Fragment key={index}>{part.text}</React.Fragment>;
            const key = part.field;
            if (!available.has(key)) return null;
            if (key === "image") return <React.Fragment key={index}>{imageFor([{ key, showName: false, expression: "" }])}</React.Fragment>;
            if (key === shortcutOriginalColumn) return <React.Fragment key={index}>{shortcutButton}</React.Fragment>;
            const value = isCardMetadataField(key) ? metadataValue(key) : additionalValue(key) ??
              cardValue(n, key, activeLanguage, propertyTypes, dataDictionary, fieldDefinitions);
            return value ? <bdi key={index}>{value}</bdi> : null;
          })}
        </div>
      </>
    );
  }
  const branchCount = children(tree!.nodes, n.id).length;
  const canZoomBranch = (view === "grid" || view === "slides") && !inspector && !staticDetails &&
    !favoritesOnly && !flatShortcutView && !n.shortcutTo && branchCount > 0;
  const showTitle = previousQuizPreset || (descriptionFace ? faces.showBackTitle : faces.showFrontTitle) !== false;
  const cardHeading = showTitle && title;
  const templatedFace = !!template?.trim();
  const legacyMedia = isQuizQuestion && !templatedFace && (previousQuizPreset ||
    hasDefaultCardSide(faces, side));
  const faceContent = (
    <>
      {legacyMedia && imageFor(fields)}
      <div className="card-body">
        <div className="card-face-content">
          {templatedFace ? templateContent(template!) : contentFor(legacyMedia ? fields.filter(({ key }) => key !== "image") : fields)}
          {!descriptionFace && <TaskCollaborationFields node={n} />}
        </div>
        <QuizFace node={n} back={descriptionFace} allowUngraded={isQuizQuestion} />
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
      data-card-studio-active={studioActive || undefined}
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
        !pinchPreview && !studioActive && !taskBoard && canEdit && !favoritesOnly && !flatShortcutView && !inspector && !touchPointer
      }
      onPointerDownCapture={(e) => {
        setTouchPointer(e.pointerType !== "mouse");
        if (flipOnBody && e.button === 0 && e.isPrimary) {
          cardPress.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
        }
      }}
      onPointerMoveCapture={(e) => {
        const press = cardPress.current;
        if (press?.id === e.pointerId &&
          Math.hypot(e.clientX - press.x, e.clientY - press.y) >= 8) {
          press.moved = true;
          lastTap.current = null;
        }
      }}
      onPointerCancelCapture={(e) => {
        if (cardPress.current?.id === e.pointerId) {
          cardPress.current.moved = true;
          lastTap.current = null;
        }
      }}
      onKeyDown={flipOnBody ? (event) => {
        // Enter remains the workspace's selection shortcut.
        if (event.key !== " " || event.repeat || event.target !== event.currentTarget ||
          event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        event.stopPropagation();
        if (selected !== n.id) setSelected(n.id, false);
        flip();
      } : undefined}
      onTouchStartCapture={(event) => {
        setTouchPointer(true);
        if (event.touches.length > 1) {
          if (cardPress.current) cardPress.current.moved = true;
          lastTap.current = null;
        }
      }}
      onDragStart={(e) => {
        if (
          studioActive ||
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
        if (cardPress.current) cardPress.current.moved = true;
        lastTap.current = null;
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
        !preview || staticDetails || studioActive || (!onOpenFullDetails && !canZoomBranch)
          ? undefined
          : (event) => {
              if (touchPointer || !isCardBodyTarget(event.target)) return;
              event.preventDefault();
              event.stopPropagation();
              if (canZoomBranch) depth(n, false);
              else if (!n.shortcutTo || !openNodeShortcut(n)) onOpenFullDetails?.(n);
            }
      }
      onClick={
        staticDetails || inspector
          ? undefined
          : (event) => {
              if (preview) {
                if (studioActive) return;
                const body = isCardBodyTarget(event?.target ?? null);
                const moved = flipOnBody && cardPress.current?.moved;
                cardPress.current = null;
                if (
                  !moved &&
                  onOpenFullDetails &&
                  touchPointer &&
                  event?.detail > 0 &&
                  body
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
                if (flipOnBody && body && !moved && (touchPointer || (event?.detail ?? 1) <= 1))
                  flip();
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
            {studioActive ? (
              <MediaPreview key={tapIdentity + ":" + side} src={n.shortcutTo ? "" : n.image || ""} label={name}
                studio={{ settings: studio, flip, activate: () => { if (selected !== n.id) setSelected(n.id, false); } }} priority={slidePreview} />
            ) : <>
              <NodeDragHandle
                id={n.id}
                activation="hold"
                touchPickup={view === "grid"}
                enabled={!pinchPreview && !taskBoard && !layoutMovable}
                pickupSurface={pickupSurface}
                pickupSuppress={pickupSuppress}
                className="card-preview-header"
              >
                <div className="card-preview-controls">
                  {layoutMovable && system?.branchActions?.(n.id)}
                  {selection}
                  <span className="card-representation-icon" role="img" title={nodeLevelName(n, tree?.nodeLevels, $tr, activeLanguage)}
                    aria-label={nodeLevelName(n, tree?.nodeLevels, $tr, activeLanguage)}>
                    {n.kind === "category" ? <Folder size={17} /> : <Box size={17} />}
                  </span>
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
            </>}
          </div>
        </div>
      ) : (
        <>
          {selection}
          {!staticDetails && imageFor([{ key: "image", showName: false, expression: "" }])}
          <div className="card-body">
            {!staticDetails && title}
            {!staticDetails && metadata}
            {!staticDetails && shortcutButton}
            {staticDetails && fullPropertyDetails()}
            {!staticDetails && description && (
              <p className="description">
                <bdi>{description}</bdi>
              </p>
            )}
            {!staticDetails && visibleProps.length > 0 && (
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
                  {$tr(isPropertyTree(tree) || tree?.id.startsWith("system-") ? messages.treeTypeProperties : messages.customProperties)}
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

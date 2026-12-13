"use client";
import { messages } from "../../../shared/i18n/translations";
import { ChevronLeft, Home } from "lucide-react";
import { Fragment } from "react";
import { nodePath } from "../../../domain/trees/model";
import { translatedTreeText } from "../../../domain/trees/translated-tree-text";
import { usePreferences } from "../../preferences/preferences";
import { useWorkspace } from "../../../workspace/context";

export default function Breadcrumb() {
  const { setScope, setSelected, $tr, scope, current, tree, owned, view } =
    useWorkspace();
  const { activeLanguage, dataDictionary } = usePreferences();
  if (!tree) return null;
  const nodes = tree.nodes;
  const path = nodePath(nodes, current?.id || scope);
  function goTo(id: string | null) {
    const scopePath = nodePath(nodes, scope);
    const targetIndex = id === null ? -1 : scopePath.findIndex((node) => node.id === id);
    const returning = scope && (id === null || (targetIndex >= 0 && targetIndex < scopePath.length - 1));
    setScope(id);
    // On the way out, show the branch we just left, not an unrelated first card.
    setSelected(returning && (view === "grid" || view === "slides")
      ? scopePath[targetIndex + 1]?.id ?? id
      : id);
  }
  return (
    <nav className="breadcrumb" data-focus-group="path" aria-label={$tr(messages.currentNodePath)}>
      <button
        type="button"
        onClick={() => goTo(null)}
        aria-current={path.length ? undefined : "location"}
      >
        <Home size={14} />
        {$tr(messages.treeRoot)}
      </button>
      {path.map((node, index) => (
        <Fragment key={node.id}>
          <ChevronLeft
            size={13}
            className="breadcrumb-separator"
            aria-hidden="true"
          />
          <button
            type="button"
            title={translatedTreeText(node, node.name, activeLanguage, dataDictionary)}
            aria-current={index === path.length - 1 ? "location" : undefined}
            onClick={() => goTo(node.id)}
          >
            <bdi>{translatedTreeText(node, node.name, activeLanguage, dataDictionary)}</bdi>
          </button>
        </Fragment>
      ))}
      <span className="breadcrumb-hint">
        {owned
          ? $tr(messages.dragANodeOntoAnotherToMove)
          : $tr(messages.readOnlyView)}
      </span>
    </nav>
  );
}

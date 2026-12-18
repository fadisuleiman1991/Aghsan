"use client";
import { Crosshair, Link2 } from "lucide-react";
import { nodePath, type Node } from "../../../../domain/trees/model";
import { translatedTreeText } from "../../../../domain/trees/translated-tree-text";
import { messages as m } from "../../../../shared/i18n/translations";
import { useWorkspace } from "../../../../workspace/context";
import { usePreferences } from "../../../preferences/preferences";

export default function ShortcutInspector({ node }: { node: Node }) {
  const { tree, $tr, shortcutTarget, openNodeShortcut } = useWorkspace();
  const { activeLanguage, dataDictionary } = usePreferences();
  const title = (item: Node) => translatedTreeText(item, item.name, activeLanguage, dataDictionary);
  const target = shortcutTarget(node);
  const original = target && title(target);
  const path = target && tree ? nodePath(tree.nodes, target.parentId).map(title).join(" / ") : "";

  return (
    <article className="inspector-shortcut">
      <div className="inspector-shortcut-heading">
        <Link2 size={16} aria-hidden="true" />
        <div>
          <span className="muted">{$tr(m.nodeShortcut)}</span>
          <h3>
            <bdi>{title(node)}</bdi>
          </h3>
        </div>
      </div>
      {target ? (
        <div className="inspector-shortcut-origin">
          <span className="muted">{$tr(m.nodeShortcutTarget)}</span>
          <div className="inspector-shortcut-origin-row">
            <bdi>{original}</bdi>
            <button
              type="button"
              className="icon-button shortcut-original-icon"
              title={$tr(m.nodeShortcutOpen)}
              aria-label={$tr(m.nodeShortcutOpen) + ": " + original}
              onClick={() => openNodeShortcut(node)}
            >
              <Crosshair size={16} aria-hidden="true" />
            </button>
          </div>
          {path && (
            <small className="muted">
              <bdi>{path}</bdi>
            </small>
          )}
        </div>
      ) : (
        <p className="muted">{$tr(m.nodeShortcutMissing)}</p>
      )}
    </article>
  );
}

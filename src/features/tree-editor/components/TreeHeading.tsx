"use client";
import { libraryName } from "../../../domain/library/localized-library-name";
import { usePreferences } from "../../preferences/preferences";
import { messages } from "../../../shared/i18n/translations";
import { isMetaTree } from "../../../domain/meta/meta-tree";
import CountLabel from "../../../shared/ui/CountLabel";
import { useWorkspace } from "../../../workspace/context";

export default function TreeHeading() {
  const { activeType, $tr, tree, trees } = useWorkspace();
  const { activeLanguage } = usePreferences();
  if (!tree) return null;
  const meta = isMetaTree(tree);
  const title = meta ? $tr(messages.advancedManagement) : libraryName({ name: tree.name, localizedName: tree.localizedName ?? trees.find((item) => item.id === tree.id)?.localizedName }, activeLanguage);
  const type = meta ? $tr(messages.advancedManagement) : $tr(activeType.name);

  return (
    <div className="tree-heading workspace-tree-summary">
      <h1 className="tree-title" title={title}><bdi>{title}</bdi></h1>
      <div className="workspace-tree-meta">
        <span className="workspace-tree-type" title={type}>
          <span style={{ color: tree.color || activeType.color }} aria-hidden="true">
            {activeType.icon}
          </span>
          <bdi>{type}</bdi>
        </span>
        <span className="separator" aria-hidden="true">·</span>
        <CountLabel count={tree.nodes.length} label={$tr(messages.nodes)} />
      </div>
    </div>
  );
}

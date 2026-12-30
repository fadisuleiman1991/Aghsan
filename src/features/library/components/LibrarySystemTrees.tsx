"use client";
import { useWorkspace } from "../../../workspace/context";
import { groupSystemTreeOptions, type SystemTreeDestination } from "../../app-management/system-tree-options";
import type { StemTreeOption } from "../hooks/useLibraryCatalogGroups";

/** Generated origin trees follow the same destination navigation as the menu.
 * They are deliberately neither draggable nor server library records. */
export default function LibrarySystemTrees({ items, onOpen, active }: {
  items: readonly StemTreeOption[];
  onOpen?: (destination: SystemTreeDestination) => void;
  active?: SystemTreeDestination | null;
}) {
  const { $tr, busy } = useWorkspace();
  if (!onOpen) return null;
  return <>{groupSystemTreeOptions(items).map(group=><section key={group.id} className="origin-library-section" aria-label={$tr(group.label)}>
    <div className="library-label"><span><group.icon size={16} aria-hidden="true"/>{$tr(group.label)}</span></div>
    {group.items.map(({ id, label, icon: Icon }) => (
    <div key={id} className="library-entry">
      <button type="button" className={"library-tree " + (active === id ? "active" : "")}
        data-library-system-tree={id} aria-current={active === id ? "page" : undefined}
        style={{ paddingInlineStart: 32 }}
        title={$tr(label)} aria-label={$tr(label)} disabled={busy}
        onClick={() => onOpen(id)}>
        <span><Icon size={16} aria-hidden="true" /></span>
        <span><bdi>{$tr(label)}</bdi></span>
      </button>
    </div>
  ))}</section>)}</>;
}

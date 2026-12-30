"use client";
import ActionButton from "../../shared/ui/ActionButton";
import { messages as m } from "../../shared/i18n/translations";
import { useWorkspace } from "../../workspace/context";
import { type SystemTreeDestination } from "./system-tree-options";
import { canAccessCodeTree } from "../../shared/accounts/user";
import { visibleSystemTreeOptions, groupSystemTreeOptions } from "./system-tree-options";

export default function SystemTreePicker({
  onOpen,
  onLibrary,
}: {
  onOpen: (kind: Exclude<SystemTreeDestination, "library">) => void;
  onLibrary: () => void;
}) {
  const { $tr, user } = useWorkspace();
  const systemTreeOptions = visibleSystemTreeOptions(canAccessCodeTree(user), !!user && !user.must_change);
  return (
    <div className="operation-menu embedded">
      {groupSystemTreeOptions(systemTreeOptions).map(group=> <div key={group.id} className="operation-group" role="group" aria-label={$tr(group.label)}>
        <label>{$tr(group.label)}</label>
        {group.items.map(({ id, icon: Icon, label }) => (
          <ActionButton
            type="button"
            key={id}
            onClick={() => (id === "library" ? onLibrary() : onOpen(id))}
          >
            <Icon size={17} aria-hidden="true" />
            {$tr(label)}
          </ActionButton>
        ))}
      </div>)}
    </div>
  );
}

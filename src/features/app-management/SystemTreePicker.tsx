"use client";
import ActionButton from "../../shared/ui/ActionButton";
import { messages as m } from "../../shared/i18n/translations";
import { useWorkspace } from "../../workspace/context";
import { type SystemTreeKind } from "./system-tree-model";
import { systemTreeOptions } from "./system-tree-options";

export default function SystemTreePicker({
  onOpen,
  onLibrary,
}: {
  onOpen: (kind: SystemTreeKind) => void;
  onLibrary: () => void;
}) {
  const { $tr } = useWorkspace();
  return (
    <div className="operation-menu embedded">
      <div className="operation-group" role="group" aria-label={$tr(m.systemTreesLabel)}>
        {systemTreeOptions.map(({ id, icon: Icon, label }) => (
          <ActionButton
            type="button"
            key={id}
            onClick={() => (id === "library" ? onLibrary() : onOpen(id))}
          >
            <Icon size={17} aria-hidden="true" />
            {$tr(label)}
          </ActionButton>
        ))}
      </div>
    </div>
  );
}

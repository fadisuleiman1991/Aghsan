"use client";
import { Archive, FileDown, ListChecks } from "lucide-react";
import { isMetaTree } from "../../../domain/meta/meta-tree";
import { messages } from "../../../shared/i18n/translations";
import ActionButton from "../../../shared/ui/ActionButton";
import { useWorkspace } from "../../../workspace/context";
import { selectionFromManagement } from "../archive-dialog-mode";

type ExportDestination = "export" | "exportLibrarySelected" | "exportLibraryAll";

export function useLibraryExportScope() {
  const { tree, multiIds, openChildModal, busy, dirty, setError } = useWorkspace();
  if (!tree || !isMetaTree(tree)) return null;
  const selected = selectionFromManagement(tree.nodes, multiIds);
  const hasSelection = selected.folders.length + selected.trees.length > 0;
  const options = [
    { destination: "export", label: messages.exportManagementTree, disabled: busy, icon: FileDown },
    {
      destination: "exportLibrarySelected",
      label: messages.exportSelectedTrees,
      disabled: busy || !hasSelection,
      icon: ListChecks,
    },
    {
      destination: "exportLibraryAll",
      label: messages.exportAllTrees,
      disabled: busy,
      icon: Archive,
    },
  ] as const;
  function open(next: ExportDestination) {
    if (options.find((option) => option.destination === next)?.disabled) return;
    if (dirty && next !== "export") {
      setError(messages.libraryArchiveSaveFirst);
      return;
    }
    openChildModal(next);
  }
  return { options, open };
}

export default function LibraryTransferScope() {
  const { modal, $tr } = useWorkspace();
  const scope = useLibraryExportScope();
  if (!scope || modal !== "exportScope") return null;
  return (
    <div className="operation-menu embedded">
      <div className="operation-group" role="group" aria-label={$tr(messages.export)}>
        {scope.options.map(({ destination, label, disabled, icon: Icon }) => (
          <ActionButton
            key={destination}
            disabled={disabled}
            onClick={() => scope.open(destination)}
          >
            <Icon aria-hidden="true" />
            {$tr(label)}
          </ActionButton>
        ))}
      </div>
    </div>
  );
}

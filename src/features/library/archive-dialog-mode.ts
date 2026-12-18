import type { ArchiveSelection } from "../../domain/library/archive-selection";

export function libraryArchiveMode(modal: string | null) {
  switch (modal) {
    case "exportLibrarySelected":
      return { operation: "export", scope: "selected" } as const;
    case "exportLibraryAll":
      return { operation: "export", scope: "all" } as const;
    default:
      return null;
  }
}

export function selectionFromManagement(
  nodes: readonly { id: string; kind: string }[],
  selected: ReadonlySet<string>,
): ArchiveSelection {
  const result: ArchiveSelection = { folders: [], trees: [] };
  for (const { id, kind } of nodes) {
    if (!selected.has(id)) continue;
    if (kind === "category" && id.startsWith("folder:")) result.folders.push(id.slice(7));
    if (kind === "item" && id.startsWith("tree:")) result.trees.push(id.slice(5));
  }
  return result;
}

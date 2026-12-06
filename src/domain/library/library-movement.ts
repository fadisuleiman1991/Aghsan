import { messages } from "../../shared/i18n/translations";
import type { Node } from "../trees/model";
import type { LibraryFolder } from "./library-folders";
import type { LibraryTree } from "../../features/library/library-view";
import { dataColors } from "../../shared/theme/colors";
export function libraryNodes(
  folders: LibraryFolder[],
  trees: LibraryTree[],
  order: Record<string, number> = {},
): Node[] {
  const base = {
    description: "",
    image: "",
    props: [],
    color: dataColors.node,
  };
  return [
    ...folders.map((f) => ({
      ...base,
      id: "folder:" + f.id,
      parentId: f.parent ? "folder:" + f.parent : null,
      kind: "category" as const,
      name: f.name,
      order: f.sort_order,
    })),
    ...trees.map((t, i) => ({
      ...base,
      id: "tree:" + t.id,
      parentId: t.folder ? "folder:" + t.folder : null,
      kind: "item" as const,
      name: t.name,
      order: order[t.id] ?? i,
    })),
  ];
}

export function validateLibraryMovement(nodes: Node[]) {
  if (nodes.some((n) => n.parentId && !n.parentId.startsWith("folder:")))
    throw Error(messages.libraryItemsCanOnlyBePlacedInside);
  return nodes;
}

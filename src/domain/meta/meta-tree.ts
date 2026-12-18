import { messages } from "../../shared/i18n/translations";
import { validateNodes, type Node, type Tree } from "../trees/model";

export const metaTreeId = (owner: string) => "meta_" + owner;
export const isMetaTree = (tree: Pick<Tree, "id"> | null | undefined) =>
  !!tree?.id?.startsWith("meta_");

// A real tree is a leaf in the library, even though its own content has children.
export function validateMetaNodes(input: unknown): Node[] {
  const nodes = validateNodes(input);
  const byId = new Map(nodes.map((n) => [n.id, n]));
  for (const n of nodes) {
    if (n.parentId && byId.get(n.parentId)?.kind !== "category")
      throw Error(messages.foldersAndTreesCanOnlyBePlaced);
    const resource = n.metaSource || n.id;
    if (
      (resource.startsWith("folder:") && n.kind !== "category") ||
      (resource.startsWith("tree:") && n.kind !== "item")
    )
      throw Error(messages.theKindOfAnExistingFolderOr);
  }
  return nodes;
}

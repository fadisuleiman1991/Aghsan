import { validateNodes } from "../../domain/trees/model";
import type { Node, Tree } from "../../domain/trees/model";
import type { PropertyDefinition } from "../../domain/properties/tree-properties";
import { messages } from "../../shared/i18n/translations";
import { translateTreeData } from "../tree-editor/translate-tree-data";
import { importIntoTree } from "./import-into-tree";

export type ImportInsertion = ReturnType<typeof importIntoTree>;

type ImportDestination = {
  tree: Tree;
  parent: string | null;
  position: number;
  assertCurrent: () => void;
};

type ImportPreparation = {
  previewNodes: Node[];
  definitions: PropertyDefinition[] | undefined;
  destination: ImportDestination | null;
  automaticTranslation: boolean;
  images: Record<string, string>;
  uploaded: Record<string, string>;
};

async function uploadImages(
  nodes: Node[],
  images: Record<string, string>,
  uploaded: Record<string, string>,
) {
  for (const node of nodes) {
    const data = images[node.id];
    if (!data) continue;
    if (!uploaded[node.id]) {
      const response = await fetch(data);
      const blob = await response.blob();
      const form = new FormData();
      form.append(
        "file",
        new File([blob], "imported-image.png", { type: blob.type }),
      );
      const upload = await fetch("/api/media", { method: "POST", body: form });
      const result = (await upload.json()) as { url: string; error?: string };
      if (!upload.ok) throw Error(result.error || messages.imageUploadFailed);
      uploaded[node.id] = result.url;
    }
    node.image = uploaded[node.id];
  }
}

export async function prepareImport({
  previewNodes,
  definitions,
  destination,
  automaticTranslation,
  images,
  uploaded,
}: ImportPreparation): Promise<
  | { kind: "new"; nodes: Node[] }
  | { kind: "insertion"; insertion: ImportInsertion }
> {
  let nodes = structuredClone(previewNodes);
  // Validate the target before translation or file uploads.
  destination?.assertCurrent();
  const insertion = destination
    ? importIntoTree(
        destination.tree,
        nodes,
        definitions,
        destination.parent,
        destination.position,
      )
    : null;
  if (automaticTranslation) {
    nodes = await translateTreeData(
      validateNodes(nodes),
      definitions,
      destination?.tree.id,
    );
    destination?.assertCurrent();
  }
  await uploadImages(nodes, images, uploaded);
  if (!insertion) return { kind: "new", nodes };

  destination?.assertCurrent();
  const byId = new Map(insertion.nodes.map((node) => [node.id, node]));
  for (const node of nodes) {
    const mapped = byId.get(insertion.idMap.get(node.id)!);
    if (!mapped) throw Error(messages.couldNotCompleteTheOperation);
    mapped.image = node.image;
    if (automaticTranslation) mapped.dataTranslations = node.dataTranslations;
  }
  return { kind: "insertion", insertion };
}

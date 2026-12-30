import { validateNodes } from "../../domain/trees/model";
import type { Node, Tree } from "../../domain/trees/model";
import type { PropertyDefinition } from "../../domain/properties/tree-properties";
import { messages } from "../../shared/i18n/translations";
import { translateTreeData } from "../tree-editor/translate-tree-data";
import { importIntoTree } from "./import-into-tree";
import {planMatchedImport,type ImportMode,type ImportPresence} from "./import-match";
import {propertyFileMediaId,remapTreeMedia,treeMediaIds} from "../../domain/properties/typed-property-values";
import type {ArchiveMedia} from "./data-import-zip";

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
  mode?: ImportMode;
  presence?: ImportPresence;
  plannedInsertion?: ImportInsertion;
  archiveMedia?:ArchiveMedia;
  archiveProgress?: (done:number,total:number)=>void;
  validatePrepared?: (candidate: {nodes:Node[]; definitions?:PropertyDefinition[]; insertion?:ImportInsertion}, phase?:"before"|"after") => Promise<void>;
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
      form.append("file", new File([blob], "imported-image.png", { type: blob.type }));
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
  validatePrepared,
  mode="add",presence={},plannedInsertion,archiveMedia,archiveProgress,
}: ImportPreparation): Promise<
  { kind: "new"; nodes: Node[] } | { kind: "insertion"; insertion: ImportInsertion }
> {
  let nodes = structuredClone(previewNodes);
  // Validate the target before translation or file uploads.
  destination?.assertCurrent();
  const insertion = destination
    ? plannedInsertion ? structuredClone(plannedInsertion) : mode==="add" ? importIntoTree(destination.tree, nodes, definitions, destination.parent, destination.position)
      : planMatchedImport(destination.tree,nodes,definitions,destination.parent,presence,mode,new Set(Object.keys(images)))
    : null;
  if (automaticTranslation) {
    nodes = await translateTreeData(validateNodes(nodes), definitions, destination?.tree.id);
    destination?.assertCurrent();
  }
  if(validatePrepared){
    await validatePrepared({nodes:insertion?.nodes??nodes,definitions:insertion?.propertyDefinitions??definitions,...(insertion?{insertion}:{})},"before");
    destination?.assertCurrent();
  }
  await uploadImages(nodes, images, uploaded);
  let finalNodes=insertion?.nodes??nodes;
  if(archiveMedia){
    const used=new Set(treeMediaIds(finalNodes)),remap=new Map<string,string>();
    const entries=Object.entries(archiveMedia);let done=0;
    archiveProgress?.(0,entries.length);
    for(const [url,file] of entries){
      const id=propertyFileMediaId(url);
      if(!id||!used.has(id))continue;
      destination?.assertCurrent();
      if(!uploaded[url]){
        const form=new FormData();form.append("file",file,file.name);
        const response=await fetch("/api/media",{method:"POST",body:form});
        const result=await response.json() as {url:string;error?:string};
        if(!response.ok||!propertyFileMediaId(result.url))throw Error(result.error||messages.imageUploadFailed);
        uploaded[url]=result.url;
      }
      remap.set(id,propertyFileMediaId(uploaded[url])!);
      archiveProgress?.(++done,entries.length);
    }
    finalNodes=finalNodes.map(n=>remapTreeMedia(n,remap));
    if(insertion)insertion.nodes=finalNodes;else nodes=finalNodes;
  }
  if (!insertion) {
    if(archiveMedia)await validatePrepared?.({nodes,definitions},"after");
    return { kind: "new", nodes };
  }

  destination?.assertCurrent();
  const byId = new Map(insertion.nodes.map((node) => [node.id, node]));
  for (const node of nodes) {
    const mapped = byId.get(insertion.idMap.get(node.id)!);
    if (!mapped) throw Error(messages.couldNotCompleteTheOperation);
    if(images[node.id])mapped.image = node.image;
    if (automaticTranslation) mapped.dataTranslations = node.dataTranslations;
  }
  if(archiveMedia)await validatePrepared?.({nodes:insertion.nodes,definitions:insertion.propertyDefinitions,insertion},"after");
  destination?.assertCurrent();
  return { kind: "insertion", insertion };
}

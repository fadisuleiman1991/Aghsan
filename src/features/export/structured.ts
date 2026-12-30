import { download } from "../../infrastructure/browser/download";
import { iconData } from "../../infrastructure/browser/export-image";
import type { ExportSettings as Options } from "./export-data";

import { inferDefinitions } from "../../domain/properties/tree-properties";
import type { Node, Tree } from "../../domain/trees/model";
import { exportObject, toYaml, toTxt } from "./export-data";

export function downloadJson(tree: Tree) {
  download(
    new Blob(
      [
        JSON.stringify(
          {
            format: "aghsan-v1",
            name: tree.name,
            type: tree.type,
            color: tree.color,
            propertyDefinitions: tree.propertyDefinitions || inferDefinitions(tree.nodes),
            nodes: tree.nodes,
            taskStages: tree.taskStages,
            nodeLevels: tree.nodeLevels,
            relationTypes: tree.relationTypes,
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    ),
    tree.name + ".json",
  );
}

export async function createStructured(tree: Tree, format: string, o: Options,displayValue?:(node:Node,key:string)=>string|undefined) {
  if (format === "txt")
    return new Blob([toTxt(tree, o, window.location.origin)], { type: "text/plain;charset=utf-8" });
  const data = exportObject(tree, o.fields, window.location.origin, o.orderedRows,displayValue,o.sourceDepths);
  if (o.imageMode === "icon" && o.fields.includes("image"))
    for (const node of data.nodes)
      if (node.image) node.image = (await iconData(String(node.image))).url;
  return new Blob([format === "yaml" ? toYaml(data) : JSON.stringify(data, null, 2)], {
    type: format === "yaml" ? "application/yaml" : "application/json",
  });
}
export async function downloadStructured(tree: Tree, format: string, o: Options,displayValue?:(node:Node,key:string)=>string|undefined) {
  download(await createStructured(tree, format, o,displayValue), tree.name + "." + format);
}

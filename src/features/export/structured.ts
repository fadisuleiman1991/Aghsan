import { download } from "../../infrastructure/browser/download";
import { iconData } from "../../infrastructure/browser/export-image";
import type { ExportSettings as Options } from "./export-data";

import { inferDefinitions } from "../../domain/properties/tree-properties";
import type { Tree } from "../../domain/trees/model";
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
            propertyDefinitions:
              tree.propertyDefinitions || inferDefinitions(tree.nodes),
            nodes: tree.nodes,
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

export async function downloadStructured(
  tree: Tree,
  format: string,
  o: Options,
) {
  if (format === "txt") {
    download(
      new Blob([toTxt(tree, o, window.location.origin)], {
        type: "text/plain;charset=utf-8",
      }),
      tree.name + ".txt",
    );
    return;
  }
  const data = exportObject(tree, o.fields, window.location.origin);
  if (o.imageMode === "icon" && o.fields.includes("image"))
    for (const node of data.nodes)
      if (node.image) node.image = (await iconData(String(node.image))).url;
  download(
    new Blob(
      [format === "yaml" ? toYaml(data) : JSON.stringify(data, null, 2)],
      { type: format === "yaml" ? "application/yaml" : "application/json" },
    ),
    tree.name + "." + format,
  );
}

import { propertyFileMediaId,propertyMediaIds,treeMediaIds } from "../../domain/properties/typed-property-values";
import { findNodeProperty } from "../../domain/properties/localized-tree-properties";
import { propertyValues } from "../../domain/properties/multiple-property-values";
import type { ArchiveSelection } from "../../domain/library/archive-selection";
import { decodeLibraryArchive } from "../../domain/library/library-archive";
import { download } from "../../infrastructure/browser/download";
import type { Language } from "../../shared/i18n/locales";
import { messages } from "../../shared/i18n/translations";
import type { ExportSettings } from "./export-data";
import type { ExportLanguage } from "./localize-export";
import { projectExport } from "./prepare-export";
import { packageDocuments, reserveDocumentName, safeDocumentName } from "../library/document-zip";
import { readLibraryExport } from "../library/library-archive-client";
import { definitionColumns } from "../../domain/properties/tree-properties";
import type { Tree } from "../../domain/trees/model";

export async function exportLibraryDocuments({
  format,
  selection,
  options,
  language,
  columns,
  target,
  rootName,
}: {
  format: string;
  selection: ArchiveSelection | null;
  options: ExportSettings;
  language: Language;
  columns: string[];
  target?: ExportLanguage;
  rootName: string;
}) {
  const { archive, files: attachments } = decodeLibraryArchive(await readLibraryExport(selection));
  const entries: Record<string, Uint8Array> = Object.create(null);
  const empty = new Uint8Array();
  const root = safeDocumentName(rootName) + "/";
  entries[root] = empty;
  const used = new Set<string>();
  const mediaIds = new Set<string>();
  const folders = new Map(archive.folders.map((f) => [f.id, f]));
  const paths = new Map<string, string>();
  function folderPath(id: string): string {
    const existing = paths.get(id);
    if (existing) return existing;
    const f = folders.get(id)!;
    const parent = f.parent ? folderPath(f.parent) : root;
    const name = target ? f.variants[target.code] || f.name : f.name;
    const path = reserveDocumentName(name, parent, used) + "/";
    entries[path] = empty;
    paths.set(id, path);
    return path;
  }
  for (const f of archive.folders.slice().sort((a, b) => a.order - b.order)) folderPath(f.id);
  const extensions =
    format === "word-pdf"
      ? [".docx", ".pdf"]
      : format === "word"
        ? [".docx"]
        : format === "excel"
          ? [".xlsx"]
          : ["." + format];
  for (const t of archive.trees.slice().sort((a, b) => a.order - b.order)) {
    const tree: Tree = {
      id: t.id,
      owner: "",
      folder: t.folder,
      name: t.name,
      type: t.type,
      color: t.color,
      visibility: "private",
      pending: 0,
      version: 1,
      updated: 0,
      nodes:
        options.includeShortcuts === false ? t.nodes.filter((node) => !node.shortcutTo) : t.nodes,
      propertyDefinitions: t.definitions,
      nodeLevels: t.nodeLevels,
      relationTypes: t.relationTypes,
      localizedName: { source: t.name, variants: t.variants },
    };
    const { source, output, localized } = projectExport(
      format,
      tree,
      options,
      language,
      () => tree.nodes,
      target,
    );
    const stem = reserveDocumentName(
      output.name,
      t.folder ? folderPath(t.folder) : root,
      used,
      extensions,
    );
    if (format === "word" || format === "word-pdf") {
      const { createWord } = await import("./word");
      entries[stem + ".docx"] = new Uint8Array(
        await (await createWord(output, localized)).arrayBuffer(),
      );
    }
    if (format === "pdf" || format === "word-pdf") {
      const { createArchivePdf } = await import("./archive-pdf");
      entries[stem + ".pdf"] = new Uint8Array(
        await (await createArchivePdf(output, localized)).arrayBuffer(),
      );
    }
    if (format === "excel") {
      // Excel canonical hidden metadata includes the complete source props.
      for(const id of treeMediaIds(source.nodes))mediaIds.add(id);
      const { createExcel } = await import("./excel");
      const propIds = new Set(
        definitionColumns(output.propertyDefinitions || []).map((x) => "p:" + x.definition.id),
      );
      const effective = columns.filter((k) => !k.startsWith("p:") || propIds.has(k));
      entries[stem + ".xlsx"] = new Uint8Array(
        await (
          await createExcel(
            output,
            effective.length ? effective : ["name"],
            options.sum,
            localized.language,
            {...localized,wordItemsBeforeCategories:false},
            source,
            target?.messages,
          )
        ).arrayBuffer(),
      );
    }
    if (["json", "yaml", "txt"].includes(format)) {
      if(format!=="txt"){
        if(options.fields.includes("props"))for(const id of propertyMediaIds(output.nodes))mediaIds.add(id);
        if(options.fields.includes("image")&&options.imageMode!=="icon")
          for(const node of output.nodes){const id=propertyFileMediaId(node.image);if(id)mediaIds.add(id);}
        for(const field of options.fields.filter(f=>f.startsWith("p:")))
          for(const node of output.nodes)
            for(const value of propertyValues(findNodeProperty(node.props,field.slice(2)))){
              const id=propertyFileMediaId(value);if(id)mediaIds.add(id);
            }
      }
      const { createStructured } = await import("./structured");
      entries[stem + "." + format] = new Uint8Array(
        await (await createStructured(output, format, localized)).arrayBuffer(),
      );
    }
  }
  // Include only the attachments actually referenced by portable structured
  // data (or Excel's hidden structure), not by omitted fields.
  const media=archive.media.filter(m=>mediaIds.has(m.id));
  if (media.length) {
    entries[root + ".aghsan/"] = empty;
    entries[root + ".aghsan/media/"] = empty;
    entries[root + ".aghsan/media.json"] = new TextEncoder().encode(JSON.stringify(media));
    for (const m of media)
      entries[root + ".aghsan/media/" + m.id] = attachments["media/" + m.id];
  }
  if (Object.keys(entries).length === 1 && selection)
    throw Error(messages.libraryArchiveEmptySelection);
  entries[root + ".aghsan/"] = empty;
  entries[root + ".aghsan/archive.json"] = new TextEncoder().encode(
    JSON.stringify({ format: "aghsan-documents", version: 1 }),
  );
  download(
    new Blob([Uint8Array.from(packageDocuments(entries))], { type: "application/zip" }),
    "aghsan-library.zip",
  );
}

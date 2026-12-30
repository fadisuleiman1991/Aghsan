import { addImportIssue,type ImportIssue } from "./import-safety";
import { validateTreeCandidate } from "../../domain/trees/validate-tree-candidate";
import { identifyMedia } from "../../shared/files/identify-media";
import {propertyMediaIds} from "../../domain/properties/typed-property-values";
import {
  decodeLibraryArchive,
  hasCanonicalLibraryManifest,
  encodeLibraryArchive,
  mediaPath,
  mediaReference,
  type LibraryArchive,
} from "../../domain/library/library-archive";
import { inferDefinitions } from "../../domain/properties/tree-properties";
import { zipSync } from "fflate";
import { baseTypes } from "../../domain/trees/model";
import { messages } from "../../shared/i18n/translations";
import { documentZipLayout, readDocumentZip } from "../library/document-zip";
import { detectFormat, previewImport, readImportSource } from "./import-source";
import { detectMapping, type ImportSettings } from "./import-mapping";
import { translateText } from "../../shared/i18n/i18n";
import type { Language } from "../../shared/i18n/locales";

const archiveFile = (bytes: Uint8Array) =>
  new File([Uint8Array.from(bytes)], "aghsan-library.zip", { type: "application/zip" });
const safeSideMedia = (value: unknown): value is LibraryArchive["media"][number] => {
  if (!value || typeof value !== "object") return false;
  const m = value as LibraryArchive["media"][number];
  return (
    typeof m.id === "string" &&
    /^[a-f0-9-]{36}$/.test(m.id) &&
    typeof m.mime === "string" &&
    m.mime.length <= 100 &&
    typeof m.filename === "string" &&
    m.filename.length <= 160
  );
};

export async function prepareLibraryImport(
  file: File,
  settings: ImportSettings,
  options: { ocrLanguage: string; forceOcr: boolean; progress?: (message: string) => void },
  language: Language,
  type: string,
) {
  if (file.size > 24 * 1024 * 1024) throw Error(messages.libraryArchiveTooLarge);
  const zip = new Uint8Array(await file.arrayBuffer());
  // Canonical data archives have a separate, higher media-entry budget;
  // never send them through the ordinary document ZIP decoder's 600 entries.
  if(hasCanonicalLibraryManifest(zip)){
    const { archive } = decodeLibraryArchive(zip);
    for(const tree of archive.trees) validateTreeCandidate({nodes:tree.nodes,definitions:tree.definitions,nodeLevels:tree.nodeLevels,relationTypes:tree.relationTypes});
    return {
      file: archiveFile(zip),folders: archive.folders,
      trees: archive.trees.map(({name,folder})=>({name,folder})),
      warnings: [] as string[],issues: [] as ImportIssue[],
    };
  }
  const files=readDocumentZip(zip);
  const layout = documentZipLayout(files, translateText(messages.mainLibrary, language));
  const folderIds = new Map(layout.folders.map((path) => [path, crypto.randomUUID()]));
  const archive: LibraryArchive = {
    format: "aghsan-library",
    version: 1,
    folders: layout.folders.map((path, i) => {
      const slash = path.lastIndexOf("/");
      return {
        id: folderIds.get(path)!,
        parent: slash < 0 ? null : folderIds.get(path.slice(0, slash))!,
        name: path.slice(slash + 1),
        color: null,
        order: i,
      };
    }),
    trees: [],
    types: [],
    media: [],
  };
  const assets: Record<string, Uint8Array> = {};
  const sourceMedia = new Map<
    string,
    { meta: LibraryArchive["media"][number]; bytes: Uint8Array }
  >();
  for (const path of Object.keys(files).filter((key) =>
    /^[^/]+\/\.aghsan\/media\.json$/.test(key),
  )) {
    try {
      const data = JSON.parse(new TextDecoder().decode(files[path]));
      if (!Array.isArray(data)) continue;
      for (const meta of data.filter(safeSideMedia)) {
        const bytes = files[path.replace(/\.json$/, "/") + meta.id];
        if (bytes?.length && bytes.length <= 16 * 1024 * 1024)
          sourceMedia.set(meta.id, { meta, bytes });
      }
    } catch {
      /* Ignore invalid optional media metadata, never follow links. */
    }
  }
  const warnings = new Set<string>();
  const issues:ImportIssue[]=[];
  for(const path of layout.skippedPaths) addImportIssue(issues,"repair",messages.libraryUnsupportedFilesSkipped,path,path,messages.importSafetySkipped);
  for (const [i, doc] of layout.documents.entries()) {
    options.progress?.(i + 1 + " / " + layout.documents.length + " · " + doc.name);
    const kind = detectFormat(doc.name);
    let bytes = files[doc.path];
    const importedName = doc.name.replace(/\.[^.]+$/, "").trim() || doc.name;
    if (kind === "word" || kind === "excel")
      bytes = zipSync(readDocumentZip(bytes, true), { level: 0 });
    if ((kind === "json" || kind === "yaml") && sourceMedia.size) {
      const raw = new TextDecoder()
        .decode(bytes)
        .replace(/https?:\/\/[^\s"']+?\/api\/media\?id=([a-f0-9-]{36})/g, (url, id: string) =>
          sourceMedia.has(id) ? "/api/media?id=" + id : url,
        );
      bytes = new TextEncoder().encode(raw);
    }
    const sourceFile = new File([Uint8Array.from(bytes)], doc.name);
    const source = await readImportSource(sourceFile, kind, settings, {
      ...options,
      useAghsanAttachment: layout.generated,
    });
    if(source.settingsOnly) throw Error(messages.importSafetySettingsSeparate+" / "+doc.path);
    if(source.settings) addImportIssue(issues,"warning",messages.importSafetySettingsSeparate,doc.path,undefined,messages.importSafetySkipped);
    if(source.issues?.some(issue=>issue.severity==="block")) throw Error(doc.path+" / "+source.issues.filter(issue=>issue.severity==="block").map(issue=>issue.original??issue.message).join("; "));
    const result = previewImport(source, {
      ...settings,
      mapping: settings.mapping || detectMapping(source.columns),
    });
    result.warnings.forEach((w) => warnings.add(w));
    issues.push(...(result.issues??[]).map(issue=>({...issue,affected:doc.path+" / "+issue.affected})));
    const nodes = [];
    for (const n of result.nodes) {
      let image = n.image;
      const embedded = result.images[n.id],
        original = mediaReference(image);
      if (embedded) {
        const matched = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(
          embedded,
        );
        if (matched) {
          const id = crypto.randomUUID(),
            decoded = Uint8Array.from(atob(matched[2]), (char) => char.charCodeAt(0));
          if(identifyMedia(decoded.subarray(0,128),matched[1])!==matched[1])
            throw Error(messages.importSafetyMissingMedia+" / "+doc.path+" / "+n.name);
          assets[mediaPath(id)] = decoded;
          archive.media.push({ id, mime: matched[1], filename: "image." + matched[1].slice(6) });
          image = "/api/media?id=" + id;
        }
      } else if (original) {
        const media = sourceMedia.get(original);
        if (media && !assets[mediaPath(original)]) {
          assets[mediaPath(original)] = media.bytes;
          archive.media.push(media.meta);
        }
        if (!media) throw Error(messages.libraryArchiveMissingAttachment+" / "+doc.path+" / "+n.name);
      }
      for(const id of propertyMediaIds([n])){
        const media=sourceMedia.get(id);
        if(!media) throw Error(messages.libraryArchiveMissingAttachment);
        if(!assets[mediaPath(id)]) {assets[mediaPath(id)]=media.bytes;archive.media.push(media.meta);}
      }
      nodes.push({ ...n, image });
    }
    const definitions=result.definitions||inferDefinitions(nodes);
    validateTreeCandidate({nodes,definitions,nodeLevels:settings.useMetadata?source.nodeLevels:undefined,
      relationTypes:settings.useMetadata?source.relationTypes:undefined});
    archive.trees.push({
      id: crypto.randomUUID(),
      name: importedName,
      folder: doc.folder ? folderIds.get(doc.folder)! : null,
      type: baseTypes.some((t) => t.id === type) ? type : "content",
      color: result.color || null,
      order: i,
      nodes,
      definitions,
      nodeLevels: settings.useMetadata ? source.nodeLevels : undefined,
      relationTypes: settings.useMetadata ? source.relationTypes : undefined,
    });
  }
  if (layout.skipped) warnings.add(messages.libraryUnsupportedFilesSkipped);
  const bytes = encodeLibraryArchive(archive, assets);
  // Check again before passing the archive to the confirmation UI.
  const validated = decodeLibraryArchive(bytes).archive;
  return {
    file: archiveFile(bytes),
    folders: validated.folders,
    trees: validated.trees.map(({ name, folder }) => ({ name, folder })),
    warnings: [...warnings],
    issues,
  };
}

import {treeMediaIds} from "../properties/typed-property-values";
import { validatePropertyLevels } from "../properties/property-applicability";
import { unzipSync, zipSync, strToU8 } from "fflate";
import { z } from "zod";
import { validateDefinitions, normalizeProperties } from "../properties/tree-properties";
import { baseTypes, validateNodes } from "../trees/model";
import { validateNameVariants } from "./localized-library-name";
import {maxMediaBytes} from "../../shared/files/media-kind";
import { messages } from "../../shared/i18n/translations";

export const archiveByteLimit = 24 * 1024 * 1024;
const expandedByteLimit = 30 * 1024 * 1024;
const maxEntries = 600;
export const archiveMediaLimit=2500;
// Free Workers have 1,000 internal subrequests per invocation. Leave room
// for authentication, D1 batches/queries and cleanup; format itself is portable.
export const archiveServerMediaLimit=800;
export const archiveServerExportBudget=900;
const archiveZipEntryLimit=archiveMediaLimit+1;
const key = z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/);
const mediaId = z.string().regex(/^[a-f0-9-]{36}$/);
const name = z.string().trim().min(1).max(200);
const color = z
  .string()
  .regex(/^#[a-f0-9]{6}$/i)
  .nullable();
const order = z.number().finite();
const base = z.object({ id: key, name, color, variants: z.unknown().optional() });
import { normalizeRelationTypes, validateNodeRelations } from "../trees/node-relations";
import { normalizeNodeLevels, validateRankedTree } from "../trees/node-levels";
import {validateTaskStages} from "../trees/task-stages";
import { normalizeExamPlan } from "../trees/quiz-exam-plan";
const archiveSchema = z.object({
  format: z.literal("aghsan-library"),
  version: z.literal(1),
  folders: z.array(base.extend({ parent: key.nullable(), order })).max(maxEntries),
  types: z.array(base.extend({ icon: z.string().max(6), semantics: key, definitions: z.unknown().optional() })).max(maxEntries),
  trees: z
    .array(
      base.extend({
        folder: key.nullable(),
        type: key,
        order,
        nodes: z.unknown(),
        definitions: z.unknown(),
        nodeLevels: z.unknown().optional(),
        relationTypes: z.unknown().optional(),
        examPlan: z.unknown().optional(),
        taskStages: z.unknown().optional(),
      }),
    )
    .max(maxEntries),
  media: z
    .array(z.object({ id: mediaId, filename: z.string().max(160), mime: z.string().max(100) }))
    .max(archiveMediaLimit),
});
export type LibraryArchive = z.input<typeof archiveSchema>;
export const mediaReference = (value: string) =>
  /^\/api\/media\?id=([a-f0-9-]{36})$/.exec(value)?.[1];
export const mediaPath = (id: string) => "media/" + id;
const invalid = () => Error(messages.invalidLibraryArchive);
const tooLarge = () => Error(messages.libraryArchiveTooLarge);

function unique<T extends { id: string }>(rows: T[]) {
  const byId = new Map(rows.map((row) => [row.id, row]));
  if (byId.size !== rows.length) throw invalid();
  return byId;
}

export function validateLibraryArchive(input: unknown) {
  const parsed = archiveSchema.safeParse(input);
  if (!parsed.success) throw invalid();
  const a = parsed.data,
    folders = unique(a.folders),
    types = unique(a.types);
  const baselines = new Set(baseTypes.map((t) => t.id)),
    media = unique(a.media);
  unique(a.trees);
  if (
    a.trees.length + a.folders.length + a.types.length > maxEntries ||
    a.media.length > archiveMediaLimit
  )
    throw tooLarge();
  for (const f of folders.values()) {
    const seen = new Set([f.id]);
    for (let p = f.parent; p; p = folders.get(p)!.parent) {
      if (!folders.has(p) || seen.has(p)) throw invalid();
      seen.add(p);
    }
  }
  for (const t of a.types) {
    if (baselines.has(t.id) || !baselines.has(t.semantics)) throw invalid();
  }
  const withVariants = <T extends { variants?: unknown }>(row: T) => ({
    ...row,
    variants: validateNameVariants(row.variants),
  });
  const references = new Set<string>();
  const trees = a.trees.map((t) => {
    if ((t.folder && !folders.has(t.folder)) || (!baselines.has(t.type) && !types.has(t.type)))
      throw invalid();
    const definitions = validateDefinitions(t.definitions);
    const nodes = normalizeProperties(validateNodes(t.nodes), definitions).map((node) => {
      for(const id of treeMediaIds([node])) {
        if (!media.has(id)) throw invalid();
        references.add(id);
      }
      // Library metadata cannot be imported as actionable admin references.
      const { metaSource, metaVisibility, metaType, metaPending, metaNodeCount, metaSummary, ...copy } = node;
      return copy;
    });
    const nodeLevels = normalizeNodeLevels(t.nodeLevels);
    validateRankedTree(nodes, nodeLevels);
    const relationTypes = normalizeRelationTypes(t.relationTypes);
    validateNodeRelations(nodes, relationTypes);
    validatePropertyLevels(definitions, nodeLevels);
    const examPlan = normalizeExamPlan(t.examPlan);
    const taskStages = validateTaskStages(t.taskStages);
    return { ...withVariants(t), nodes, definitions, nodeLevels, relationTypes, examPlan, taskStages };
  });
  if (references.size !== media.size) throw invalid();
  const typed = a.types.map(t => {
    const definitions = t.definitions === undefined ? undefined : validateDefinitions(t.definitions);
    if (definitions) validatePropertyLevels(definitions, undefined);
    return { ...withVariants(t), ...(definitions ? { definitions } : {}) };
  });
  return { ...a, folders: a.folders.map(withVariants), types: typed, trees };
}

export function encodeLibraryArchive(a: LibraryArchive, files: Record<string, Uint8Array>) {
  if (
    a.trees.length + a.folders.length + a.types.length > maxEntries ||
    a.media.length > archiveMediaLimit
  )
    throw tooLarge();
  const manifest = strToU8(JSON.stringify(a));
  if (manifest.length + Object.values(files).reduce((n, b) => n + b.length, 0) > expandedByteLimit)
    throw tooLarge();
  const data = zipSync(
    {
      "library.json": manifest,
      ...Object.fromEntries(
        Object.entries(files).map(([path, bytes]) => [path, [bytes, { level: 0 }]]),
      ),
    },
    { level: 6 },
  );
  if (data.length > archiveByteLimit) throw tooLarge();
  return data;
}

/** Validate the single-disk EOCD and count before invoking the ZIP decoder.
 * The application does not support ZIP64 or arbitrary central directories. */
function canonicalZipEntryCount(bytes:Uint8Array){
 if(bytes.length>archiveByteLimit)throw tooLarge();
 if(bytes.length<22||bytes[0]!==80||bytes[1]!==75||bytes[2]!==3||bytes[3]!==4)throw invalid();
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 let eocd=bytes.length-22;
 const min=Math.max(0,bytes.length-65557);
 while(eocd>=min&&(view.getUint32(eocd,true)!==0x06054b50||eocd+22+view.getUint16(eocd+20,true)!==bytes.length))eocd--;
 if(eocd<min||view.getUint16(eocd+4,true)!==0||view.getUint16(eocd+6,true)!==0||view.getUint16(eocd+8,true)!==view.getUint16(eocd+10,true)
  ||view.getUint32(eocd+12,true)+view.getUint32(eocd+16,true)!==eocd)throw invalid();
 const count=view.getUint16(eocd+10,true);
 if(count>archiveZipEntryLimit)throw tooLarge();
 return count;
}
/** Route canonical archives directly to their strict decoder before the
 * ordinary document ZIP parser with its intentionally lower entry limit. Only
 * inflate the reserved manifest; no other archive data is read here. */
export function hasCanonicalLibraryManifest(bytes:Uint8Array){
 canonicalZipEntryCount(bytes);
 let found=false;
 let files:ReturnType<typeof unzipSync>;
 try{
  files=unzipSync(bytes,{filter(entry){
   if(entry.name!=="library.json")return false;
   if(found||![0,8].includes(entry.compression)||entry.originalSize<1||entry.originalSize>expandedByteLimit||entry.size>bytes.length)throw invalid();
   found=true;return true;
  }});
 }catch{throw invalid();}
 if(!found)return false;
 try{return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(files["library.json"])).format==="aghsan-library";}catch{return false;}
}
export function decodeLibraryArchive(bytes: Uint8Array) {
  const count=canonicalZipEntryCount(bytes);
  let expanded = 0;
  const names = new Map<string, number>();
  try {
    const files = unzipSync(bytes, {
      filter(entry) {
        if (
          names.has(entry.name) ||
          (!/^media\/[a-f0-9-]{36}$/.test(entry.name) && entry.name !== "library.json") ||
          ![0, 8].includes(entry.compression) ||
          entry.originalSize < 1 ||
          entry.size < 1 ||
          (entry.compression === 0 && entry.size !== entry.originalSize) ||
          entry.size > bytes.length ||
          (entry.name !== "library.json" && entry.originalSize > maxMediaBytes)
        )
          throw invalid();
        names.set(entry.name, entry.originalSize);
        expanded += entry.originalSize;
        if (expanded > expandedByteLimit || names.size > archiveZipEntryLimit) throw tooLarge();
        return true;
      },
    });
    for (const [path, size] of names) if (files[path]?.length !== size) throw invalid();
    if (!files["library.json"]||names.size!==count) throw invalid();
    const archive = validateLibraryArchive(
      JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(files["library.json"])),
    );
    if (
      names.size !== archive.media.length + 1 ||
      archive.media.some((m) => !files[mediaPath(m.id)])
    )
      throw invalid();
    return { archive, files };
  } catch (error) {
    if (error instanceof Error && error.message === messages.libraryArchiveTooLarge) throw error;
    throw invalid();
  }
}

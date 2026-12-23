import { validatePropertyLevels } from "../properties/property-applicability";
import { unzipSync, zipSync, strToU8 } from "fflate";
import { z } from "zod";
import { validateDefinitions, normalizeProperties } from "../properties/tree-properties";
import { baseTypes, validateNodes } from "../trees/model";
import { validateNameVariants } from "./localized-library-name";
import { messages } from "../../shared/i18n/translations";

export const archiveByteLimit = 24 * 1024 * 1024;
const expandedByteLimit = 30 * 1024 * 1024;
const maxEntries = 600;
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
import { normalizeExamPlan } from "../trees/quiz-exam-plan";
const archiveSchema = z.object({
  format: z.literal("aghsan-library"),
  version: z.literal(1),
  folders: z.array(base.extend({ parent: key.nullable(), order })).max(maxEntries),
  types: z.array(base.extend({ icon: z.string().max(6), semantics: key })).max(maxEntries),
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
      }),
    )
    .max(maxEntries),
  media: z
    .array(z.object({ id: mediaId, filename: z.string().max(160), mime: z.string().max(100) }))
    .max(maxEntries),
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
    a.media.length >= maxEntries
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
      const id = mediaReference(node.image);
      if (id) {
        if (!media.has(id)) throw invalid();
        references.add(id);
      }
      // Library metadata cannot be imported as actionable admin references.
      const { metaSource, metaVisibility, metaType, metaPending, ...copy } = node;
      return copy;
    });
    const nodeLevels = normalizeNodeLevels(t.nodeLevels);
    validateRankedTree(nodes, nodeLevels);
    const relationTypes = normalizeRelationTypes(t.relationTypes);
    validateNodeRelations(nodes, relationTypes);
    validatePropertyLevels(definitions, nodeLevels);
    const examPlan = normalizeExamPlan(t.examPlan);
    return { ...withVariants(t), nodes, definitions, nodeLevels, relationTypes, examPlan };
  });
  if (references.size !== media.size) throw invalid();
  return { ...a, folders: a.folders.map(withVariants), types: a.types.map(withVariants), trees };
}

export function encodeLibraryArchive(a: LibraryArchive, files: Record<string, Uint8Array>) {
  if (
    a.trees.length + a.folders.length + a.types.length > maxEntries ||
    a.media.length >= maxEntries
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

export function decodeLibraryArchive(bytes: Uint8Array) {
  if (bytes.length > archiveByteLimit) throw tooLarge();
  // This application format does not need multi-disk, ZIP64, or arbitrary paths.
  if (bytes.length < 22 || bytes[0] !== 80 || bytes[1] !== 75 || bytes[2] !== 3 || bytes[3] !== 4)
    throw invalid();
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
          entry.size > bytes.length
        )
          throw invalid();
        names.set(entry.name, entry.originalSize);
        expanded += entry.originalSize;
        if (expanded > expandedByteLimit || names.size > maxEntries) throw tooLarge();
        return true;
      },
    });
    for (const [path, size] of names) if (files[path]?.length !== size) throw invalid();
    if (!files["library.json"]) throw invalid();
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

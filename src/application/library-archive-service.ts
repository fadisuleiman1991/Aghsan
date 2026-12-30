import { ownedTreeNameKeys,reserveTreeCopyName } from "../infrastructure/cloudflare/owner-tree-name";
import { canonicalListName } from "../domain/trees/unique-list-name";
import {treeMediaReferenceSql} from "../infrastructure/cloudflare/tree-media-access";
import {treeMediaIds,remapTreeMedia} from "../domain/properties/typed-property-values";
import {
  db,
  config,
  treeJson,
  prepareStoredNodes,
  type User,
} from "../infrastructure/cloudflare/server";
import {
  identifyMedia,
  maxMediaBytes,
  mediaFilename,
} from "../infrastructure/cloudflare/media-files";
import {
  readLibraryNames,
  insertLibraryName,
} from "../infrastructure/cloudflare/library-name-storage";
import { readAuditActor } from "../infrastructure/cloudflare/audit-actor";
import { stampNodeAudit } from "../domain/trees/node-audit";
import { folderColor } from "../domain/library/library-folders";
import { baseTypes } from "../domain/trees/model";
import {
  archiveByteLimit,
  archiveServerMediaLimit,
  archiveServerExportBudget,
  encodeLibraryArchive,
  decodeLibraryArchive,
  mediaPath,
  type LibraryArchive,
} from "../domain/library/library-archive";
import { selectArchiveItems, type ArchiveSelection } from "../domain/library/archive-selection";
import { definitionEntries, validateDefinitions } from "../domain/properties/tree-properties";
import { messages } from "../shared/i18n/translations";

type FolderRow = {
  id: string;
  parent: string | null;
  name: string;
  color: string | null;
  sort_order: number;
};
type TypeRow = { id: string; name: string; icon: string; color: string | null; semantics: string; property_schema: string };
type TreeRow = {
  id: string;
  folder: string | null;
  name: string;
  color: string | null;
  type: string;
  data: string;
};
type Decoded = ReturnType<typeof decodeLibraryArchive>;
const bucket = () => config().BUCKET as R2Bucket;

export async function exportLibrary(owner: string, selection: ArchiveSelection | null) {
  const d = db();
  const [folders, trees, types, preference] = await d.batch([
    d
      .prepare(
        "SELECT id,parent,name,color,sort_order FROM folders WHERE owner=? ORDER BY sort_order,id",
      )
      .bind(owner),
    d.prepare("SELECT * FROM trees WHERE owner=? ORDER BY updated DESC,id").bind(owner),
    d
      .prepare(
        "SELECT id,name,icon,color,semantics,CASE WHEN owner=? THEN property_schema ELSE '[]' END AS property_schema FROM tree_types WHERE owner=? OR id IN (SELECT type FROM trees WHERE owner=?)",
      )
      .bind(owner, owner, owner),
    d
      .prepare("SELECT value FROM user_preferences WHERE owner=? AND key='account:libraryOrder'")
      .bind(owner),
  ]);
  const names = await readLibraryNames(owner);
  const allTrees = trees.results as TreeRow[];
  const order = parseOrder((preference.results[0] as { value?: string } | undefined)?.value);
  const selected = selectArchiveItems(folders.results as FolderRow[], allTrees, selection);
  if (selection && !selected.folders.length && !selected.trees.length)
    throw Error(messages.libraryArchiveEmptySelection);
  // treeJson reads at most four chunks/metadata queries per chunked tree.
  // Reserve the rest of the Free Worker internal subrequest budget for R2.
  const treeReadCost=4*selected.trees.filter(t=>t.data.startsWith("@chunks:")).length;
  if(treeReadCost>archiveServerExportBudget)throw Error(messages.libraryArchiveServerLimit);
  const typeIds = new Set(selected.trees.map((t) => t.type));
  const includedTreeIds = new Set(selected.trees.map((t) => t.id));
  const availableTypes = new Set([...baseTypes, ...(types.results as TypeRow[])].map((t) => t.id));
  const serialTrees: LibraryArchive["trees"] = [];
  const refs = new Set<string>();
  for (const [index, t] of allTrees.entries()) {
    if (!includedTreeIds.has(t.id)) continue;
    const content = await treeJson(t);
    for(const id of treeMediaIds(content.nodes)) refs.add(id);
    serialTrees.push({
      id: t.id,
      folder: t.folder,
      type: availableTypes.has(t.type) ? t.type : "content",
      name: t.name,
      color: t.color,
      order: order[t.id] ?? index,
      variants: names("tree", t.id)?.variants,
      nodes: content.nodes,
      definitions: content.propertyDefinitions,
      nodeLevels: content.nodeLevels,
      relationTypes: content.relationTypes,
      examPlan: content.examPlan,
      taskStages: content.taskStages,
    });
  }
  const media: LibraryArchive["media"] = [];
  const files: Record<string, Uint8Array> = {};
  let bytes = 0;
  if(refs.size>archiveServerMediaLimit||refs.size+treeReadCost>archiveServerExportBudget)
    throw Error(messages.libraryArchiveServerLimit);
  // One bounded, parameterized D1 read instead of one query per file.
  // Retain the same original access predicate (owner or owned/public reference).
  const authorized=new Map<string,string>();
  if(refs.size){
    const rows=await d.prepare(`SELECT m.id,m.mime FROM media m JOIN json_each(?1) j ON m.id=j.value
      WHERE m.owner=?2 OR EXISTS (SELECT 1 FROM trees t WHERE (t.owner=?2 OR t.visibility='public') AND ${treeMediaReferenceSql("t","m.id","'/api/media?id=' || m.id")})`)
      .bind(JSON.stringify([...refs]),owner).all<{id:string;mime:string}>();
    for(const row of rows.results)authorized.set(row.id,row.mime);
  }
  if(authorized.size!==refs.size)throw Error(messages.libraryArchiveMissingAttachment);
  for(const id of refs){
    const row={mime:authorized.get(id)!};
    const obj = row && (await bucket().get(id));
    if (!obj || obj.size < 1) throw Error(messages.libraryArchiveMissingAttachment);
    if (obj.size > maxMediaBytes || (bytes += obj.size) > archiveByteLimit)
      throw Error(messages.libraryArchiveTooLarge);
    media.push({
      id,
      mime: row.mime,
      filename: mediaFilename(obj.customMetadata?.filename, row.mime),
    });
    files[mediaPath(id)] = new Uint8Array(await obj.arrayBuffer());
  }
  return encodeLibraryArchive(
    {
      format: "aghsan-library",
      version: 1,
      folders: selected.folders.map((f) => ({
        id: f.id,
        name: f.name,
        parent: f.parent,
        color: f.color,
        order: f.sort_order,
        variants: names("folder", f.id)?.variants,
      })),
      trees: serialTrees,
      types: (types.results as TypeRow[])
        .filter((t) => !selection || typeIds.has(t.id))
        .map(({property_schema, ...t}) => ({ ...t, variants: names("type", t.id)?.variants, definitions: validateDefinitions(JSON.parse(property_schema), true) })),
      media,
    },
    files,
  );
}

export async function libraryExportFields(owner: string, selection: ArchiveSelection | null) {
  const d = db();
  const [folders, trees] = await d.batch([
    d.prepare("SELECT id,parent FROM folders WHERE owner=?").bind(owner),
    d.prepare("SELECT id,folder,property_schema AS schema FROM trees WHERE owner=?").bind(owner),
  ]);
  const selected = selectArchiveItems(
    folders.results as FolderRow[],
    trees.results as (TreeRow & { schema?: string })[],
    selection,
  );
  const fields = new Map<string, [string, string, string | null, boolean?]>();
  for (const tree of selected.trees) {
    if (!tree.schema) continue;
    try {
      const definitions = validateDefinitions(JSON.parse(tree.schema), true);
      const parents = new Map<string, string | null>();
      const collect = (items: typeof definitions, parent: string | null) => {
        for (const item of items) {
          const key = "p:" + item.id;
          parents.set(key, parent);
          collect(item.children, key);
        }
      };
      collect(definitions, null);
      for (const field of definitionEntries(definitions)) {
        const category = field.definition.type === "heading";
        if (!fields.has(field.key) || (!category && fields.get(field.key)?.[3])) fields.set(field.key,
          category ? [field.key, field.label, parents.get(field.key) ?? null, true] : [field.key, field.label, parents.get(field.key) ?? null]);
      }
    } catch {
      /* Absent or legacy column definitions do not disable export. */
    }
  }
  // The optional third tuple member records ancestry. Existing clients using
  // Object.fromEntries still receive the same stable field keys and labels.
  return [...fields.values()];
}

function parseOrder(value?: string): Record<string, number> {
  try {
    return Object.fromEntries(
      Object.entries(JSON.parse(value || "{}")).filter((entry): entry is [string, number] =>
        Number.isFinite(entry[1]),
      ),
    );
  } catch {
    return {};
  }
}

export function archivePreview({ archive }: Decoded) {
  return {
    folders: archive.folders.map(({ id, parent, name, order }) => ({ id, parent, name, order })),
    trees: archive.trees.map(({ id, folder, name, order }) => ({ id, folder, name, order })),
  };
}

export async function importLibrary(
  user: User,
  decoded: Decoded,
  selection: ArchiveSelection | null,
  matchFolders = false,
) {
  const { archive, files } = decoded;
  const { folders, trees } = selectArchiveItems(archive.folders, archive.trees, selection);
  if (!folders.length && !trees.length && (selection || !archive.types.length))
    throw Error(messages.libraryArchiveEmptySelection);
  const usedTypes = new Set(trees.map((t) => t.type));
  const types = archive.types.filter((t) => !selection || usedTypes.has(t.id));
  const refs = new Set(trees.flatMap(t=>treeMediaIds(t.nodes)));
  if(refs.size>archiveServerMediaLimit)throw Error(messages.libraryArchiveServerLimit);
  const media = archive.media
    .filter((m) => refs.has(m.id))
    .map((m) => {
      const bytes = files[mediaPath(m.id)];
      if (!bytes.length || bytes.length > maxMediaBytes)
        throw Error(messages.libraryArchiveTooLarge);
      return {
        ...m,
        bytes,
        mime: identifyMedia(bytes.subarray(0, 128), m.mime),
        target: crypto.randomUUID(),
      };
    });
  const mediaIds = new Map(media.map((item) => [item.id, item.target]));
  const folderIds = new Map(folders.map((f) => [f.id, crypto.randomUUID()]));
  const typeIds = new Map(types.map((t) => [t.id, crypto.randomUUID()]));
  const owner = user.id,
    now = Date.now(),
    d = db();
  const nameKeys=await ownedTreeNameKeys(owner);
  const reused = new Set<string>();
  if (matchFolders) {
    const existing = (
      await d
        .prepare("SELECT id,parent,name FROM folders WHERE owner=? ORDER BY sort_order,id")
        .bind(owner)
        .all<{ id: string; parent: string | null; name: string }>()
    ).results;
    const foldersById = new Map(folders.map((f) => [f.id, f]));
    const resolved = new Set<string>();
    const location = (id: string): string => {
      if (resolved.has(id)) return folderIds.get(id)!;
      const src = foldersById.get(id)!;
      const parent = src.parent ? location(src.parent) : null;
      const match = existing.find(
        (f) =>
          f.parent === parent &&
          f.name.normalize("NFC") === src.name.normalize("NFC") &&
          !reused.has(f.id),
      );
      if (match) {
        folderIds.set(id, match.id);
        reused.add(match.id);
      }
      resolved.add(id);
      return folderIds.get(id)!;
    };
    for (const f of folders) location(f.id);
  }

  const actor = trees.some((t) => t.nodes.length)
    ? await readAuditActor(owner, user.email)
    : undefined;
  const writes: D1PreparedStatement[] = [
    d
      .prepare(
        "INSERT INTO library_state(owner,revision,operation) VALUES (?,1,NULL) ON CONFLICT(owner) DO UPDATE SET revision=revision+1,operation=NULL",
      )
      .bind(owner),
  ];
  const variant = (
    kind: "folder" | "tree" | "type",
    id: string,
    row: { name: string; variants: Record<string, string> },
  ) => {
    if (Object.keys(row.variants).length)
      writes.push(insertLibraryName(kind, owner, id, { source: row.name, variants: row.variants }));
  };
  const nextFolderOrder = await d
    .prepare("SELECT max(sort_order) AS n FROM folders WHERE owner=? AND parent IS NULL")
    .bind(owner)
    .first<{ n: number | null }>();
  const rootsAfter = Math.max(0, Number(nextFolderOrder?.n || 0)) + 1;
  for (const [rank, f] of folders
    .slice()
    .sort((a, b) => a.order - b.order)
    .entries()) {
    const id = folderIds.get(f.id)!;
    if (reused.has(id)) continue;
    writes.push(
      d
        .prepare("INSERT INTO folders(id,owner,parent,name,color,sort_order) VALUES (?,?,?,?,?,?)")
        .bind(
          id,
          owner,
          f.parent ? folderIds.get(f.parent)! : null,
          f.name,
          f.color || folderColor,
          f.parent ? rank : rootsAfter + rank,
        ),
    );
    variant("folder", id, f);
  }
  for (const t of types) {
    const id = typeIds.get(t.id)!;
    writes.push(
      d
        .prepare("INSERT INTO tree_types(id,owner,name,icon,color,semantics,property_schema) VALUES (?,?,?,?,?,?,?)")
        .bind(id, owner, t.name, t.icon, t.color || baseTypes[0].color, t.semantics, JSON.stringify(t.definitions ?? [])),
    );
    variant("type", id, t);
  }
  for (const m of media)
    writes.push(
      d.prepare("INSERT INTO media(id,owner,mime) VALUES (?,?,?)").bind(m.target, owner, m.mime),
    );
  const newOrder: Record<string, number> = {};
  // Imported copies come after existing root trees. Keep original order within the package.
  const existing = await d
    .prepare(
      "SELECT (SELECT count(*) FROM trees WHERE owner=? OR visibility='public') AS count, (SELECT value FROM user_preferences WHERE owner=? AND key='account:libraryOrder') AS ordered",
    )
    .bind(owner, owner)
    .first<{ count: number; ordered?: string }>();
  const treeOffset =
    Math.max(existing?.count || 0, ...Object.values(parseOrder(existing?.ordered))) +
    trees.length +
    1;
  for (const [rank, t] of trees
    .slice()
    .sort((a, b) => a.order - b.order)
    .entries()) {
    const id = crypto.randomUUID();
    const name=reserveTreeCopyName(nameKeys,t.name);
    const suffix=name===t.name?"":name.match(/ \(\d+\)$/)?.[0]??"";
    const variants=Object.fromEntries(Object.entries(t.variants??{}).map(([lang,label])=>[lang,label.slice(0,200-suffix.length)+suffix]));
    const nodes = t.nodes.map(n=>remapTreeMedia(n,mediaIds));
    const stored = prepareStoredNodes(
      id,
      stampNodeAudit(nodes, [], {}, now, actor),
      t.nodeLevels,
      t.relationTypes,
      undefined,
      t.examPlan,
    );
    writes.push(...stored.statements);
    writes.push(
      d
        .prepare(
          "INSERT INTO trees(id,owner,folder,name,name_key,type,color,visibility,pending,data,media_refs,property_schema,task_stages,version,updated) VALUES (?,?,?,?,?,?,?,'private',0,?,?,?,?,1,?)",
        )
        .bind(
          id,
          owner,
          t.folder ? folderIds.get(t.folder)! : null,
          name,
          canonicalListName(name),
          typeIds.get(t.type) || t.type,
          t.color,
          stored.data,
          stored.mediaRefs,
          JSON.stringify(t.definitions),
          t.taskStages?JSON.stringify(t.taskStages):null,
          now,
        ),
    );
    variant("tree", id, {...t,name,variants});
    newOrder[id] = treeOffset + rank;
  }
  if (trees.length)
    writes.push(
      d
        .prepare(
          "INSERT INTO user_preferences(owner,key,value,updated) VALUES (?,'account:libraryOrder',?,?) ON CONFLICT(owner,key) DO UPDATE SET value=json_patch(CASE WHEN json_valid(user_preferences.value) THEN user_preferences.value ELSE '{}' END,excluded.value),updated=excluded.updated",
        )
        .bind(owner, JSON.stringify(newOrder), now),
    );
  const uploaded: string[] = [];
  try {
    for (const m of media) {
      await bucket().put(m.target, m.bytes, {
        httpMetadata: { contentType: m.mime },
        customMetadata: { filename: mediaFilename(m.filename, m.mime) },
      });
      uploaded.push(m.target);
    }
    await d.batch(writes);
  } catch (error) {
    for(let i=0;i<uploaded.length;i+=1000)
      await bucket().delete(uploaded.slice(i,i+1000)).catch(()=>{});
    throw error;
  }
  return { folders: folders.length - reused.size, trees: trees.length, media: media.length };
}

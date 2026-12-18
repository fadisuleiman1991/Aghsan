import {
  projectManagementCollaborations,
  sharedMetaTreeId,
} from "./management-collaboration-projection";
import { separateNodeAudit, stampNodeAudit } from "../domain/trees/node-audit";
import { readAuditActor } from "../infrastructure/cloudflare/audit-actor";
import { messages } from "../shared/i18n/translations";
import {
  db,
  hex,
  readNodes,
  readNodeLevels,
  readRelationTypes,
  storeNodes,
} from "../infrastructure/cloudflare/server";
import { archivedLibraryFolders, treeArchivedInLibrary } from "../domain/library/archive-state";
import { libraryNodes } from "../domain/library/library-movement";
import { dataColors } from "../shared/theme/colors";
import { metaTreeId, validateMetaNodes } from "../domain/meta/meta-tree";
import { baseTypes, treeColor, type Node, type Tree } from "../domain/trees/model";
import { validateNameVariants } from "../domain/library/localized-library-name";
import {
  deleteLibraryName,
  parseLibraryName,
  updateLibraryName,
} from "../infrastructure/cloudflare/library-name-storage";

const detailsKey = "meta:library";
const conflictMessage = messages.theLibraryChangedInAnotherWindowReopen;
async function snapshot(owner: string) {
  await db()
    .prepare("INSERT OR IGNORE INTO library_state(owner,revision) VALUES (?,0)")
    .bind(owner)
    .run();
  const rows = await db().batch<any>([
    db().prepare("SELECT * FROM folders WHERE owner=? ORDER BY id").bind(owner),
    db().prepare("SELECT * FROM trees WHERE owner=? ORDER BY id").bind(owner),
    db().prepare("SELECT revision FROM library_state WHERE owner=?").bind(owner),
    db()
      .prepare(
        "SELECT key,value FROM user_preferences WHERE owner=? AND (key IN ('account:libraryOrder',?) OR key GLOB 'library-name:*') ORDER BY key",
      )
      .bind(owner, detailsKey),
  ]);
  const folders = rows[0].results,
    trees = rows[1].results;
  const revision = rows[2].results[0].revision;
  const preferences = Object.fromEntries(
    rows[3].results.map((r: any) => [r.key, r.value]),
  ) as Record<string, string>;
  const versions = trees.map((t: any) => ({ id: t.id, version: t.version }));
  const fingerprint = hex(
    await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(JSON.stringify({ folders, versions, revision, preferences })),
    ),
  );
  return { folders, trees, revision, preferences, versions, fingerprint };
}
function asTree(owner: string, state: Awaited<ReturnType<typeof snapshot>>): Tree {
  const details = JSON.parse(state.preferences[detailsKey] || "{}");
  const hiddenFolders = archivedLibraryFolders(state.folders);
  const resources = new Map([
    ...state.folders.map((folder: any) => ["folder:" + folder.id, folder] as const),
    ...state.trees.map((tree: any) => ["tree:" + tree.id, tree] as const),
  ]);
  const nodes = libraryNodes(
    state.folders,
    state.trees,
    JSON.parse(state.preferences["account:libraryOrder"] || "{}"),
  ).map((n) => {
    const resource = resources.get(n.id)!;
    const localized = parseLibraryName(state.preferences["library-name:" + n.id] || "");
    const dataTranslations =
      localized?.source === n.name && Object.keys(localized.variants).length
        ? [{ source: n.name, values: localized.variants }]
        : undefined;
    return {
      ...n,
      ...details.nodes?.[n.id],
      dataTranslations,
      props: [],
      description: "",
      image: "",
      done: false,
      id: n.id,
      parentId: n.parentId,
      kind: n.kind,
      name: n.name,
      color: resource?.color || dataColors.node,
      order: n.order,
      metaSource: n.id,
      metaArchived:
        n.kind === "category"
          ? hiddenFolders.has(resource.id)
          : treeArchivedInLibrary(resource, hiddenFolders),
      ...(n.kind === "item"
        ? {
            metaVisibility: resource.pending ? "requestPublic" : resource.visibility,
            metaPending: !!resource.pending,
            metaType: resource.type,
          }
        : {}),
    };
  });
  return {
    id: metaTreeId(owner),
    owner,
    name: messages.advancedManagement,
    type: "content",
    folder: null,
    visibility: "private",
    pending: 0,
    nodes,
    version: state.revision,
    updated: 0,
    color: details.color || null,
    propertyDefinitions: [],
    metaSnapshot: state.fingerprint,
  };
}
export async function readMetaTree(owner: string) {
  return projectManagementCollaborations(asTree(owner, await snapshot(owner)), owner);
}

export async function saveMetaTree(owner: string, body: any, role = "user") {
  const state = await snapshot(owner);
  if (body.id !== metaTreeId(owner) || body.metaSnapshot !== state.fingerprint)
    return { conflict: true };
  // Shared catalog entries are derived; never persist or copy a foreign tree via this writable library.
  const input = validateMetaNodes(
    Array.isArray(body.nodes)
      ? body.nodes.filter(
          (n: unknown) =>
            !n ||
            typeof n !== "object" ||
            !("id" in n) ||
            typeof n.id !== "string" ||
            !sharedMetaTreeId(n.id),
        )
      : body.nodes,
  );
  if (input.some((n) => n.metaSource && sharedMetaTreeId(n.metaSource)))
    throw Error(messages.invalidOperation);
  if (body.propertyDefinitions?.length || input.some((n) => n.props.length))
    throw Error(messages.advancedManagementUsesActualLibraryFieldsOnly);
  const propertyDefinitions: never[] = [];
  const customTypes = await db()
    .prepare(
      "SELECT id FROM tree_types WHERE owner=? OR id IN (SELECT type FROM trees WHERE visibility='public')",
    )
    .bind(owner)
    .all<any>();
  const allowedTypes = new Set([
    ...baseTypes.map((t) => t.id),
    ...state.trees.map((t: any) => t.type),
    ...customTypes.results.map((t) => t.id),
  ]);
  for (const n of input.filter((n) => n.kind === "item")) {
    if (n.metaVisibility && !["private", "public", "requestPublic"].includes(n.metaVisibility))
      throw Error(messages.invalidVisibility);
    if (n.metaType && !allowedTypes.has(n.metaType)) throw Error(messages.treeTypeNotFound);
  }
  const color = treeColor(body.color);
  const current = new Map(asTree(owner, state).nodes.map((n) => [n.id, n]));
  for (const n of input) {
    if (n.id.startsWith("folder:") || n.id.startsWith("tree:")) {
      if (!current.has(n.id) || current.get(n.id)!.kind !== n.kind)
        throw Error(messages.theKindOfAnExistingFolderOr);
    }
    if (n.metaSource && (!current.has(n.metaSource) || current.get(n.metaSource)!.kind !== n.kind))
      throw Error(messages.theCopySourceIsInvalidOrDoes);
  }
  const ids = new Map(
    input.map((n) => [
      n.id,
      current.has(n.id)
        ? n.id
        : (n.kind === "category" ? "folder:" : "tree:") + crypto.randomUUID(),
    ]),
  );
  const nodes = input.map((n) => ({
    ...n,
    id: ids.get(n.id)!,
    parentId: n.parentId ? ids.get(n.parentId)! : null,
  }));
  const token = crypto.randomUUID(),
    now = Date.now();
  const guard = "EXISTS (SELECT 1 FROM library_state WHERE owner=? AND operation=?)";
  // Recheck the complete owned-tree set and its versions inside the atomic batch.
  // Creates, deletes, content edits and placement changes all invalidate a stale snapshot.
  const versionGuard =
    "(SELECT COUNT(*) FROM trees WHERE owner=?)=? AND NOT EXISTS (SELECT 1 FROM json_each(?) j LEFT JOIN trees t ON t.id=json_extract(j.value,'$.id') WHERE t.id IS NULL OR t.owner<>? OR t.version<>json_extract(j.value,'$.version'))";
  const statements = [
    db()
      .prepare(
        "UPDATE library_state SET revision=revision+1,operation=? WHERE owner=? AND revision=? AND " +
          versionGuard +
          " AND COALESCE((SELECT value FROM user_preferences WHERE owner=? AND key='account:libraryOrder'),'')=? AND COALESCE((SELECT value FROM user_preferences WHERE owner=? AND key=?),'')=?",
      )
      .bind(
        token,
        owner,
        state.revision,
        owner,
        state.trees.length,
        JSON.stringify(state.versions),
        owner,
        owner,
        state.preferences["account:libraryOrder"] || "",
        owner,
        detailsKey,
        state.preferences[detailsKey] || "",
      ),
  ];
  const kept = new Set(nodes.map((n) => n.id));
  // Clear removed folders from personal placements of other people's public trees.
  for (const f of state.folders.filter((f: any) => !kept.has("folder:" + f.id))) {
    statements.push(
      db()
        .prepare(
          "UPDATE shared_tree_placements SET folder=NULL WHERE owner=? AND folder=? AND " + guard,
        )
        .bind(owner, f.id, owner, token),
    );
  }
  const notes: Record<string, unknown> = {},
    order: Record<string, number> = JSON.parse(state.preferences["account:libraryOrder"] || "{}");
  for (const t of state.trees) if (!kept.has("tree:" + t.id)) delete order[t.id];
  for (const n of nodes) {
    const id = n.id.slice(n.id.indexOf(":") + 1),
      parent = n.parentId?.slice(7) || null;
    notes[n.id] = {};
    const resourceKind = n.kind === "category" ? "folder" : "tree";
    const previousName = parseLibraryName(state.preferences["library-name:" + n.id] || "");
    // A meta node represents a library title, not a second copy of its translations.
    const variants = validateNameVariants(
      n.dataTranslations?.find((row) => row.source === n.name)?.values,
    );
    const translationsChanged = Object.keys(variants).length
      ? previousName?.source !== n.name ||
        Object.keys(previousName.variants).length !== Object.keys(variants).length ||
        Object.entries(variants).some(([code, value]) => previousName.variants[code] !== value)
      : !!previousName && (n.dataTranslations !== undefined || previousName.source !== n.name);
    if (translationsChanged) {
      const storageGuard = { sql: guard, binds: [owner, token] };
      statements.push(
        Object.keys(variants).length
          ? updateLibraryName(resourceKind, owner, id, { source: n.name, variants }, storageGuard)
          : deleteLibraryName(resourceKind, owner, id, storageGuard),
      );
    }
    if (n.kind === "category") {
      const exists = current.has(n.id);
      statements.push(
        exists
          ? db()
              .prepare(
                "UPDATE folders SET name=?,parent=?,color=?,sort_order=? WHERE id=? AND owner=? AND " +
                  guard,
              )
              .bind(n.name, parent, n.color, n.order, id, owner, owner, token)
          : db()
              .prepare(
                "INSERT INTO folders(id,owner,parent,name,color,sort_order) SELECT ?,?,?,?,?,? WHERE " +
                  guard,
              )
              .bind(id, owner, parent, n.name, n.color, n.order, owner, token),
      );
    } else {
      order[id] = n.order;
      if (current.has(n.id)) {
        const old = state.trees.find((t: any) => t.id === id);
        const nextColor = !old.color && n.color === dataColors.node ? null : n.color;
        const desired = n.metaVisibility || old.visibility;
        const visibility =
          desired === "private" || desired === "requestPublic"
            ? "private"
            : role === "admin" || old.visibility === "public"
              ? "public"
              : "private";
        const pending = desired !== "private" && visibility !== "public" ? 1 : 0;
        const type = n.metaType || old.type;
        if (
          old.name !== n.name ||
          old.folder !== parent ||
          old.color !== nextColor ||
          old.type !== type ||
          old.visibility !== visibility ||
          old.pending !== pending ||
          translationsChanged
        )
          statements.push(
            db()
              .prepare(
                "UPDATE trees SET name=?,folder=?,color=?,type=?,visibility=?,pending=?,version=version+1,updated=? WHERE id=? AND owner=? AND " +
                  guard,
              )
              .bind(
                n.name,
                parent,
                nextColor,
                type,
                visibility,
                pending,
                now,
                id,
                owner,
                owner,
                token,
              ),
          );
      } else {
        // Copying a tree in meta duplicates its content, always as a private tree.
        const source = n.metaSource
          ? state.trees.find((t: any) => "tree:" + t.id === n.metaSource)
          : null;
        let data = "[]",
          media = "[]",
          schema = "[]",
          type = "content";
        if (source) {
          const { nodes } = separateNodeAudit(await readNodes(source));
          const stored = await storeNodes(
            id,
            stampNodeAudit(nodes, [], {}, now, await readAuditActor(owner)),
            await readNodeLevels(source),
            await readRelationTypes(source),
          );
          data = stored.data;
          media = stored.mediaRefs;
          schema = source.property_schema || "[]";
          type = source.type;
        }
        type = n.metaType || type;
        const visibility = n.metaVisibility === "public" && role === "admin" ? "public" : "private";
        const pending =
          n.metaVisibility && n.metaVisibility !== "private" && visibility !== "public" ? 1 : 0;
        statements.push(
          db()
            .prepare(
              "INSERT INTO trees(id,owner,folder,name,type,color,visibility,pending,data,media_refs,property_schema,version,updated) SELECT ?,?,?,?,?,?,?,?,?,?,?,1,? WHERE " +
                guard,
            )
            .bind(
              id,
              owner,
              parent,
              n.name,
              type,
              n.color,
              visibility,
              pending,
              data,
              media,
              schema,
              now,
              owner,
              token,
            ),
        );
      }
    }
  }
  for (const t of state.trees.filter((t: any) => !kept.has("tree:" + t.id))) {
    if (state.preferences["library-name:tree:" + t.id])
      statements.push(
        deleteLibraryName("tree", owner, t.id, { sql: guard, binds: [owner, token] }),
      );
    statements.push(
      db()
        .prepare("DELETE FROM tree_chunks WHERE tree_id=? AND " + guard)
        .bind(t.id, owner, token),
    );
    statements.push(
      db()
        .prepare("DELETE FROM shared_tree_placements WHERE tree_id=? AND " + guard)
        .bind(t.id, owner, token),
    );
    statements.push(
      db()
        .prepare("DELETE FROM trees WHERE id=? AND owner=? AND " + guard)
        .bind(t.id, owner, owner, token),
    );
  }
  for (const f of state.folders.filter((f: any) => !kept.has("folder:" + f.id))) {
    if (state.preferences["library-name:folder:" + f.id])
      statements.push(
        deleteLibraryName("folder", owner, f.id, { sql: guard, binds: [owner, token] }),
      );
    statements.push(
      db()
        .prepare("DELETE FROM folders WHERE id=? AND owner=? AND " + guard)
        .bind(f.id, owner, owner, token),
    );
  }
  for (const [key, value] of [
    ["account:libraryOrder", JSON.stringify(order)],
    [detailsKey, JSON.stringify({ nodes: notes, propertyDefinitions, color })],
  ])
    statements.push(
      db()
        .prepare(
          "INSERT INTO user_preferences(owner,key,value,updated) SELECT ?,?,?,? WHERE " +
            guard +
            " ON CONFLICT(owner,key) DO UPDATE SET value=excluded.value,updated=excluded.updated",
        )
        .bind(owner, key, value, now, owner, token),
    );
  const result = await db().batch(statements);
  if (!result[0].meta.changes) return { conflict: true };
  return { tree: await readMetaTree(owner) };
}
export { conflictMessage as metaConflictMessage };

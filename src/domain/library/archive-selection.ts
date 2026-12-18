type Folder = { id: string; parent: string | null };
type Tree = { id: string; folder: string | null };
export type ArchiveSelection = { folders: string[]; trees: string[] };

export function selectArchiveItems<F extends Folder, T extends Tree>(
  folders: F[],
  trees: T[],
  selection: ArchiveSelection | null,
) {
  if (!selection) return { folders, trees };
  const byId = new Map(folders.map((f) => [f.id, f]));
  const selected = new Set(selection.folders),
    included = new Set<string>();
  const chosenTrees = new Set(selection.trees);
  const underSelection = (id: string | null) => {
    const seen = new Set<string>();
    for (let p = id; p && !seen.has(p); p = byId.get(p)?.parent ?? null) {
      if (selected.has(p)) return true;
      seen.add(p);
    }
    return false;
  };
  const includeParents = (id: string | null) => {
    for (let p = id; p && !included.has(p) && byId.has(p); p = byId.get(p)!.parent) included.add(p);
  };
  for (const f of folders) if (underSelection(f.id)) includeParents(f.id);
  const kept = trees.filter((t) => chosenTrees.has(t.id) || underSelection(t.folder));
  for (const t of kept) includeParents(t.folder);
  return { folders: folders.filter((f) => included.has(f.id)), trees: kept };
}

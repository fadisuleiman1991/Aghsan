import { canonicalListName } from "../../domain/trees/unique-list-name";
import { messages } from "../../shared/i18n/translations";
import { db } from "./server";

/** A name is a source-language identity within its owner, independent of
 * folder/visibility/archive state. Localized display aliases are not IDs. */
export class TreeNameConflict extends Error {constructor(){super(messages.duplicateNamedEntry);}}
export async function assertAvailableTreeName(owner:string,name:string,existing?:{id:string;name:string}) {
  const key=canonicalListName(name);
  if(existing && canonicalListName(existing.name)===key) return null;
  const rows=await db().prepare("SELECT id,name FROM trees WHERE owner=?").bind(owner).all<{id:string;name:string}>();
  if(rows.results.some(row=>row.id!==existing?.id&&canonicalListName(row.name)===key)) throw new TreeNameConflict();
  return key;
}

/** Explicit additive copy/restore operations must never overwrite an existing
 * identity. Allocate deterministic fresh labels; the index still arbitrates
 * concurrent copies. Original records are never renamed. */
export function reserveTreeCopyName(taken:Set<string>,source:string){
  let candidate=source, rank=1;
  while(taken.has(canonicalListName(candidate))){const suffix=` (${++rank})`;candidate=source.slice(0,200-suffix.length)+suffix;}
  taken.add(canonicalListName(candidate));
  return candidate;
}
export async function ownedTreeNameKeys(owner:string){
  const rows=await db().prepare("SELECT name FROM trees WHERE owner=?").bind(owner).all<{name:string}>();
  return new Set(rows.results.map(row=>canonicalListName(row.name)));
}

export const treeNameConflict=(error:unknown)=>error instanceof Error&&(error instanceof TreeNameConflict||/UNIQUE constraint failed: trees\.owner, trees\.name_key/i.test(error.message));

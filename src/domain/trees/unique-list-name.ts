import { libraryName, type LocalizedLibraryName } from "../library/localized-library-name";

/** Names are compared for uniqueness, not rewritten. Stored names and IDs
 * remain stable, including expression references. */
export function canonicalListName(name: string) {
  return name.trim().normalize("NFC").toLowerCase().normalize("NFC");
}
export function duplicateListName(names: readonly string[]): string | undefined {
  const seen = new Set<string>();
  for (const name of names) {
    const key = canonicalListName(name);
    if (!key) continue;
    if (seen.has(key)) return name;
    seen.add(key);
  }
}
export type NamedListRow = { id: string; name: string };
export type LocalizedNamedListRow = NamedListRow & {
  localizedName?: LocalizedLibraryName;
};
/** Compare actual identities in each colliding name group. Existing ambiguous
 * legacy names may survive unchanged or be repaired; a new identity joining
 * an old collision, or a rename creating another, is not allowed. */
export function newDuplicateListName(
  current: readonly NamedListRow[],
  before: readonly NamedListRow[] = [],
): string | undefined {
  const group = (rows: readonly NamedListRow[]) => {
    const names = new Map<string, {name:string; ids:Map<string,number>}>();
    for (const row of rows) {
      const key = canonicalListName(row.name);
      if (!key) continue;
      let entry = names.get(key);
      if (!entry) {
        entry = {name:row.name,ids:new Map()};
        names.set(key,entry);
      }
      entry.ids.set(row.id,(entry.ids.get(row.id)??0)+1);
    }
    return names;
  };
  const old = group(before);
  for (const [key,entry] of group(current)) {
    if ([...entry.ids.values()].reduce((sum,n)=>sum+n,0)<2) continue;
    const former=old.get(key);
    if (!former || [...entry.ids].some(([id,count])=>count>(former.ids.get(id)??0)))
      return entry.name;
  }
}
export function newDuplicateLocalizedListName(
  current: readonly LocalizedNamedListRow[],
  before: readonly LocalizedNamedListRow[] = [],
): string | undefined {
  const source = newDuplicateListName(current,before);
  if (source) return source;
  const languages = new Set(["ar","en","de",...[...current,...before].flatMap(row=>Object.keys(row.localizedName?.variants??{}))]);
  const byLanguage = (rows:readonly LocalizedNamedListRow[], language:string) =>
    rows.map(row=>({id:row.id,name:libraryName(row,language)}));
  for (const language of languages) {
    const duplicate=newDuplicateListName(byLanguage(current,language),byLanguage(before,language));
    if (duplicate) return duplicate;
  }
}

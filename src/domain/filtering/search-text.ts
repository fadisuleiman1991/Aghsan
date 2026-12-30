/** Canonical accents are search-insignificant, never stored-data normalization.
 * NFD (not NFKD) preserves compatibility letters, punctuation and identities. */
export const stripSearchMarks=(value:string):string=>value.normalize("NFD").replace(/\p{M}/gu,"");
export function foldSearchText(value:string,caseSensitive=false):string {
  const clean=stripSearchMarks(value);
  return caseSensitive?clean:clean.toLocaleLowerCase();
}

/** Keep explicit regex syntax (classes and escapes) on original text. For
 * ordinary literal/anchor/alternation patterns, fold marks without rewriting
 * regex operators. Users can use an explicit class/escape to retain accents. */
export const accentInsensitiveRegex=(pattern:string)=>{
  if(/[\\\[\]]/u.test(pattern)||/\p{M}[+*?{]/u.test(pattern))return false;
  // Canonical decomposition can expand an indivisible letter (e.g. Hangul).
  // Do not change which atom a quantifier repeats.
  return !/[+*?{]/u.test(pattern)||![...pattern].some(char=>[...stripSearchMarks(char)].length>1);
};

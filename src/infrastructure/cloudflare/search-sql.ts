import unicodeFolds from "../../domain/filtering/search-fold-map.json";
import {foldSearchText} from "../../domain/filtering/search-text";

// SQLite lower() is ASCII-only, and D1 doesn't expose JS collations/UDFs.
// Bind only folds relevant to the query plus removed combining marks. A
// correlated recursive CTE consumes one Unicode code point per step; no
// unbounded JS data fetch, dynamic SQL literal, or deep replace() expression.
const removed:Record<string,string>={};
const byCharacter=new Map<string,[string,string][]>();
for(const [code,folded] of Object.entries(unicodeFolds)){
  if(!folded){removed[code]="";continue;}
  for(const char of new Set([String.fromCodePoint(Number(code)),...folded])){
    const rows=byCharacter.get(char)??[];
    rows.push([code,folded]);byCharacter.set(char,rows);
  }
}
export function sqlSearchQuery(raw:string) {
  // Greek sigma has a contextual lower-case form in JS; both forms are
  // equivalent for the server's case-insensitive text lookup.
  const query=foldSearchText(raw).replace(/ς/g,"σ");
  if(!query)return {query,folds:"{}"};
  const map={...removed};
  for(const char of new Set(query))for(const [code,value] of byCharacter.get(char)??[])
    map[code]=value.replace(/ς/g,"σ");
  if(query.includes("σ"))map[963]=map[962]=map[931]="σ";
  // Group by Unicode page: JSON paths scan a much smaller object at each
  // level instead of searching thousands of sibling code-point keys.
  const pages:Record<number,Record<number,string>>={};
  for(const [code,value] of Object.entries(map)){
    const cp=Number(code);
    (pages[cp>>>8]??={})[cp&255]=value;
  }
  return {query,folds:JSON.stringify(pages)};
}

/** SQL fragments accept only internal column expressions. The mapping is a
 * single bound JSON parameter. SQLite substr() respects Unicode code points. */
export function sqlFoldSearchText(value:string) {
  return `(CASE WHEN length(CAST(${value} AS BLOB))=length(${value}) THEN lower(${value})
    ELSE (WITH RECURSIVE folded(rest,output) AS (
    SELECT coalesce(${value},''),''
    UNION ALL SELECT substr(rest,2),output||coalesce(
      json_extract(?, '$.'||(unicode(substr(rest,1,1))>>8)||'.'||(unicode(substr(rest,1,1))&255)), lower(substr(rest,1,1)))
    FROM folded WHERE rest<>''
  ) SELECT output FROM folded WHERE rest='') END)`;
}

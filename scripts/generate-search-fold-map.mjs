// Rebuild the portable SQLite Unicode folding map from the same NFD/mark
// search normalization used by the browser. Run: node --import tsx scripts/generate-search-fold-map.mjs
import {writeFileSync} from "node:fs";
import {foldSearchText} from "../src/domain/filtering/search-text.ts";
const entries={};
for(let cp=128;cp<=0x10ffff;cp++){
  if(cp>=0xd800&&cp<=0xdfff)continue;
  const char=String.fromCodePoint(cp),folded=foldSearchText(char);
  if(char!==folded)entries[cp]=folded;
}
writeFileSync(new URL("../src/domain/filtering/search-fold-map.json",import.meta.url),JSON.stringify(entries)+"\n");

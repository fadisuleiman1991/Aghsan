import test from "node:test";
import assert from "node:assert/strict";
import { strToU8, unzipSync, zipSync } from "fflate";
import { boundedOfficePreview } from "../src/features/app-management/office-preview-archive.ts";

const buffer=(data)=>new Uint8Array(zipSync(data)).buffer;
const word={ "[Content_Types].xml":strToU8("<Types/>"), "word/document.xml":strToU8("<document/>") };
test("Office previews rebuild bounded packages of the requested type",()=>{
  const normalized=unzipSync(new Uint8Array(boundedOfficePreview(buffer(word),"word")));
  assert.deepEqual(normalized,word);
  assert.throws(()=>boundedOfficePreview(buffer(word),"sheet"));
  assert.throws(()=>boundedOfficePreview(buffer({...word,"../bad":strToU8("invalid path")}),"word"));
  assert.throws(()=>boundedOfficePreview(buffer({...word,"word/too-large.xml":new Uint8Array(12*1024*1024+1)}),"word"));
});

import {registerHooks} from 'node:module';
import {existsSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
registerHooks({resolve(s,c,next){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s)){const u=new URL(s+'.ts',c.parentURL);if(existsSync(fileURLToPath(u)))return {url:u.href,shortCircuit:true}}return next(s,c)}});
const {textToNodes}=await import('../src/features/import/import-text.ts');const {flatten,validateNodes,visibleOutline}=await import('../src/domain/trees/model.ts');const {localPlan,applyPlan}=await import('../src/features/assistant/assistant-model.ts');
const nodes=textToNodes('Knowledge:\n  Programming:\n    Java\n    Python\n  Math:\n    Algebra');
assert.equal(nodes.length,6);assert.equal(nodes[2].parentId,nodes[1].id);assert.equal(nodes[0].kind,'category');
for(const [command,language] of [['أضف عنصر «Rust» تحت «Programming»','ar'],['add item “Rust” under “Programming”','en'],['füge Element „Rust“ unter „Programming“','de']]){const plan=localPlan(command,nodes,null,language);const next=applyPlan(nodes,plan.operations);assert.equal(next.at(-1).name,'Rust');assert.equal(next.at(-1).parentId,nodes[1].id)}
assert.throws(()=>applyPlan(nodes,[{action:'move',id:nodes[0].id,parentId:nodes[2].id}]));
const chain=Array.from({length:15000},(_,i)=>({id:'c'+i,parentId:i?'c'+(i-1):null,name:'Chain '+i,kind:'item',color:'#73dcc5',image:'',description:'',props:[],order:i}));assert.equal(flatten(validateNodes(chain)).length,15000);assert.equal(visibleOutline(chain,null,new Set()).length,1);
const pdfjs=await import('pdfjs-dist/legacy/build/pdf.mjs');const pdfTask=pdfjs.getDocument({data:new Uint8Array(readFileSync('tests/fixtures/text-test.pdf')),useSystemFonts:true});const doc=await pdfTask.promise;const page=await doc.getPage(1);const text=(await page.getTextContent()).items.filter(i=>'str' in i).map(i=>i.str).join('\n');assert.match(text,/TREE IMPORT TEST/);assert.ok(textToNodes(text).length>=2);await pdfTask.destroy();
const {createWorker}=await import('tesseract.js');const worker=await createWorker('eng',1,{langPath:resolve('node_modules/@tesseract.js-data/eng/4.0.0_best_int'),gzip:true,cacheMethod:'none'});try{const result=await worker.recognize(resolve('tests/fixtures/ocr-test.png'));assert.match(result.data.text,/HELLO TREE IMPORT/)}finally{await worker.terminate()}
console.log('PASS imports: indented text structure, Arabic/English/German command plans, illegal move rejection, 15000-level iterative traversal, real PDF text extraction and actual image OCR with self-hosted language data');

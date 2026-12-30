import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
let listener, prevented=false, chunks=[], finished=0, failed=0, printed, shared, closed=0;
const appWindow = Object.assign(new EventTarget(), {open:(...args)=>({external:args})});
const bytes=Buffer.alloc(100000,107);
const context={window:appWindow,Event,document:{addEventListener:(name,fn)=>listener=fn},location:{origin:'https://test.example'},fetch:async()=>({blob:async()=>new Blob([bytes],{type:'application/json'})}),Uint8Array,String,Error,btoa,NativeFiles:{closeApp:token=>{assert.equal(token,'nonce');closed++;},begin:(token,name,mime,size)=>{assert.equal(token,'nonce');assert.equal(name,'tree.json');assert.equal(mime,'application/json');assert.equal(size,bytes.length);return true;},chunk:(token,value)=>{assert.equal(token,'nonce');chunks.push(Buffer.from(value,'base64'));return true;},finish:()=>finished++,failed:()=>failed++,printHtml:(token,html)=>{assert.equal(token,'nonce');printed=html;},print:()=>{},shareTree:(token,url)=>{assert.equal(token,'nonce');shared=url;return true;}}};
vm.runInNewContext(readFileSync(new URL('./app/src/main/assets/native-hooks.js',import.meta.url),'utf8').replace('TOKEN_PLACEHOLDER','"nonce"'),context);
await listener({target:{closest:()=>({href:'blob:https://test.example/123',download:'tree.json'})},preventDefault:()=>prevented=true});
assert.ok(prevented);assert.equal(finished,1);assert.equal(failed,0);assert.deepEqual(Buffer.concat(chunks),bytes);
prevented=false;await listener({target:{closest:()=>({href:'blob:https://other.example/123',download:'tree.json'})},preventDefault:()=>prevented=true});assert.equal(prevented,false);
const popup=context.window.open('','_blank');popup.document.write('<html>');popup.document.write('Arabic tree</html>');popup.document.close();popup.print();assert.equal(printed,'<html>Arabic tree</html>');assert.equal(popup.document.images.length,0);
assert.ok(context.window.open('https://external.example','_blank').external);
assert.equal(context.window.aghsanShareTree('https://test.example/?tree=example'), true);
assert.equal(shared, 'https://test.example/?tree=example');
console.log('PASS native hooks: complete chunked binary export, original filename/MIME, origin isolation, print HTML transport and external-link delegation');
// A PDF attachment is a file, not a document-print request. Generated
// print HTML still goes only to printHtml and never to the Blob save bridge.
let attachment, attachmentFinished=0, tooLarge=false;
context.fetch=async()=>({blob:async()=>new Blob([bytes],{type:'application/pdf'})});
context.NativeFiles.begin=(token,name,mime,size)=>{
  attachment={token,name,mime,size};
  return true;
};
context.NativeFiles.finish=()=>attachmentFinished++;
chunks=[];
await listener({target:{closest:()=>({href:'blob:https://test.example/pdf',download:'Handbuch.pdf'})},preventDefault:()=>{}});
assert.deepEqual(attachment,{token:'nonce',name:'Handbuch.pdf',mime:'application/pdf',size:bytes.length});
assert.equal(attachmentFinished,1);
assert.deepEqual(Buffer.concat(chunks),bytes);
assert.equal(printed,'<html>Arabic tree</html>');
context.fetch=async()=>({blob:async()=>({size:32*1024*1024+1,arrayBuffer:async()=>{tooLarge=true;throw Error('must not read oversized blob');}})});
await listener({target:{closest:()=>({href:'blob:https://test.example/large',download:'large.zip'})},preventDefault:()=>{}});
assert.equal(tooLarge,false);
assert.equal(attachmentFinished,1);
assert.equal(failed,1);
context.fetch=async()=>({blob:async()=>new Blob([bytes],{type:'application/pdf'})});
context.NativeFiles.begin=()=>false;
await listener({target:{closest:()=>({href:'blob:https://test.example/overlap',download:'another.pdf'})},preventDefault:()=>{}});
assert.equal(failed,1,'native begin reports a rejected transfer without cancelling a different transfer');
console.log('PASS native hooks: PDF attachments use file transport, oversized blob rejected before reading, native rejection does not cancel other transfers');


assert.equal(appWindow.aghsanRequestClose(), false, 'no handler cannot close the app');
let request;
appWindow.addEventListener('aghsan:native-close', event => { request=event; event.preventDefault(); });
assert.equal(appWindow.aghsanRequestClose(), true);
assert.equal(closed,0,'opening the app confirmation alone cannot exit');
request.finish();
assert.equal(closed,1,'confirmed callback keeps the bridge nonce inside native hooks');

let guideLanguage;
context.NativeFiles.supportsDirectGuideDownload = token => token === 'native-guide-test';
context.NativeFiles.downloadGuide = (token, language) => {
  assert.equal(token, 'native-guide-test');
  guideLanguage = language;
  return true;
};
const hook = readFileSync(new URL('./app/src/main/assets/native-hooks.js', import.meta.url), 'utf8');
const oldWindow = { open: appWindow.open };
vm.runInNewContext(hook.replace('TOKEN_PLACEHOLDER', '"legacy"'), { ...context, window: oldWindow });
assert.equal(oldWindow.aghsanDownloadGuide, undefined);
const supportedWindow = { open: appWindow.open };
vm.runInNewContext(hook.replace('TOKEN_PLACEHOLDER', '"native-guide-test"'), { ...context, window: supportedWindow });
assert.equal(supportedWindow.aghsanDownloadGuide('DE'), true);
assert.equal(guideLanguage, 'DE');
console.log('PASS native hooks: localized guide dispatch with legacy fallback');

// A received file is not read on hook installation. Explicit preview reads
// bounded chunks by opaque ID, and the original bytes/name/MIME survive unchanged.
let readOffsets=[],released=[];
const intakeBytes=Buffer.alloc(270001,42), incomingId='12345678-1234-1234-1234-123456789012';
const intakeWindow={open:appWindow.open};
vm.runInNewContext(hook.replace('TOKEN_PLACEHOLDER','"intake"'),{...context,window:intakeWindow,File,atob,setTimeout,NativeFiles:{...context.NativeFiles,
 readSharedChunk:(token,id,offset)=>{assert.equal(token,'intake');assert.equal(id,incomingId);readOffsets.push(offset);return intakeBytes.subarray(offset,offset+32768).toString('base64');},
 releaseSharedFile:(token,id)=>{assert.equal(token,'intake');released.push(id);}}});
assert.equal(readOffsets.length,0);
const metadata={id:incomingId,name:'photo.png',mime:'image/png',size:intakeBytes.length};
const received=await intakeWindow.aghsanReadSharedFile(metadata);
assert.equal(received.name,metadata.name);assert.equal(received.type,metadata.mime);assert.deepEqual(Buffer.from(await received.arrayBuffer()),intakeBytes);
assert.deepEqual(readOffsets,[0,32768,65536,98304,131072,163840,196608,229376,262144]);
await assert.rejects(intakeWindow.aghsanReadSharedFile({...metadata,id:'content://arbitrary'}));
await assert.rejects(intakeWindow.aghsanReadSharedFile({...metadata,size:1})); // wrong chunk length
intakeWindow.aghsanReleaseSharedFile(incomingId);intakeWindow.aghsanReleaseSharedFile('content://arbitrary');
assert.deepEqual(released,[incomingId]);
console.log('PASS native intake hook: explicit preview, bounded chunks, original metadata and bytes, invalid ID rejection and release');

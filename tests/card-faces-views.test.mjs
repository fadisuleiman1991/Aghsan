import { registerHooks } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import ts from "typescript";
import {fileURLToPath} from "node:url";
import assert from "node:assert/strict";
import { test } from "node:test";

registerHooks({
  load(url,context,next) {
    if(url.startsWith("file:") && url.endsWith(".tsx") && !url.includes("node_modules")){
      const file=fileURLToPath(url);
      return {format:"module",source:ts.transpileModule(readFileSync(file,"utf8"),{fileName:file,compilerOptions:{target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}}).outputText,shortCircuit:true};
    }
    return next(url,context);
  },
  resolve(path, context, next) {
    if (path.startsWith(".") && !/\.[a-z]+$/i.test(path)) {
      const file = new URL(path + ".ts", context.parentURL);
      if (existsSync(file)) return { url: file.href, shortCircuit: true };
    }
    return next(path, context);
  },
});
const {
  cardFacesForView, cardTemplateParts,
  setCardViewsLinked, snapshotCardFaces, copyCardSide, moveCardField,
  defaultCardFaces,
  updateCardFacesForView,
} = await import("../src/domain/trees/card-faces.ts");

const name = { key: "name", showName: true, expression: "Name: {{name}}" };
const color = { key: "color", showName: true, expression: "Color: {{color}}" };
const legacy = { ...defaultCardFaces, showBackTitle: false, front: [name] };

test("legacy card layouts initialize both views and then diverge on either first edit", () => {
  assert.deepEqual(cardFacesForView(legacy, "grid"), cardFacesForView(legacy, "slides"));
  for (const mode of ["grid", "slides"]) {
    const revised = updateCardFacesForView(legacy, mode, (faces) => ({ ...faces, front: [color] }));
    const other = mode === "grid" ? "slides" : "grid";
    assert.deepEqual(cardFacesForView(revised, mode).front, [color]);
    assert.deepEqual(cardFacesForView(revised, other), legacy);
    assert.deepEqual(legacy.front, [name]);
  }
});

test("link adopts the other view and source changes are visible from either dialog", () => {
  const start = updateCardFacesForView(legacy, "slides", (faces) => ({ ...faces, front: [color] }));
  for (const mode of ["grid", "slides"]) {
    const other = mode === "grid" ? "slides" : "grid";
    const linked = setCardViewsLinked(start, mode, true);
    assert.deepEqual(cardFacesForView(linked, mode), cardFacesForView(start, other));
    assert.equal(setCardViewsLinked(linked, other, true),linked,'source cannot introduce a cycle');
    assert.equal(setCardViewsLinked(linked, other, false),linked,'source cannot remove the follower link');
    assert.equal(updateCardFacesForView(linked, mode, () => defaultCardFaces),linked,'follower cannot edit');
    const later = updateCardFacesForView(linked, other, (faces) => ({ ...faces, front: [name, color] }));
    assert.deepEqual(cardFacesForView(later, mode).front, [name,color]);
    assert.equal(snapshotCardFaces(later).linkedTo, other);
    const detached = setCardViewsLinked(later, mode, false);
    assert.deepEqual(cardFacesForView(detached, mode), cardFacesForView(start, mode));
    const independent = updateCardFacesForView(detached, mode, (faces) => ({...faces, front: []}));
    assert.deepEqual(cardFacesForView(independent, other).front, [name,color]);
  }
});

test("copying either side includes ordering, title and templates but does not bind the sides", () => {
  const face = { ...legacy, front: moveCardField([name, color], "color", "name"), showFrontTitle: false };
  const copied = copyCardSide(face, "front");
  assert.deepEqual(copied.back,[color,name]);
  assert.equal(copied.showBackTitle,false);
  assert.notEqual(copied.back[0],copied.front[0]);
  assert.equal(copyCardSide({ ...copied, showBackTitle: true }, "back").showFrontTitle,true);
});

test("two free-text templates persist with linking, copying and saved views", () => {
  const initial={...legacy, templates:{front:"Hello {{ name }}",back:"Line 1\n{{p:test}}"}};
  assert.deepEqual(cardTemplateParts(initial.templates.front),[{text:"Hello "},{field:"name"}]);
  assert.deepEqual(cardTemplateParts(initial.templates.back),[{text:"Line 1\n"},{field:"p:test"}]);
  assert.equal(copyCardSide(initial,"front").templates.back,initial.templates.front);
  const grid = updateCardFacesForView(initial,"slides", (old) => ({...old,templates:{back:"Slide"}}));
  const linked = setCardViewsLinked(grid, "grid", true);
  assert.equal(snapshotCardFaces(linked).templates.back,initial.templates.back);
  assert.deepEqual(snapshotCardFaces(linked).slides.templates,{back:"Slide"});
  const separate=updateCardFacesForView(grid,"slides",(old)=>({...old,templates:{back:""}}));
  assert.equal(cardFacesForView(separate,"slides").templates,undefined);
  assert.equal(cardFacesForView(separate,"grid").templates.back,initial.templates.back);
});

test("studio settings are independent per face and view, with a unique gesture permutation", async () => {
  const {studioFace, swapStudioAction, defaultStudioFace, gestureForStudioAction} = await import("../src/domain/trees/card-faces.ts");
  const original = {...defaultStudioFace, enabled:true};
  const moved = swapStudioAction(original,"tap","download");
  assert.deepEqual(moved.actions,{tap:"download",hold:"open",double:"flip"});
  assert.deepEqual(["flip","open","download"].map(action=>gestureForStudioAction(moved,action)),["double","hold","tap"]);
  assert.equal(studioFace({enabled:true,actions:{tap:"flip",hold:"flip",double:"flip"}}).actions.hold,"open");
  const result=updateCardFacesForView(legacy,"grid", f=>({...f,studio:{front:moved}}));
  assert.deepEqual(cardFacesForView(result,"grid").studio.front,moved);
  assert.equal(cardFacesForView(result,"slides").studio,undefined);
  assert.deepEqual(cardFacesForView(result,"grid").front,legacy.front);
  const copied=copyCardSide(cardFacesForView(result,"grid"),"front");
  assert.deepEqual(copied.studio.back,moved);
  assert.notEqual(copied.studio.back.actions,copied.studio.front.actions);
  const linked=setCardViewsLinked(result,"slides",true);
  assert.deepEqual(cardFacesForView(linked,"slides").studio.front,moved);
  assert.deepEqual(snapshotCardFaces(linked).studio.front,moved);
  const restored=updateCardFacesForView(linked,"grid",()=>defaultCardFaces);
  assert.equal(cardFacesForView(restored,"slides").studio,undefined);
});

test("studio gestures distinguish tap, hold, double tap, movement and keyboard", async () => {
  const React = (await import("react")).default;
  const {act,create}=await import("react-test-renderer");
  const {default:StudioSurface}=await import("../src/features/tree-editor/components/cards/StudioSurface.tsx");
  const {defaultStudioFace,swapStudioAction}=await import("../src/domain/trees/card-faces.ts");
  const prior=globalThis.IS_REACT_ACT_ENVIRONMENT;globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  const calls=[];
  let ui;
  const props=()=>ui.root.findByProps({className:"studio-card-surface"}).props;
  const draw=settings=>React.createElement(StudioSurface,{settings,label:"file",action:action=>calls.push(action)},React.createElement("span",null,"file"));
  const point={isPrimary:true,button:0,pointerId:1,clientX:10,clientY:20};
  const click=(timeStamp,detail=1)=>({timeStamp,detail,clientX:10,clientY:20,stopPropagation(){}});
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  try {
    await act(async()=>{ui=create(draw({...defaultStudioFace,enabled:true}));});
    await act(async()=>{props().onPointerDown(point);props().onPointerUp(point);props().onClick(click(10));props().onPointerDown(point);props().onPointerUp(point);props().onClick(click(100));});
    assert.deepEqual(calls,["download"]);
    await act(async()=>{props().onPointerDown(point); await wait(510); props().onPointerUp(point); props().onClick(click(600));});
    assert.deepEqual(calls,["download","open"]);
    await act(async()=>{props().onPointerDown(point);props().onPointerMove({...point,clientX:40});props().onPointerUp(point);props().onClick(click(700));await wait(320);});
    assert.deepEqual(calls,["download","open"]);
    await act(async()=>{props().onPointerDown(point);props().onPointerUp(point);props().onClick(click(1100));await wait(320);});
    assert.deepEqual(calls,["download","open","flip"]);
    await act(async()=>ui.update(draw(swapStudioAction({...defaultStudioFace,enabled:true},"tap","open"))));
    await act(async()=>props().onClick(click(1500,0)));
    assert.equal(calls.at(-1),"open");
    await act(async()=>ui.update(draw({...defaultStudioFace,enabled:true})));
    // Real touch releases are authoritative even if the WebView click arrives
    // late or has a synthetic detail of zero. Compatibility clicks do not flip.
    const touch={...point,pointerType:"touch",timeStamp:1600};
    await act(async()=>{props().onPointerDown(touch);props().onPointerUp(touch);props().onClick(click(1600,0));
      props().onPointerDown({...touch,timeStamp:1750});props().onPointerUp({...touch,timeStamp:1750});props().onClick(click(1750,0));await wait(320);});
    assert.equal(calls.at(-1),"download");
    assert.equal(calls.filter(action=>action==="download").length,2);
    assert.equal(calls.filter(action=>action==="flip").length,1);
  } finally {if(ui)await act(async()=>ui.unmount());globalThis.IS_REACT_ACT_ENVIRONMENT=prior;}
});


test("studio file download hands original bytes and filename to the installed Android bridge", async () => {
  const {downloadReference,downloadFilename}=await import("../src/infrastructure/browser/download.ts");
  const vm=await import("node:vm");
  const source=readFileSync(new URL("../apps/android/app/src/main/assets/native-hooks.js",import.meta.url),"utf8");
  const bytes=new Uint8Array([0,5,255,42]);
  const filename="ملف.pdf";
  const href="blob:https://test.example/file";
  const old={fetch:globalThis.fetch,document:globalThis.document,create:URL.createObjectURL,revoke:URL.revokeObjectURL,timer:globalThis.setTimeout};
  let blob, listener, completion, capture, finished=0, failed=0, appended=0;
  const chunks=[];
  const window={open(){}};
  vm.runInNewContext(source.replace("TOKEN_PLACEHOLDER",'"test-token"'),{
    window,location:{origin:"https://test.example"},document:{addEventListener:(name,fn)=>{listener=fn;}},
    fetch:async request=>{assert.equal(request,href);return {blob:async()=>blob};},Uint8Array,String,Error,btoa,
    NativeFiles:{begin:(token,name,mime,size)=>{capture={token,name,mime,size};return true;},
      chunk:(token,encoded)=>{chunks.push(Buffer.from(encoded,"base64"));return true;},finish:()=>finished++,failed:()=>failed++},
  });
  try {
    globalThis.fetch=async (src,options)=>{
      assert.equal(src,"/api/media?id=123");assert.equal(options.credentials,"same-origin");assert.equal(options.redirect,"error");
      return new Response(bytes,{headers:{"content-type":"application/pdf","content-disposition":"inline; filename*=UTF-8''"+encodeURIComponent(filename)}});
    };
    URL.createObjectURL=data=>{blob=data;return href;};URL.revokeObjectURL=()=>{};globalThis.setTimeout=()=>0;
    globalThis.document={body:{appendChild(){appended++;}},createElement(){return {remove(){},click(){
      completion=listener({target:{closest:()=>this},preventDefault(){}});
    }};}};
    await downloadReference("/api/media?id=123","fallback.pdf");await completion;
    assert.deepEqual(capture,{token:"test-token",name:filename,mime:"application/pdf",size:bytes.length});
    assert.deepEqual(Buffer.concat(chunks),Buffer.from(bytes));assert.equal(finished,1);assert.equal(failed,0);
    assert.equal(downloadFilename('attachment; filename="sample.pdf"'),"sample.pdf");
    await assert.rejects(downloadReference("//external.example/file","bad"));
    globalThis.fetch=async()=>new Response("denied",{status:403});
    await assert.rejects(downloadReference("/api/media?id=123","bad"));
    assert.equal(appended,1,"failed requests cannot create a download");
  } finally {globalThis.fetch=old.fetch;globalThis.document=old.document;URL.createObjectURL=old.create;URL.revokeObjectURL=old.revoke;globalThis.setTimeout=old.timer;}
});

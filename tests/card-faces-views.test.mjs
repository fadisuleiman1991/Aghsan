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

test("two free-text templates persist with linking, copying and saved views", async () => {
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
  const {migrateCardExpressions,cardCustomExpressionKey,removeCardCustomExpression}=await import("../src/domain/trees/card-faces.ts");
  const migrated=migrateCardExpressions({...legacy,templates:{front:"Legacy {{name}}",back:"Hidden {{name}}"},templateEnabled:{front:true,back:false}});
  assert.equal(migrated.customExpressions.front[0].expression,"Legacy {{name}}");assert.equal(migrated.customExpressions.back[0].expression,"Hidden {{name}}");
  assert.deepEqual(migrated.front.filter(f=>!f.hidden).map(f=>f.key),[cardCustomExpressionKey("legacy-front")]);
  assert.equal(migrated.back.find(f=>f.key===cardCustomExpressionKey("legacy-back")).hidden,true);
  const restored=removeCardCustomExpression(migrated,"front","legacy-front");assert.deepEqual(restored.front.filter(f=>!f.hidden).map(f=>f.key),legacy.front.filter(f=>!f.hidden).map(f=>f.key));
  const {normalizeSharedCardExpressions,cardFacesWithSharedExpressions,applyCardLayoutWithSharedLibrary,removeSharedCardExpression,sharedCardExpressionUses}=await import("../src/domain/trees/card-faces.ts");
  const oldSettings={front:[{key:"card-expr:duplicate",showName:false,expression:""}],back:[],customExpressions:{front:[{id:"duplicate",name:"Same",expression:"First"}]},slides:{front:[],back:[{key:"card-expr:duplicate",showName:true,expression:""}],customExpressions:{back:[{id:"duplicate",name:"Same",expression:"Second"}]}}};
  const shared=normalizeSharedCardExpressions(oldSettings);assert.equal(shared.expressionLibrary.length,2);assert.equal(shared.expressionLibrary[0].id,"duplicate");assert.notEqual(shared.expressionLibrary[1].id,"duplicate");assert.equal(shared.slides.back[0].key,cardCustomExpressionKey(shared.expressionLibrary[1].id));
  assert.equal(cardFacesWithSharedExpressions(shared,"grid").expressionLibrary.length,2);assert.equal(cardFacesWithSharedExpressions(shared,"slides").expressionLibrary.length,2);
  const incoming={front:[],back:[],expressionLibrary:[{id:"duplicate",name:"Same",expression:"Old snapshot"}]};assert.equal(applyCardLayoutWithSharedLibrary(shared,incoming).expressionLibrary[0].expression,"First");
  const deleted=removeSharedCardExpression(shared,"duplicate");assert.equal(deleted.front.length,0);assert.equal(deleted.slides.back.length,1);assert.equal(deleted.expressionLibrary.length,1);assert.deepEqual(sharedCardExpressionUses(shared,"duplicate"),["grid:front"]);
});

test("studio settings are independent per face and view, with a unique gesture permutation", async () => {
  const {studioFace, swapStudioAction, defaultStudioFace, gestureForStudioAction, setStudioEnabled, setStudioTitle} = await import("../src/domain/trees/card-faces.ts");
  const legacyStudio = {enabled:true,actions:{tap:"flip",double:"open"}};
  assert.equal(studioFace(legacyStudio).showTitle,false);
  assert.equal(studioFace({...legacyStudio,showTitle:"true"}).showTitle,false);
  assert.equal(defaultStudioFace.showTitle,false);
  const original = {...defaultStudioFace, enabled:true, showTitle:true};
  const moved = swapStudioAction(original,"tap","open");
  assert.equal(moved.showTitle,true);
  assert.deepEqual(moved.actions,{tap:"open",double:"flip"});
  assert.deepEqual(["flip","open"].map(action=>gestureForStudioAction(moved,action)),["double","tap"]);
  assert.equal(studioFace({enabled:true,actions:{tap:"flip",hold:"flip",double:"download"}}).actions.double,"open");
  const result=updateCardFacesForView(legacy,"grid", f=>({...f,studio:{front:moved}}));
  assert.deepEqual(cardFacesForView(result,"grid").studio.front,moved);
  assert.equal(cardFacesForView(result,"slides").studio,undefined);
  assert.deepEqual(cardFacesForView(result,"grid").front,legacy.front);
  const copied=copyCardSide(cardFacesForView(result,"grid"),"front");
  assert.deepEqual(copied.studio.back,{...moved,enabled:false});
  assert.equal(setStudioEnabled(copied,"back",true).studio.back.enabled,false);
  assert.equal(setStudioTitle(copied,"back",false),copied,"inactive face cannot be edited");
  const noTitle=setStudioTitle(copied,"front",false);
  assert.equal(noTitle.studio.front.showTitle,false);
  assert.equal(noTitle.showFrontTitle,copied.showFrontTitle,"normal title is independent");
  const turnedOff=setStudioEnabled(copied,"front",false);
  assert.equal(turnedOff.studio.front.showTitle,true,"disabling Studio does not erase the title preference");
  assert.equal(setStudioEnabled(turnedOff,"front",true).studio.front.showTitle,true);
  assert.equal(setStudioEnabled(turnedOff,"back",true).studio.back.enabled,true);
  const legacyBoth={...legacy,studio:{front:moved,back:moved}};
  assert.equal(cardFacesForView(legacyBoth,"grid").studio.back.enabled,false);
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
    assert.deepEqual(calls,["open"]);
    await act(async()=>{props().onPointerDown(point); await wait(510); assert.deepEqual(calls,["open"]); props().onPointerMove({...point,clientX:40}); props().onPointerUp(point); props().onClick(click(600));});
    assert.deepEqual(calls,["open"]);
    await act(async()=>{props().onPointerDown(point);props().onPointerMove({...point,clientX:40});props().onPointerUp(point);props().onClick(click(700));await wait(320);});
    assert.deepEqual(calls,["open"]);
    await act(async()=>{props().onPointerDown(point);props().onPointerUp(point);props().onClick(click(1100));await wait(320);});
    assert.deepEqual(calls,["open","flip"]);
    await act(async()=>ui.update(draw(swapStudioAction({...defaultStudioFace,enabled:true},"tap","open"))));
    await act(async()=>props().onClick(click(1500,0)));
    assert.equal(calls.at(-1),"open");
    await act(async()=>ui.update(draw({...defaultStudioFace,enabled:true})));
    // Real touch releases are authoritative even if the WebView click arrives
    // late or has a synthetic detail of zero. Compatibility clicks do not flip.
    const touch={...point,pointerType:"touch",timeStamp:1600};
    await act(async()=>{props().onPointerDown(touch);props().onPointerUp(touch);props().onClick(click(1600,0));
      props().onPointerDown({...touch,timeStamp:1750});props().onPointerUp({...touch,timeStamp:1750});props().onClick(click(1750,0));await wait(320);});
    assert.equal(calls.at(-1),"open");
    assert.equal(calls.filter(action=>action==="open").length,3);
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

test("shared expression migration reserves existing IDs and keeps linked/dormant face usage distinct", async () => {
  const {normalizeSharedCardExpressions,sharedCardExpressionUses}=await import("../src/domain/trees/card-faces.ts");
  const field=(id,hidden=false)=>({key:'card-expr:'+id,showName:false,expression:'',hidden});
  const expression=(id, text)=>({id,name:'Label',expression:text});
  const settings={front:[field('legacy')],back:[field('legacy',true)],linkedTo:'grid',
    expressionLibrary:[expression('legacy','Original'),expression('legacy-grid-front','Occupied')],
    customExpressions:{front:[expression('legacy','Different')],back:[expression('legacy','Original')]},
    slides:{front:[],back:[field('legacy')],customExpressions:{back:[expression('legacy','Original')]}}};
  const before=structuredClone(settings);
  const result=normalizeSharedCardExpressions(settings);
  assert.deepEqual(settings,before,'migration does not mutate prior settings');
  assert.deepEqual(result.expressionLibrary.map(e=>e.id),['legacy','legacy-grid-front','legacy-grid-front-1']);
  assert.equal(result.front[0].key,'card-expr:legacy-grid-front-1');
  assert.deepEqual(sharedCardExpressionUses(result,'legacy-grid-front-1'),['grid:front','slides:front']);
  assert.deepEqual(sharedCardExpressionUses(result,'legacy-grid-front-1',true),['grid:front']);
  assert.deepEqual(sharedCardExpressionUses(result,'legacy'),[]);
  assert.deepEqual(sharedCardExpressionUses(result,'legacy',true),['grid:back','slides:back']);
  assert.equal(normalizeSharedCardExpressions(settings),result,'immutable inputs reuse the migration');
});


test("card child visibility persists independently and its outline expands only the chosen branch",async()=>{
 const React=(await import("react")).default;
 const {act,create}=await import("react-test-renderer");
 const {default:Outline}=await import("../src/features/tree-editor/components/cards/CardChildrenOutline.tsx");
 const {isCardPickupOrigin}=await import("../src/features/tree-editor/components/outline/NodeDragHandle.tsx");
 const {cardChildrenKey}=await import("../src/domain/trees/card-faces.ts");
 const enabled=face=>face.front.some(field=>field.key===cardChildrenKey&&!field.hidden);
 const legacyChildren={...defaultCardFaces,showFrontChildren:true};
 assert.equal(enabled(cardFacesForView(legacyChildren,"grid")),true);
 assert.equal(cardFacesForView(legacyChildren,"grid").showFrontChildren,undefined);
 const set=updateCardFacesForView(defaultCardFaces,"grid",face=>({...face,front:[...face.front,{key:cardChildrenKey,showName:false,expression:""}]}));
 assert.equal(enabled(cardFacesForView(set,"grid")),true);
 assert.equal(cardFacesForView(set,"grid").back.some(f=>f.key===cardChildrenKey),false);
 assert.equal(enabled(cardFacesForView(set,"slides")),false);
 assert.equal(copyCardSide(cardFacesForView(set,"grid"),"front").back.some(f=>f.key===cardChildrenKey),true);
 assert.equal(enabled(snapshotCardFaces(set)),true);
 assert.equal(enabled(cardFacesForView(setCardViewsLinked(set,"slides",true),"slides")),true);
 const hidden={...legacyChildren,front:[...legacyChildren.front,{key:cardChildrenKey,showName:false,expression:"",hidden:true}]};
 assert.equal(enabled(cardFacesForView(hidden,"grid")),false,"an ordinary hidden field wins over old flag");
 const make=(id,parentId,kind="category")=>({id,parentId,kind,name:id,description:"",color:"#123456",image:"",props:[],order:0});
 const nodes=[make("Parent",null),make("Child","Parent"),make("Sibling","Parent","item"),make("Grandchild","Child","item")];
 globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 let ui;let stopped=0;
 try{
  await act(async()=>{ui=create(React.createElement(Outline,{nodes,parent:"Parent",t:x=>x}));});
  const visible=()=>ui.root.findAllByType("li").map(row=>row.props["data-card-child-id"]);
  assert.deepEqual(visible(),["Child","Sibling"]);
  const disclosure=()=>ui.root.findByType("button");
  assert.equal(disclosure().props["aria-expanded"],false);
  await act(async()=>disclosure().props.onClick({stopPropagation(){stopped++;}}));
  assert.deepEqual(visible(),["Child","Grandchild","Sibling"]);
  assert.equal(disclosure().props["aria-expanded"],true);
  assert.equal(ui.root.findAllByType("li")[1].props["data-card-child-depth"],1);
  await act(async()=>disclosure().props.onClick({stopPropagation(){stopped++;}}));
  assert.deepEqual(visible(),["Child","Sibling"]);
  assert.equal(stopped,2);
  assert.equal(isCardPickupOrigin({closest:selector=>selector.includes(".card-child-outline")?{}:null}),false);
  let prevented=false;
  ui.root.findByType("ul").props.onDragStart({preventDefault(){prevented=true;},stopPropagation(){}});
  assert.equal(prevented,true);
 }finally{if(ui)await act(async()=>ui.unmount());}
});


test("card field formats and vertical groups persist through ordering copying and linked views",async()=>{
 const {cardChildrenKey,cardFieldZone,groupedCardFields,cardFieldTextStyle,updateCardFieldFormat,setCardFieldZone}=await import("../src/domain/trees/card-faces.ts");
 const a={key:"description",showName:true,expression:""};
 const b={key:"name",showName:false,expression:""};
 const c={key:cardChildrenKey,showName:false,expression:""};
 const format={color:"#aabbcc",fontSize:18,align:"end",bold:true,italic:true,underline:true,strike:true};
 let fields=updateCardFieldFormat([a,b,c],"description",format);
 fields=setCardFieldZone(fields,"description","middle");
 fields=setCardFieldZone(fields,cardChildrenKey,"bottom");
 assert.deepEqual(groupedCardFields(fields).map(g=>[g.zone,g.fields.map(f=>f.key)]),[["top",["name"]],["middle",["description"]],["bottom",[cardChildrenKey]]]);
 const placed=moveCardField(fields,cardChildrenKey,"description");
 assert.equal(cardFieldZone(placed.find(f=>f.key===cardChildrenKey)),"middle");
 assert.deepEqual(cardFieldTextStyle(placed.find(f=>f.key==="description")),{color:"#aabbcc",fontSize:"18px",textAlign:"end",fontWeight:700,fontStyle:"italic",textDecorationLine:"underline line-through"});
 const face={...defaultCardFaces,front:placed};
 const copy=copyCardSide(face,"front");
 assert.deepEqual(copy.back,placed);
 assert.notEqual(copy.back.find(f=>f.key==="description").format,placed.find(f=>f.key==="description").format);
 assert.equal(updateCardFieldFormat(placed,"description",undefined).find(f=>f.key==="description").format,undefined);
 const snap=snapshotCardFaces(updateCardFacesForView(defaultCardFaces,"grid",()=>face));
 assert.deepEqual(snap.front,placed);
 assert.deepEqual(cardFacesForView(setCardViewsLinked(snap,"slides",true),"slides").front,placed);
 assert.deepEqual(cardFacesForView(snap,"slides").front,defaultCardFaces.front);
});

test('saved cards freeze the effective expression level scopes and retain only associated definition fallbacks',async()=>{
  const {snapshotCardFacesForSavedView,applyCardLayoutWithSharedLibrary,cardExpressionLevelIds,cardExpressionAppliesToLevel,cardFacesForView}=await import('../src/domain/trees/card-faces.ts');
  const definition={id:'a',name:'A',expression:'Value',richText:{text:'Value',marks:[{start:0,end:5,bold:true}]}};
  const other={id:'b',name:'B',expression:'Second',levelIds:['item']};
  const unused={id:'c',name:'C',expression:'Never used'};
  const a={key:'card-expr:a',showName:false,expression:''};
  const b={key:'card-expr:b',showName:false,expression:'',hidden:true,format:{bold:true},expressionLevelIds:[]};
  const settings={front:[a,b],back:[],slides:{front:[],back:[{...a,expressionLevelIds:['category']}]},expressionLibrary:[definition,other,unused]};
  const snapshot=snapshotCardFacesForSavedView(settings);
  assert.deepEqual(snapshot.expressionLibrary,[definition,other]);
  assert.equal(snapshot.front[0].expressionLevelIds,null);
  assert.deepEqual(snapshot.front[1],b);
  assert.deepEqual(snapshot.slides.back[0].expressionLevelIds,['category']);
  const shared=snapshotCardFacesForSavedView(settings,true);
  assert.deepEqual(shared.front,[{...a,expressionLevelIds:null}]);
  assert.deepEqual(shared.expressionLibrary,[definition],'unselected library records stay private');
  const changed={...definition,expression:'Updated',levelIds:['item'],richText:undefined};
  const next=applyCardLayoutWithSharedLibrary({front:[],back:[],expressionLibrary:[changed]},snapshot);
  assert.equal(next.expressionLibrary[0],changed);
  assert.equal(cardExpressionLevelIds(next.front[0],changed),undefined);
  assert(cardExpressionAppliesToLevel(next.front[0],changed,'new-level'));
  assert(cardExpressionAppliesToLevel(next.slides.back[0],changed,'category'));
  assert(!cardExpressionAppliesToLevel(next.slides.back[0],changed,'item'));
  assert.deepEqual(next.expressionLibrary[1],other);
  const linked=snapshotCardFacesForSavedView({...settings,linkedTo:'grid'});
  assert.equal(cardFacesForView(linked,'slides').front[0].expressionLevelIds,null);
  assert.deepEqual(linked.slides.back[0].expressionLevelIds,['category'],'hidden linked layout remains untouched until unlink');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {extractPortableSettings,parsePortableSettings,portablePreferenceChanges} from '../src/shared/preferences/portable-settings.ts';
import {defaultCardFaces} from '../src/domain/trees/card-faces.ts';
import {defaultRule} from '../src/domain/filtering/filtering.ts';
import {defaultManagementConfig} from '../src/shared/preferences/management-config.ts';
import {defaultInterfaceProfiles} from '../src/shared/preferences/interface-profiles.ts';
import {defaultImportSettings} from '../src/features/import/import-mapping.ts';
const app={format:'aghsan-settings-v1',scope:'application',values:{locale:{language:'de',theme:'forest'},motion:'off'},device:{gridColumns:3}};
const current={'account:locale':{language:'ar',theme:'dark'},'account:library':'folders','account:displayProfile':{primaryName:'Private'},'account:folders':['folder'], 'tree:a:view':{view:'grid',selected:'real'}, 'tree:b:view':{view:'table'},'tree:a:quizExam':{passed:1,completed:3,settings:{count:5,minimumPercent:50}}, 'tree:a:quizAnswers':{real:'answer'},'tree:a:favorites':['real']};
test('portable settings exclude personal data and keep application and tree scopes separate',()=>{
  const bundle=extractPortableSettings({...current,'account:appManagement':defaultManagementConfig(),'account:interfaceProfiles':defaultInterfaceProfiles,'account:import':defaultImportSettings},undefined,{gridColumns:3});
  assert.deepEqual(Object.keys(bundle.values).sort(),['appManagement','import','interfaceProfiles','library','locale']);
  assert.deepEqual(bundle.device,{gridColumns:3});
  const tree=extractPortableSettings(current,'a');
  assert.deepEqual(tree.values,{view:{view:'grid',selected:'real'},quizExam:{count:5,minimumPercent:50}});
  assert.throws(()=>parsePortableSettings(tree,'application'));
  assert.throws(()=>parsePortableSettings({...app,values:{displayProfile:{}}}));
  assert.throws(()=>parsePortableSettings({...tree,values:{favorites:['real']}}));
  assert.throws(()=>parsePortableSettings(JSON.parse('{"format":"aghsan-settings-v1","scope":"application","values":{"locale":{"__proto__":{}}}}')));
});
test('replace and merge are scoped and never overwrite exam attempts or other trees',()=>{
  assert.deepEqual(portablePreferenceChanges(current,app,'merge'),{'account:locale':app.values.locale,'account:motion':'off'});
  assert.deepEqual(portablePreferenceChanges({...current,'account:locale':{language:'ar',theme:'dark'}},{...app,values:{locale:{language:'de'}}},'merge'),{'account:locale':{language:'de',theme:'dark'}});
  assert.deepEqual(portablePreferenceChanges(current,app,'replace'),{'account:locale':app.values.locale,'account:library':undefined,'account:motion':'off'});
  const t={format:'aghsan-settings-v1',scope:'tree',values:{view:{view:'slides'},quizExam:{count:10,minimumPoints:6}}};
  assert.deepEqual(portablePreferenceChanges(current,t,'replace','a'),{'tree:a:view':{view:'slides'},'tree:a:quizExam':{passed:1,completed:3,settings:{count:10,minimumPoints:6}}});
  assert.deepEqual(portablePreferenceChanges(current,{...t,values:{}},'replace','a'),{'tree:a:view':undefined,'tree:a:quizExam':{passed:1,completed:3}});
  assert.throws(()=>portablePreferenceChanges(current,t,'merge','%'));
  assert.throws(()=>portablePreferenceChanges(current,t,'merge'));
  const existing={...current,'tree:a:logicExpressions':[ {name:'original',expression:'TRUE'} ]};
  assert.deepEqual(portablePreferenceChanges(existing,{...t,values:{logicExpressions:[{name:'added',expression:'FALSE'}]}},'merge','a')['tree:a:logicExpressions'],[{name:'original',expression:'TRUE'},{name:'added',expression:'FALSE'}]);
  const logic=(name,expression="TRUE",localizedName)=>({name,expression,...(localizedName?{localizedName}: {})});
  const oldLogic=[logic('Alpha'),logic(' alpha ','FALSE')];
  const oldPrefs={...current,'tree:a:logicExpressions':oldLogic};
  const logicBundle=values=>({...t,values:{logicExpressions:values}});
  // An unchanged legacy collision is preserved, not silently Map-deduplicated.
  assert.deepEqual(portablePreferenceChanges(oldPrefs,logicBundle([logic('Beta')]),'merge','a')['tree:a:logicExpressions'],[...oldLogic,logic('Beta')]);
  assert.deepEqual(portablePreferenceChanges(oldPrefs,logicBundle(oldLogic),'replace','a')['tree:a:logicExpressions'],oldLogic);
  assert.deepEqual(portablePreferenceChanges(oldPrefs,logicBundle([logic('Alpha')]),'replace','a')['tree:a:logicExpressions'],[logic('Alpha')]);
  assert.throws(()=>portablePreferenceChanges(oldPrefs,logicBundle([logic('ALPHA')]),'merge','a'));
  assert.throws(()=>portablePreferenceChanges(current,logicBundle(oldLogic),'replace','a'));
  assert.throws(()=>portablePreferenceChanges(current,logicBundle(oldLogic),'merge','a'));
  assert.throws(()=>portablePreferenceChanges(current,logicBundle([logic('First','TRUE',{source:'First',variants:{de:'Auswahl'}}),logic('Second','FALSE',{source:'Second',variants:{de:' auswahl '}})]),'replace','a'));
  const unique={...current,'tree:a:logicExpressions':[logic('Normal')]};
  assert.deepEqual(portablePreferenceChanges(unique,logicBundle([logic('Normal','FALSE')]),'merge','a')['tree:a:logicExpressions'],[logic('Normal','FALSE')]);
  assert.throws(()=>portablePreferenceChanges(unique,logicBundle([logic('NORMAL','FALSE')]),'merge','a'));

});
test('portable file validation covers cards columns live rules and malformed values',()=>{
  const session={search:'test',searchOptions:{...defaultRule(),field:'all'},sort:{key:'name',dir:1},filters:{name:{...defaultRule(),value:'word'}}};
  const tree={format:'aghsan-settings-v1',scope:'tree',values:{cardFaces:defaultCardFaces,columns:{pinned:['name'],hidden:[],pinnedOrder:['name'],freeOrder:[]},hideNodeShortcuts:'without','value-sort-orders':{kind:['item','category']}},session};
  assert.deepEqual(parsePortableSettings(tree),tree);
  const zoned={...defaultCardFaces,zoneFormats:{front:{top:{listStyle:"bullet"},middle:{lineSpacing:2}}},slides:{...defaultCardFaces,zoneFormats:{back:{bottom:{listStyle:"number",lineSpacing:1.15}}}}};
  const zonedBundle={...tree,values:{cardFaces:zoned}};
  assert.deepEqual(parsePortableSettings(zonedBundle),zonedBundle);
  assert.deepEqual(extractPortableSettings({"tree:a:cardFaces":zoned},"a").values.cardFaces,zoned);
  for(const zoneFormats of [{front:{top:{listStyle:"unknown"}}},{back:{bottom:{lineSpacing:3}}},{front:{left:{listStyle:"number"}}},{bad:{top:{listStyle:"bullet"}}},{front:{top:{color:"#aabbcc"}}}])
    assert.throws(()=>parsePortableSettings({...tree,values:{cardFaces:{...defaultCardFaces,zoneFormats}}}));
  const studio={front:{enabled:true,showTitle:true,actions:{tap:"flip",double:"open"}}};
  const titled={...tree,values:{cardFaces:{...defaultCardFaces,studio}}};
  assert.deepEqual(parsePortableSettings(titled),titled);
  assert.deepEqual(extractPortableSettings({"tree:a:cardFaces":titled.values.cardFaces},"a").values.cardFaces,titled.values.cardFaces);
  assert.throws(()=>parsePortableSettings({...titled,values:{cardFaces:{...defaultCardFaces,studio:{front:{...studio.front,showTitle:"true"}}}}}));
  const legacyStudio={front:{enabled:true,actions:{tap:"flip",double:"open"}}};
  assert.deepEqual(parsePortableSettings({...titled,values:{cardFaces:{...defaultCardFaces,studio:legacyStudio}}}).values.cardFaces.studio,legacyStudio);
  const childCards={...tree,values:{cardFaces:{...defaultCardFaces,showFrontChildren:true,showBackChildren:false}}};
  assert.deepEqual(parsePortableSettings(childCards),childCards);
  assert.throws(()=>parsePortableSettings({...childCards,values:{cardFaces:{...defaultCardFaces,showFrontChildren:"yes"}}}));
  const formatted={...tree,values:{cardFaces:{...defaultCardFaces,front:[{key:"nodeChildren",showName:false,expression:"",zone:"bottom",format:{color:"#abcdef",fontSize:18,align:"end",bold:true,italic:false,underline:true,strike:true}}]}}};
  assert.deepEqual(parsePortableSettings(formatted),formatted);
  for(const patch of [{zone:"unknown"},{format:{color:"url(bad)"}},{format:{fontSize:999}},{format:{align:"left"}},{format:{bold:"true"}}])
    assert.throws(()=>parsePortableSettings({...formatted,values:{cardFaces:{...formatted.values.cardFaces,front:[{...formatted.values.cardFaces.front[0],...patch}]}}}));
  assert.throws(()=>parsePortableSettings({...tree,values:{cardFaces:{front:[null],back:[]}}}));
  assert.throws(()=>parsePortableSettings({...tree,session:{...session,filters:{name:{value:12}}}}));
  assert.throws(()=>parsePortableSettings({...tree,values:{columns:{pinned:16}}}));
  assert.throws(()=>parsePortableSettings({...app,device:{gridColumns:9}}));
  const expr=(id,name)=>({id,name,expression:'{{name}}'});
  const expressions=[expr('a','Snapshot'),expr('b',' snapshot ')];
  const cards={...defaultCardFaces,expressionLibrary:expressions};
  const existing={...current,'tree:a:cardFaces':cards};
  const cardBundle=c=>({...tree,values:{cardFaces:c}});
  assert.deepEqual(portablePreferenceChanges(existing,cardBundle({...defaultCardFaces,expressionLibrary:[expr('c','Other')]}),'merge','a')['tree:a:cardFaces'].expressionLibrary,[...expressions,expr('c','Other')]);
  assert.deepEqual(portablePreferenceChanges(existing,cardBundle(cards),'replace','a')['tree:a:cardFaces'].expressionLibrary,expressions);
  assert.throws(()=>portablePreferenceChanges(existing,cardBundle({...defaultCardFaces,expressionLibrary:[expr('c','SNAPSHOT')]}),'merge','a'));
  assert.throws(()=>portablePreferenceChanges(current,cardBundle(cards),'replace','a'));
  // Old face-local copies of the same stable expression are one shared entry.
  const legacyCard={...defaultCardFaces,customExpressions:{front:[expr('a','Same')],back:[expr('a','Same')]}};
  assert.deepEqual(portablePreferenceChanges(current,cardBundle(legacyCard),'replace','a')['tree:a:cardFaces'],legacyCard);
  assert.throws(()=>portablePreferenceChanges(current,cardBundle({...legacyCard,customExpressions:{front:[expr('a','Same')],back:[expr('b','SAME')]}}),'replace','a'));
  const uniqueCard={...current,'tree:a:cardFaces':{...defaultCardFaces,expressionLibrary:[expr('a','Card')]}};
  assert.throws(()=>portablePreferenceChanges(uniqueCard,cardBundle({...defaultCardFaces,expressionLibrary:[expr('a','Card'),expr('b','CARD')]}),'merge','a'));
  const aliases=[{name:'Alias',expression:'TRUE'},{name:' alias ',expression:'FALSE'}];
  const compound={...session,searchOptions:{...session.searchOptions,logic:{result:'TRUE',expressions:aliases}}};
  assert.throws(()=>portablePreferenceChanges(current,{...tree,session:compound},'replace','a'));
  const view={id:'v',name:'View',view:'tree',search:'',searchOptions:compound.searchOptions,sort:null,filters:{}};
  const viewsBundle={...tree,values:{views:[view]}};
  assert.throws(()=>portablePreferenceChanges(current,viewsBundle,'replace','a'));
  const savedLegacy={...current,'tree:a:views':[view]};
  assert.deepEqual(portablePreferenceChanges(savedLegacy,viewsBundle,'replace','a')['tree:a:views'],[view]);
  const duplicateViewNames=[{...view,searchOptions:session.searchOptions},{...view,id:'v2',searchOptions:session.searchOptions}];
  assert.deepEqual(portablePreferenceChanges(current,{...tree,values:{views:duplicateViewNames}},'replace','a')['tree:a:views'],duplicateViewNames);
  const format={outline:{},slides:{},gridColumns:0,taskBoardLayout:'auto',gridFlipOnClick:false,slideFlipOnClick:false,cardFaces:cards};
  assert.throws(()=>portablePreferenceChanges(current,{...tree,values:{views:[{...view,searchOptions:session.searchOptions,formats:format}]}},'replace','a'));

  assert.throws(()=>parsePortableSettings({...app,values:{library:'not-a-mode'}}));
});
test('settings store imports once, reloads across devices, and preserves unrelated pending preferences',async()=>{
  const React=(await import('react')).default,{create,act}=await import('react-test-renderer');
  const {SettingsStore,useSettings,useDeviceState}=await import('../src/features/preferences/settings-store.tsx');
  const remote={...current},mem=new Map(),posts=[];
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  globalThis.localStorage={get length(){return mem.size},key:i=>[...mem.keys()][i],getItem:k=>mem.get(k)||null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)};
  globalThis.window=new EventTarget();
  globalThis.fetch=async(_url,options)=>{
    if(!options?.method)return Response.json({owner:'u',values:structuredClone(remote)});
    const b=JSON.parse(options.body);posts.push(b);
    if(b.action==='importSettings'){
      const changes=portablePreferenceChanges(remote,b.bundle,b.mode,b.treeId),removed=[];
      for(const [key,value] of Object.entries(changes))if(value===undefined){delete remote[key];removed.push(key);}else remote[key]=value;
      return Response.json({ok:true,changes:Object.fromEntries(Object.entries(changes).map(([k,v])=>[k,v??null])),removed});
    }
    remote[b.key]=b.value;return Response.json({ok:true});
  };
  let store,grids,instance;
  function Probe(){store=useSettings();[grids]=useDeviceState('gridColumns',0);return null;}
  await act(async()=>{instance=create(React.createElement(SettingsStore,null,React.createElement(Probe)));});
  await act(async()=>store.load('u'));
  await act(async()=>{store.set('tree:b:columns',{pinned:['name']});await store.importPortableSettings(app,'replace');});
  assert.equal(grids,3);
  assert.equal(remote['account:locale'].language,'de');assert.equal(remote['account:library'],undefined);
  assert.deepEqual(remote['account:displayProfile'],current['account:displayProfile']);
  assert.deepEqual(remote['tree:b:columns'],{pinned:['name']});
  assert.equal(posts.filter(p=>p.action==='importSettings').length,1);
  assert.equal(store.values['tree:a:view'].view,'grid');
  await act(async()=>instance.unmount());
  await act(async()=>{instance=create(React.createElement(SettingsStore,null,React.createElement(Probe)));});
  await act(async()=>store.load('u'));
  assert.equal(store.values['account:locale'].theme,'forest');assert.equal(grids,3);
  const old=structuredClone(remote);
  await assert.rejects(()=>store.importPortableSettings({...app,values:{motion:'broken'}},'replace'));
  assert.deepEqual(remote,old);
  await act(async()=>instance.unmount());
});

test('shared tree default is validated and initializes only missing personal presentation values',async()=>{
  const {parseSharedDefaultView,sharedDefaultPreferences}=await import('../src/shared/preferences/shared-default-view.ts');
  const view={id:'demo',name:'Demo',view:'grid',search:'demo',searchOptions:{...defaultRule(),field:'all'},
    filters:{},sort:null,columns:{pinned:['name']},operationsColumns:null,
    formats:{outline:{density:'compact',spacing:'narrow',guides:true},
      slides:{counter:true,image:'contain',transition:true},gridColumns:4,taskBoardLayout:'auto',
      cardFaces:defaultCardFaces,gridFlipOnClick:true,slideFlipOnClick:false}};
  const validated=parseSharedDefaultView(view);
  const defaults=sharedDefaultPreferences('a',validated,{});
  assert.deepEqual(defaults['tree:a:view'],{view:'grid'});
  assert.equal(defaults['tree:a:gridColumns'],4);
  assert.deepEqual(defaults['tree:a:columns'],{pinned:['name']});
  assert.deepEqual(defaults['tree:a:cardFaces'],defaultCardFaces);
  assert.equal(Object.keys(defaults).length,10);
  const personal={'tree:a:view':{view:'table',selected:'real'},'tree:a:gridColumns':2,'tree:a:columns':null,'tree:b:view':{view:'slides'}};
  const next=sharedDefaultPreferences('a',validated,personal);
  assert.equal(Object.hasOwn(next,'tree:a:view'),false);
  assert.equal(Object.hasOwn(next,'tree:a:gridColumns'),false);
  assert.equal(Object.hasOwn(next,'tree:a:columns'),false);
  assert.equal(Object.hasOwn(next,'tree:b:view'),false);
  assert.equal(Object.keys(sharedDefaultPreferences('a',validated,{...defaults,...personal})).length,0);
  assert.throws(()=>parseSharedDefaultView({...view,formats:{...view.formats,gridColumns:3.5}}));
  assert.throws(()=>parseSharedDefaultView({...view,formats:{...view.formats,outline:{density:'bad'}}}));
  assert.throws(()=>parseSharedDefaultView({...view,filters:{name:{operator:'bad'}}}));
  assert.throws(()=>parseSharedDefaultView(JSON.parse(JSON.stringify(view).replace('"filters":{}','"filters":{"__proto__":{}}'))));
});

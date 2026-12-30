"use client";
import { useMemo, useRef, useState } from "react";
import { readNativeSharedFile, sharedFileForImport, sharedMediaBatchForImport, sharedMediaSelections, type NativeSharedFile, type NativeShareHost, type SharedFileImportFormat, type SharedMediaSelection } from "./native-share";
import type { ArchiveMedia } from "./data-import-zip";
import {planImagePathArchive} from "./image-path-archive";
import { extractExternalLinks,externalLinkPackage, type ExternalLink } from "../../domain/external-sources/link-source";
import {planMatchedImport,type ImportMode,type ImportPresence} from "./import-match";
import {importIntoTree} from "./import-into-tree";
import { importApproved,importErrorIssue,mergeImportIssues,type ImportIssue } from "./import-safety";
import {identifyMedia} from "../../shared/files/identify-media";
import {maxMediaBytes} from "../../shared/files/media-kind";
import { validateTreeCandidate } from "../../domain/trees/validate-tree-candidate";
import {validateSiblingNames} from "../../domain/trees/unique-node-path";
import { isPropertyTree } from "../../domain/properties/property-tree";
import { isMetaTree } from "../../domain/meta/meta-tree";
import { children } from "../../domain/trees/model";
import { mergeRelationTypes, type RelationType } from "../../domain/trees/node-relations";
import type { Node, Tree } from "../../domain/trees/model";
import type { NameVariants } from "../../domain/library/localized-library-name";
import type { PropertyDefinition } from "../../domain/properties/tree-properties";
import { api } from "../../infrastructure/browser/workspace-api";
import { getLocale } from "../../shared/i18n/locales";
import type { Language } from "../../shared/i18n/locales";
import { messages, catalog } from "../../shared/i18n/translations";
import { useSavedState, useSettings } from "../preferences/settings-store";
import { portablePreferenceChanges,type TransferMode,type PortableSettings } from "../../shared/preferences/portable-settings";
import { adaptTreeSettings } from "./tree-settings";
import type { ImportInsertion } from "./prepare-import";
import { defaultImportSettings, detectMapping } from "./import-mapping";
import type { ImportSettings } from "./import-mapping";
import type { ImportSource } from "./import-source";
import {
  importFileNameVariants,
  mergeLanguagePreviews,
  type ImportLanguageFiles,
} from "./language-files";

type SourceLibraryInput={links:ExternalLink[];language:Language;classify:boolean;folderId?:string;privateOnly?:boolean};
type SourceLibraryPreview={token:string;folderName:string;groups:{source:string;id:string;existing:boolean;added:number;skipped:number;paths:string[];folderPaths?:string[]}[]};
type ImportWorkspace = {
  tree: Tree | null;
  scope: string | null;
  definitions: PropertyDefinition[];
  owned: boolean;
  dirty: boolean;
  busy: boolean;
  language: Language;
  newTreeType: string;
  isCurrentTree: (tree: Tree) => boolean;
  protect: () => boolean;
  run: (work: () => Promise<void>) => Promise<boolean>;
  requestLeave: (work: () => Promise<void>) => void;
  openImportDialog: (dialog: "import" | "importPreview" | "importArchivePreview") => void;
  closeImportDialog: () => void;
  applyInsertion: (
    insertion: ImportInsertion,
    parent: string | null,
    relations?: RelationType[],
  ) => boolean;
  refreshLibrary: () => Promise<unknown>;
  openImportedTree: (id: string) => Promise<unknown>;
  refreshManagement: (id: string) => Promise<unknown>;
  setNotice: (message: string) => void;
  filterSession?: import("../tree-editor/hooks/useTreeFilterSession").TreeFilterSession;
};

function importReadOptionsKey(settings: ImportSettings, ocrLanguage: string, forceOcr: boolean) {
  return JSON.stringify([
    settings.headerRow,
    settings.documentColumns,
    settings.headingSize,
    ocrLanguage,
    forceOcr,
  ]);
}

// Import owns its file, settings and preview; the workspace owns navigation and edit history.
export function useImportWorkflow({
  tree,
  scope,
  definitions,
  owned,
  dirty,
  busy,
  language,
  newTreeType,
  isCurrentTree,
  protect,
  run,
  requestLeave,
  openImportDialog,
  closeImportDialog,
  applyInsertion,
  refreshLibrary,
  openImportedTree,
  refreshManagement,
  setNotice,
  filterSession,
}: ImportWorkspace) {
  const preferences = useSettings();
  const [sourceLibraryPreview,setSourceLibraryPreview]=useState<SourceLibraryPreview|null>(null);
  const sourceLibraryInput=useRef<SourceLibraryInput|null>(null);
  async function applySettings(bundle: PortableSettings, mode: TransferMode, treeId: string){
    await preferences.importPortableSettings(bundle,mode,treeId);
    const target = filterSession?.forTree(treeId);
    if (!target) return;
    if (bundle.session) {
      const session=bundle.session;
      target.setSearch(session.search);
      target.setSearchOptions(session.searchOptions);
      target.setSort(session.sort);
      target.setFilters(mode==="merge"?old=>({...old,...session.filters}):session.filters);
    } else if(mode==="replace") target.clear();
  }
  const [settingsMode, setSettingsMode] = useState<TransferMode | "ignore">("ignore");
  const [importSettings, setImportSettings] = useSavedState<ImportSettings>(
    "account:import",
    defaultImportSettings,
  );
  const [importSource, setImportSource] = useState<ImportSource | null>(null);
  const [importImageCount, setImportImageCount] = useState(0);
  const [importWarnings, setImportWarnings] = useState<string[]>([]);
  const [importIssues,setImportIssues]=useState<ImportIssue[]>([]);
  const [importValidationIssue,setImportValidationIssue]=useState<ImportIssue|null>(null);
  const [repairsApproved,setRepairsApproved]=useState(false);
  const resetApproval=()=>{setRepairsApproved(false);setImportValidationIssue(null);};
  const [importPreviewSettings, setImportPreviewSettings] = useState("");
  const importFileRef = useRef<File | null>(null);
  const importReadKey = useRef("");
  const importPreviewReadKey = useRef("");
  const importImages = useRef<Record<string, string>>({});
  const importUploaded = useRef<Record<string, string>>({});
  const [importMode,setImportModeState]=useState<ImportMode>("add");
  const [importPresence,setImportPresence]=useState<ImportPresence>({});
  const [previewMode,setPreviewMode]=useState<ImportMode>("add");
  const setImportMode=(value:ImportMode)=>{resetApproval();setImportModeState(value);};
  const [importTarget, setImportTarget] = useState<"new" | "current">("new");
  const [importParent, setImportParentState] = useState("");
  const [importPosition, setImportPositionState] = useState(0);
  const setImportParent=(value:string)=>{resetApproval();setImportParentState(value);};
  const setImportPosition=(value:number)=>{resetApproval();setImportPositionState(value);};
  const importTreeId = useRef<string | null>(null);
  const [importColor, setImportColor] = useState<string | null>(null);
  const [importDefinitions, setImportDefinitions] = useState<PropertyDefinition[] | undefined>(
    undefined,
  );
  const [importText, setImportText] = useState(""),
    [importName, setImportName] = useState(""),
    [importNodes, setImportNodes] = useState<Node[] | null>(null),
    [importProgress, setImportProgress] = useState(""),
    [forceOcr, setForceOcr] = useSavedState("account:ocrForce", false),
    [ocrLanguage, setOcrLanguage] = useSavedState("account:ocrLanguage", "ara+eng");
  const fileRef = useRef<HTMLInputElement>(null);
  const [importFormat, setImportFormat] = useState("auto");
  const languageFilesRef = useRef<ImportLanguageFiles | null>(null);
  const [nameVariants, setNameVariants] = useState<NameVariants | undefined>();
  const allowLibraryZip = isMetaTree(tree) && importTarget === "new";
  const [archivePreview, setArchivePreview] = useState<Awaited<
    ReturnType<typeof import("./import-library").prepareLibraryImport>
  > | null>(null);

  const planned = useMemo(()=>{
    if(!tree||importTarget!=="current"||!importNodes||tree.id!==importTreeId.current||
      (importMode==="add")!==(previewMode==="add"))return null;
    try{
      if(importSource?.imagePathRows){
        if(importMode!=="merge"||importParent||!owned||!importSource.archiveMedia)throw Error(messages.importPathRequiresExisting);
        const result=planImagePathArchive(tree,importSource.imagePathRows,importSource.archiveMedia);
        return {insertion:result,plan:result.plan,error:undefined};
      }
      if(importMode==="add"){
        const insertion=importIntoTree(tree,importNodes,importDefinitions,importParent||null,importPosition);
        validateSiblingNames(insertion.nodes,tree.nodes);
        return {insertion,plan:undefined,error:undefined};
      }
      const result=planMatchedImport(tree,importNodes,importDefinitions,importParent||null,importPresence,importMode,new Set(Object.keys(importImages.current)));
      return {insertion:result,plan:result.plan,error:undefined};
    }catch(error){return {insertion:undefined,plan:undefined,error:error instanceof Error?error.message:String(error)};}
  },[tree,importTarget,importNodes,importDefinitions,importParent,importPosition,importPresence,importMode,previewMode,importSource,owned]);
  const importNeedsPreview =
    !!importSource && !importSource.settingsOnly && !importSource.imagePathRows &&
    ((importMode==="add")!==(previewMode==="add") || JSON.stringify(importSettings) !== importPreviewSettings ||
      importReadOptionsKey(importSettings, ocrLanguage, forceOcr) !== importPreviewReadKey.current);

  const [sharedFile,setSharedFile]=useState<NativeSharedFile|null>(null);
  const [sharedBatch,setSharedBatch]=useState<SharedMediaSelection[]>([]);
  function updateSharedBatch(id:string,patch:Partial<Pick<SharedMediaSelection,"title"|"selected">>) {
    if(busy)return;
    setSharedBatch(rows=>rows.map(row=>row.file.id===id?{...row,...patch}:row));
  }
  // Import inputs and previews are transient account-sensitive state, not
  // device preferences. Never keep documents or links after leaving an account.
  const accountImportEpoch=useRef(0);
  function clearAccountImport() {
    accountImportEpoch.current++;
    setSourceLibraryPreview(null); sourceLibraryInput.current=null;
    setSharedFile(null); setSharedBatch([]);
    setImportText(""); setImportName(""); setImportNodes(null); setImportProgress("");
    setImportSource(null); setImportDefinitions(undefined); setImportColor(null);
    setArchivePreview(null); setNameVariants(undefined); languageFilesRef.current=null;
    importFileRef.current=null; importTreeId.current=null;
    importImages.current={}; importUploaded.current={}; importReadKey.current=""; importPreviewReadKey.current="";
    setImportImageCount(0); setImportWarnings([]); setImportIssues([]); resetApproval();
    setImportPreviewSettings(""); setImportPresence({});
    if(fileRef.current)fileRef.current.value="";
  }
  function start(intoCurrent = false, sharedText?: string, nativeFiles?: NativeSharedFile | NativeSharedFile[]) {
    const files = Array.isArray(nativeFiles) ? nativeFiles : nativeFiles ? [nativeFiles] : [];
    const nativeFile=files[0];
    if (intoCurrent && isMetaTree(tree)) return false;
    if (!protect()) return false;
    if (intoCurrent && (!tree || !owned)) return false;
    setSourceLibraryPreview(null);sourceLibraryInput.current=null;
    setSharedFile(files.length===1?nativeFile:null);
    setSharedBatch(files.length>1?sharedMediaSelections(files):[]);
    setImportTarget(intoCurrent ? "current" : "new");
    setImportMode("add");setPreviewMode("add");setImportPresence({});
    languageFilesRef.current = null;
    setNameVariants(undefined);
    setArchivePreview(null);
    setImportFormat((current) => nativeFile ? "auto" : sharedText!==undefined ? (/https?:\/\//i.test(sharedText)?"externalLinks":"txt") : (["zip","pathTable","pathFiles","externalLinks"].includes(current) ? "auto" : current));
    if(sharedText!==undefined)setImportText(sharedText);
    else if(nativeFile)setImportText("");
    importTreeId.current = intoCurrent ? tree!.id : null;
    const parent = intoCurrent ? scope || "" : "";
    setImportParent(parent);
    setImportPosition(intoCurrent ? children(tree!.nodes, parent || null).length : 0);
    setImportNodes(null);
    setImportSource(null);
    setSettingsMode("ignore");
    setImportWarnings([]);
    setImportIssues([]);resetApproval();
    setImportImageCount(0);
    setImportPreviewSettings("");
    openImportDialog("import");
    return true;
  }
  async function showImportPreview(source: ImportSource, settings: ImportSettings, mode=importMode, target=importTarget) {
    if(source.imagePathRows){
      if(target!=="current"||mode!=="merge"||!tree||!owned||!source.archiveMedia||tree.id!==importTreeId.current||!isCurrentTree(tree))throw Error(messages.importPathRequiresExisting);
      const result=planImagePathArchive(tree,source.imagePathRows,source.archiveMedia);
      setImportNodes(result.previewNodes);setImportDefinitions(result.propertyDefinitions);setPreviewMode("merge");setImportPresence({});
      importImages.current={};setImportImageCount(source.imagePathRows.length);setImportProgress("");setImportWarnings([]);setImportIssues([]);resetApproval();
      setImportPreviewSettings(JSON.stringify(settings));importPreviewReadKey.current=importReadKey.current;
      openImportDialog("importPreview");return;
    }
    const epoch=accountImportEpoch.current;
    const { previewImport, readImportSource } = await import("./import-source");
    if(epoch!==accountImportEpoch.current)return;
    const destination =
      target === "current" && tree?.id === importTreeId.current ? definitions : undefined;
    resetApproval();
    setImportIssues(source.issues??[]);
    if(source.matchedPathUpdate&&(target!=="current"||mode==="add"))throw Error(messages.importPathRequiresExisting);
    const result = previewImport(source, settings, destination,mode!=="add");
    setPreviewMode(mode);
    const presence=importFormat==="externalLinks"&&mode==="merge"?Object.fromEntries(Object.entries(result.presence).map(([id,value])=>[id,result.nodes.find(n=>n.id===id)?.kind==="category"?{fields:["kind"],properties:[]}:value])):result.presence;
    setImportPresence(presence);
    const languageFiles = languageFilesRef.current;
    const alternatives = [];
    for (const [code, file] of languageFiles?.alternatives ?? []) {
      const translatedSource = await readImportSource(
        file,
        "auto",
        {
          ...settings,
          rtl: code === "ar" ? true : code === "en" || code === "de" ? false : settings.rtl,
        },
        { ocrLanguage, forceOcr, progress: setImportProgress },
      );
      const mapping = translatedSource.columns.length
        ? translatedSource.columns.includes(settings.mapping?.name ?? "")
          ? settings.mapping
          : detectMapping(translatedSource.columns)
        : null;
      alternatives.push({
        ...previewImport(translatedSource, { ...settings, mapping }, destination,mode!=="add"),
        code,
      });
    }
    if(epoch!==accountImportEpoch.current)return;
    const localized = alternatives.length ? mergeLanguagePreviews(result, alternatives) : result;
    setImportNodes(localized.nodes);
    setImportDefinitions(localized.definitions);
    setNameVariants(
      languageFiles && importFileRef.current
        ? importFileNameVariants(
            languageFiles.base,
            importFileRef.current.name.replace(/\.[^.]+$/, ""),
            languageFiles.alternatives.filter(([code]) => code !== languageFiles.manualAlternativeLanguage),
          )
        : undefined,
    );
    setImportColor(result.color || null);
    setImportWarnings(result.warnings);
    setImportIssues(mergeImportIssues(result.issues??[],...alternatives.map(a=>(a.issues??[]).map(issue=>({...issue,affected:a.code+" / "+issue.affected})))));
    importImages.current = result.images;
    setImportImageCount(Object.keys(result.images).length+Object.keys(source.archiveMedia??{}).length);
    setImportPreviewSettings(JSON.stringify(settings));
    importPreviewReadKey.current = importReadKey.current;
    setImportProgress("");
    openImportDialog("importPreview");
  }
  async function selectFile(file: File, manual = false, languageFiles?: ImportLanguageFiles, external = false, classify = false, sharedPrepared?: {format:SharedFileImportFormat;title:string;archiveMedia?:ArchiveMedia}) {
    if (!protect()) return;
    const epoch=accountImportEpoch.current;
    await run(async () => {
      setImportProgress("");
      languageFilesRef.current = languageFiles ?? null;
      setNameVariants(undefined);
      setImportDefinitions(undefined);
      setImportColor(null);
      setImportNodes(null);
      setImportSource(null);
      setSettingsMode("ignore");
      setImportPreviewSettings("");
      importPreviewReadKey.current = "";
      setImportWarnings([]);
      setImportIssues([]);resetApproval();
      importUploaded.current = {};
      const { readImportSource } = await import("./import-source");
      if(epoch!==accountImportEpoch.current)return;
      const settings: ImportSettings = {
        ...importSettings,
        ...(external?{useMetadata:true}:{}),
        rtl: getLocale(language).direction === "rtl",
        mapping: null,
      };
      const zip =
        !manual &&
        ((sharedPrepared?.format??importFormat) === "zip" ||
          /\.zip$/i.test(file.name) ||
          /^(application\/(x-zip-compressed|zip))$/i.test(file.type));
      if (zip && allowLibraryZip && !sharedPrepared) {
        if (languageFiles) throw Error(messages.chooseFileTypeManually);
        if (!allowLibraryZip) throw Error(messages.libraryImportOnlyInManagement);
        if (dirty) throw Error(messages.libraryArchiveSaveFirst);
        if (file.size > 24 * 1024 * 1024) throw Error(messages.libraryArchiveTooLarge);
        const { prepareLibraryImport } = await import("./import-library");
        try {setArchivePreview(
          await prepareLibraryImport(
            file,
            { ...settings, mapping: importSettings.mapping },
            {
              ocrLanguage,
              forceOcr,
              progress: setImportProgress,
            },
            language,
            newTreeType,
          ),
        );}catch(error){
          setImportIssues([importErrorIssue(error,file.name)]);
          openImportDialog("importPreview");
          setImportProgress("");throw error;
        }
        setImportProgress("");
        openImportDialog("importArchivePreview");
        return;
      }
      let source:ImportSource;
      try{
        if(zip){
          if(languageFiles)throw Error(messages.chooseFileTypeManually);
          const {readDataImportZip}=await import("./data-import-zip");
          const archive=await readDataImportZip(file);
          source=await readImportSource(archive.manifest,"json",settings,{ocrLanguage,forceOcr,progress:setImportProgress});
          source.archiveMedia=archive.media;
          if(archive.imagePathRows){source.imagePathRows=archive.imagePathRows;source.matchedPathUpdate=true;}
          file=archive.manifest;
        }else source=await readImportSource(file,external?"json":manual?(["csv","tsv"].includes(importFormat)?importFormat:"txt"):(sharedPrepared?.format??importFormat),settings,{ocrLanguage,forceOcr,progress:setImportProgress});
        if(sharedPrepared?.archiveMedia)source.archiveMedia=sharedPrepared.archiveMedia;
      }catch(error){
        if(epoch!==accountImportEpoch.current)return;
        setImportIssues([importErrorIssue(error,file.name)]);
        openImportDialog("importPreview");
        setImportProgress("");throw error;
      }
      if(epoch!==accountImportEpoch.current)return;
      if (source.settingsOnly) {
        if (!tree || !owned || isMetaTree(tree) || isPropertyTree(tree) || tree.id.startsWith("system-") || !isCurrentTree(tree))
          throw Error(messages.treeSettingsOpenTarget);
        setImportTarget("current");
        importTreeId.current=tree.id;
        setSettingsMode("merge");
        setImportSource(source);
        setImportProgress("");
        openImportDialog("importPreview");
        return;
      }
      if (source.columns.length) settings.mapping = detectMapping(source.columns);
      importFileRef.current = file;
      importReadKey.current = importReadOptionsKey(settings, ocrLanguage, forceOcr);
      setImportSource(source);
      setImportSettings(settings);
      setImportName(sharedPrepared?.title??file.name.replace(/\.[^.]+$/, ""));
      // Keep mapping available even if the first automatic guess requires correction.
      try {
        let mode:ImportMode=external?(classify&&importTarget==="current"?"merge":"add"):importMode,target=importTarget;
        if(external)setImportMode(mode);
        if(source.matchedPathUpdate&&target==="new"&&tree&&owned&&!isMetaTree(tree)&&!isPropertyTree(tree)&&!tree.id.startsWith("system-")&&isCurrentTree(tree)){
          target="current";setImportTarget("current");importTreeId.current=tree.id;
        }
        if(source.imagePathRows){
          if(target!=="current"||!tree||!owned||isMetaTree(tree)||isPropertyTree(tree)||tree.id.startsWith("system-")||!isCurrentTree(tree))throw Error(messages.importPathRequiresExisting);
          mode="merge";setImportMode("merge");
        }
        if(source.matchedPathUpdate&&target==="current"){
          // Legacy reviewed path files refer to the full tree, not the current
          // visual scope. Default them to a non-destructive matched import.
          if(mode==="add"){mode="merge";setImportMode("merge");}
          setImportParent("");setImportPosition(0);
        }
        await showImportPreview(source, settings,mode,target);
      } catch (error) {
        if(epoch!==accountImportEpoch.current)return;
        setImportNodes(null);
        setImportIssues(mergeImportIssues(source.issues??[],[importErrorIssue(error,file.name)]));
        if (!languageFiles) openImportDialog("importPreview");
        setImportProgress("");
        throw error;
      }
    });
  }
  async function previewSharedFile() {
    if (!sharedFile || busy || !protect()) return;
    const epoch=accountImportEpoch.current;
    let prepared: Awaited<ReturnType<typeof sharedFileForImport>> | undefined;
    const ok=await run(async()=>{
      const reader=(window as NativeShareHost).aghsanReadSharedFile;
      if(!reader)throw Error(messages.sharedFileReadError);
      const file=await readNativeSharedFile(sharedFile,reader);
      prepared=await sharedFileForImport(file,importFormat);
    });
    if(ok&&prepared&&epoch===accountImportEpoch.current)await selectFile(prepared.file,false,undefined,false,false,prepared);
  }
  async function previewSharedBatch() {
    if (!sharedBatch.some(row=>row.selected) || busy || !protect()) return;
    const epoch=accountImportEpoch.current;
    let prepared: Awaited<ReturnType<typeof sharedMediaBatchForImport>> | undefined;
    const ok=await run(async()=>{
      const reader=(window as NativeShareHost).aghsanReadSharedFile;
      if(!reader)throw Error(messages.sharedFileReadError);
      prepared=await sharedMediaBatchForImport(sharedBatch,reader);
    });
    if(ok&&prepared&&epoch===accountImportEpoch.current)await selectFile(prepared.file,false,undefined,false,false,{...prepared,title:catalog.sharedMediaTitle[language]});
  }
  async function prepareSourceLibrary(input:SourceLibraryInput,stillActive=()=>true){
    const preview=await api("/api/external-source-library",{action:"preview",...input});
    if(!stillActive())return;
    sourceLibraryInput.current=input;
    setSourceLibraryPreview(preview);
    openImportDialog("importPreview");
  }
  // Already authorized, visible Google metadata. This uses exactly the same
  // preview token/commit path as manually pasted source links, with no paid
  // or public-metadata calls and no classifier.
  async function previewPreparedSourceLinks(links:ExternalLink[],folderId?:string,stillActive=()=>true){
    if(!protect()||busy||!stillActive())return;
    setSourceLibraryPreview(null);sourceLibraryInput.current=null;
    await run(()=>prepareSourceLibrary({links,language,classify:false,folderId,privateOnly:true},stillActive));
  }
  async function previewExternalLinks(text: string, _fetchMetadata: boolean, classify = true, semanticConsent = false, sourceLibrary=false, folderId?:string) {
    if(!protect()||busy)return;
    const epoch=accountImportEpoch.current;
    const stillActive=()=>epoch===accountImportEpoch.current;
    const classifyRequest=(body:Parameters<typeof api>[1])=>{if(!stillActive())throw Error(messages.theTreeChangedWhilePreparingTheRequest);return api("/api/classify-external-links",body);};
    setSourceLibraryPreview(null);sourceLibraryInput.current=null;
    const destination=importTarget==="current"?tree:null;
    let file:File|undefined;
    let semanticFallback=false;
    const ok=await run(async()=>{
      let links=extractExternalLinks(text);
      // Preserve independent user-entered text. Even older callers requesting
      // enrichment cannot feed provider-derived titles into import or AI.
      if(sourceLibrary&&importTarget==="new"){
        if(classify&&semanticConsent){
          const {classifyLinksForPreview}=await import("./semantic-link-preview");
          try{
            if(!stillActive())return;
            const targets=await api("/api/external-source-library",{action:"targets",links,language,classify,folderId});
            for(const target of targets.targets){
              if(!stillActive())return;
              const subset=links.filter(link=>link.source.replace(/^www\./i,"")===target.source);
              const proposed=await classifyLinksForPreview(subset,language,target.tree,null,classifyRequest,(done,total)=>setImportProgress(catalog.semanticClassificationProgress[language].replace("{0}",String(done)).replace("{1}",String(total))));
              if(!stillActive())return;
              const assignments=new Map(proposed.links.map(link=>[link.key,link]));
              links=links.map(link=>assignments.get(link.key)??link);
              if(proposed.fallback){setNotice(messages.semanticClassificationFallback);break;}
            }
          }finally{setImportProgress("");}
        }
        if(stillActive())await prepareSourceLibrary({links,language,classify,folderId},stillActive);
        return;
      }
      if(destination&&!isCurrentTree(destination))throw Error(messages.theTreeChangedWhilePreparingTheRequest);
      if(classify&&semanticConsent){
        const {classifyLinksForPreview}=await import("./semantic-link-preview");
        try{
          if(!stillActive())return;
          const classified=await classifyLinksForPreview(links,language,destination,importParent||null,
            classifyRequest,
            (done,total)=>setImportProgress(catalog.semanticClassificationProgress[language].replace("{0}",String(done)).replace("{1}",String(total))));
          if(!stillActive())return;
          links=classified.links;semanticFallback=classified.fallback;
        }finally{setImportProgress("");}
        if(destination&&!isCurrentTree(destination))throw Error(messages.theTreeChangedWhilePreparingTheRequest);
      }
      if(!stillActive())return;
      const bundle=externalLinkPackage(links,language,destination?.nodes,importParent||null,classify);
      if(!bundle.data.nodes.length)throw Error(messages.externalLinksAlreadyExist);
      file=new File([JSON.stringify(bundle.data)],catalog.externalLinks[language]+".json",{type:"application/json"});
    });
    if(ok&&file&&stillActive()){
      await selectFile(file,false,undefined,true,classify);
      if(semanticFallback&&stillActive()){setNotice(messages.semanticClassificationFallback);setImportWarnings(prior=>[...prior,messages.semanticClassificationFallback]);}
    }
  }
  async function confirmSourceLibraryImport(){
    const input=sourceLibraryInput.current,preview=sourceLibraryPreview;
    if(!input||!preview||busy||!protect())return;
    const commit=async()=>{
      await run(async()=>{
        const result=await api("/api/external-source-library",{action:"commit",...input,token:preview.token});
        await refreshLibrary();
        setSourceLibraryPreview(null);sourceLibraryInput.current=null;
        closeImportDialog();
        const first=result.groups.find((group:{added:number})=>group.added>0);
        if(first)await openImportedTree(first.id);
        setNotice(messages.sourceLibraryConfirm);
      });
    };
    if(dirty)requestLeave(commit);else await commit();
  }
  async function refreshPreview() {
    if (!importSource || importSource.settingsOnly || importSource.imagePathRows || !importFileRef.current) return;
    await run(async () => {
      let source = importSource;
      let settings = importSettings;
      const readKey = importReadOptionsKey(settings, ocrLanguage, forceOcr);
      if (readKey !== importReadKey.current) {
        const { readImportSource } = await import("./import-source");
        const priorMedia=source.archiveMedia;
        source = await readImportSource(importFileRef.current!, source.format, settings, {
          ocrLanguage,
          forceOcr,
          progress: setImportProgress,
        });
        source.archiveMedia=priorMedia;
        importReadKey.current = readKey;
        setImportSource(source);
        if (source.columns.length && !source.columns.includes(settings.mapping?.name || "")) {
          settings = { ...settings, mapping: detectMapping(source.columns) };
          setImportSettings(settings);
        }
      }
      try {await showImportPreview(source,settings);}catch(error){
        setImportNodes(null);setImportIssues(mergeImportIssues(source.issues??[],[importErrorIssue(error,importFileRef.current?.name??"")]));
        setImportProgress("");throw error;
      }
    });
  }
  async function confirmImport(translations?: {
    nodes: Node[];
    definitions: PropertyDefinition[];
    nameVariants?: NameVariants;
  }) {
    if (busy || !importApproved(importIssues,repairsApproved)) return;
    if(importSource?.imagePathRows&&(translations||!planned?.insertion||importMode!=="merge"||importTarget!=="current"||importParent))return;
    if(planned?.error){await run(async()=>{throw Error(planned.error);});return;}
    setImportValidationIssue(null);
    if (importSource?.settingsOnly) {
      if (!importSource.settings || settingsMode === "ignore") return;
      await run(async () => {
        const d = currentDestination();
        d.assertCurrent();
        await applySettings(adaptTreeSettings(importSource.settings!,d.tree),settingsMode,d.tree.id);
        setImportSource(null);
        closeImportDialog();
        setNotice(messages.treeSettingsImported);
      });
      return;
    }
    if (dirty && importTarget === "new") {
      requestLeave(() => performAcceptImport(translations));
      return;
    }
    await performAcceptImport(translations);
  }
  function currentDestination() {
    if (!tree || !owned || tree.id !== importTreeId.current)
      throw Error(messages.couldNotCompleteTheOperation);
    const destinationTree = tree;
    const epoch=accountImportEpoch.current;
    const assertCurrent = () => {
      if (epoch!==accountImportEpoch.current||!isCurrentTree(destinationTree))
        throw Error(messages.theTreeChangedWhilePreparingTheRequest);
    };
    return {
      tree: destinationTree,
      parent: importParent || null,
      position: importPosition,
      assertCurrent,
    };
  }

  async function performAcceptImport(translations?: {
    nodes: Node[];
    definitions: PropertyDefinition[];
    nameVariants?: NameVariants;
  }) {
    if (!importNodes || (importTarget !== "current" && !importName.trim()) || importNeedsPreview)
      return;
    await run(async () => {
      const destination = importTarget === "current" ? currentDestination() : null;
      const { prepareImport } = await import("./prepare-import");
      let prepared:Awaited<ReturnType<typeof prepareImport>>;
      let relations:RelationType[]|undefined;
      try{
      relations=destination?mergeRelationTypes(destination.tree.relationTypes,importSettings.useMetadata?importSource?.relationTypes:undefined):importSettings.useMetadata?importSource?.relationTypes:undefined;
      prepared = await prepareImport({
        previewNodes: translations?.nodes ?? importNodes,
        definitions: translations?.definitions ?? importDefinitions,
        destination,
        automaticTranslation: false,
        mode:importMode,presence:importPresence,
        plannedInsertion:translations?undefined:planned?.insertion,
        archiveMedia:importSource?.archiveMedia,
        archiveProgress:importSource?.imagePathRows?(done,total)=>setImportProgress(catalog.filePropertyUploading[language]+" "+done+" / "+total):undefined,
        images: importImages.current,
        uploaded: importUploaded.current,
        validatePrepared:async (candidate,phase)=>{
          // Native local byte references must be actual approved image types,
          // not merely data URLs with a claimed image MIME.
          for(const [id,data] of Object.entries(importImages.current)){
            const image=/^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(data);
            if(!image||image[2].length>Math.ceil(maxMediaBytes*4/3)+4||
              identifyMedia(Uint8Array.from(atob(image[2].slice(0,128)),c=>c.charCodeAt(0)),image[1])!==image[1])
              throw Error(messages.importSafetyMissingMedia+" / "+(importNodes?.find(n=>n.id===id)?.name??id));
          }
          const levels=destination?.tree.nodeLevels??(destination?undefined:importSettings.useMetadata?importSource?.nodeLevels:undefined);
          validateTreeCandidate({nodes:candidate.nodes,definitions:candidate.definitions,nodeLevels:levels,relationTypes:relations,
            baseline:destination?.tree.nodes,priorDefinitions:destination?.tree.propertyDefinitions,
            priorNodeLevels:destination?.tree.nodeLevels,priorRelationTypes:destination?.tree.relationTypes});
          // Check attached preference names before uploading media or changing
          // tree content. Use the same mapped settings as the later commit.
          if(importSource?.settings&&settingsMode!=="ignore"){
            const mapped=adaptTreeSettings(importSource.settings,{nodes:candidate.nodes,propertyDefinitions:candidate.definitions},
              importSettings.useMetadata&&importSource.metadata?candidate.insertion?.idMap:undefined,
              importSettings.useMetadata&&importSource.metadata?candidate.insertion?.propertyMap:undefined);
            portablePreferenceChanges(destination?preferences.values:{},mapped,settingsMode,destination?.tree.id??"import-preview");
          }
          destination?.assertCurrent();
          // The same server authorization/validation is run before any
          // uploads or destination mutation. No write can occur here.
          if(!preferences.isolated&&(!importSource?.archiveMedia||phase==="after"||importSource?.imagePathRows)){
            // Before a large image upload, the exact owned revision must still
            // exist. Validate its existing media first; proposed placeholder IDs
            // can only be authorized after the actual uploads.
            const baseline=importSource?.imagePathRows&&phase==="before"?destination?.tree:undefined;
            const result=await api("/api/trees",{action:"validateImport",
              targetId:destination?.tree.id,version:destination?.tree.version,
              name:destination?.tree.name??importName,type:destination?.tree.type??newTreeType,
              folder:destination?.tree.folder??null,
              nameVariants:destination?undefined:translations?.nameVariants??(nameVariants&&languageFilesRef.current?{...nameVariants,[languageFilesRef.current.base]:importName}:undefined),
              nodes:baseline?.nodes??candidate.nodes,propertyDefinitions:baseline?.propertyDefinitions??candidate.definitions,
              nodeLevels:levels,relationTypes:relations,color:destination?.tree.color??importColor,
              taskStages:destination?.tree.taskStages??(destination?undefined:importSettings.useMetadata?importSource?.taskStages:undefined),
              examPlan:destination?.tree.examPlan??(destination?undefined:importSettings.useMetadata?importSource?.examPlan:undefined),
            });
            if(result?.ok!==true)throw Error(messages.couldNotCompleteTheOperation);
          }
          destination?.assertCurrent();
        },
      });
      }catch(error){
        setImportProgress("");
        setImportValidationIssue(importErrorIssue(error, destination?.tree.name??importName));
        throw error;
      }
      if (prepared.kind === "insertion") {
        if (!applyInsertion(prepared.insertion, importParent || null, relations)) return;
        setImportNodes(null);
        closeImportDialog();
        if (importSource?.settings && settingsMode !== "ignore") {
          await applySettings(adaptTreeSettings(importSource.settings,
            {nodes:prepared.insertion.nodes,propertyDefinitions:prepared.insertion.propertyDefinitions},
            importSettings.useMetadata && importSource.metadata ? prepared.insertion.idMap : undefined,
            importSettings.useMetadata && importSource.metadata ? prepared.insertion.propertyMap : undefined),
            settingsMode,destination!.tree.id);
        }
        if(importSource?.imagePathRows)clearAccountImport();
        setNotice(messages.nodesInsertedSaveToKeepTheChanges);
        return;
      }
      const result = await api("/api/trees", {
        name: importName,
        nameVariants:
          translations?.nameVariants ??
          (nameVariants && languageFilesRef.current
            ? { ...nameVariants, [languageFilesRef.current.base]: importName }
            : undefined),
        type: newTreeType,
        folder: null,
        nodes: prepared.nodes,
        propertyDefinitions: translations?.definitions ?? importDefinitions,
        color: importColor,
        taskStages: importSettings.useMetadata ? importSource?.taskStages : undefined,
        examPlan: importSettings.useMetadata ? importSource?.examPlan : undefined,
        nodeLevels: importSettings.useMetadata ? importSource?.nodeLevels : undefined,
        relationTypes: importSettings.useMetadata ? importSource?.relationTypes : undefined,
      });
      await refreshLibrary();
      setImportNodes(null);
      closeImportDialog();
      await openImportedTree(result.id);
      if (importSource?.settings && settingsMode !== "ignore") {
        await applySettings(adaptTreeSettings(importSource.settings,
          {nodes:prepared.nodes,propertyDefinitions:translations?.definitions ?? importDefinitions}),
          settingsMode,result.id);
      }
      setNotice(messages.treeImportedAsAPrivateCopy);
    });
  }
  async function confirmLibraryImport() {
    if (busy || !archivePreview || !tree || !allowLibraryZip || !importApproved(archivePreview.issues??[],repairsApproved)) return;
    const id = tree.id;
    const ok = await run(async () => {
      if (dirty) throw Error(messages.libraryArchiveSaveFirst);
      const { uploadLibraryArchive } = await import("../library/library-archive-client");
      await uploadLibraryArchive(archivePreview.file, null);
      setArchivePreview(null);
      await refreshLibrary();
    });
    if (ok) {
      closeImportDialog();
      await refreshManagement(id);
      setNotice(messages.libraryArchiveImported);
    }
  }
  return {
    start,
    clearAccountImport,
    allowLibraryZip,
    archivePreview,
    confirmLibraryImport,
    selectFile,
    sharedFile,
    previewSharedFile,
    sharedBatch,
    updateSharedBatch,
    previewSharedBatch,
    previewExternalLinks,previewPreparedSourceLinks,
    sourceLibraryPreview,confirmSourceLibraryImport,
    refreshPreview,
    confirmImport,
    importTarget,
    importMode,setImportMode,importPlan:planned?.plan,importPlanError:planned?.error,
    importParent,
    setImportParent,
    importPosition,
    setImportPosition,
    importSettings,
    setImportSettings,
    importSource,
    settingsMode,
    setSettingsMode:(value:TransferMode|"ignore")=>{resetApproval();setSettingsMode(value);},
    importWarnings,
    importIssues,
    importValidationIssue,
    repairsApproved,
    setRepairsApproved,
    importImageCount,
    importNeedsPreview,
    importText,
    setImportText,
    importName,
    setImportName:(value:string)=>{resetApproval();setImportName(value);},
    importNodes,
    importDefinitions,
    importProgress,
    forceOcr,
    setForceOcr,
    ocrLanguage,
    setOcrLanguage,
    fileRef,
    importFormat,
    setImportFormat,
    importNameVariants:
      nameVariants && languageFilesRef.current
        ? { ...nameVariants, [languageFilesRef.current.base]: importName }
        : undefined,
  };
}

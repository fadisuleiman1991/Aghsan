"use client";
import { useRef, useState } from "react";
import { isMetaTree } from "../../domain/meta/meta-tree";
import { children } from "../../domain/trees/model";
import type { Node, Tree } from "../../domain/trees/model";
import type { NameVariants } from "../../domain/library/localized-library-name";
import type { PropertyDefinition } from "../../domain/properties/tree-properties";
import { api } from "../../infrastructure/browser/workspace-api";
import { getLocale } from "../../shared/i18n/locales";
import type { Language } from "../../shared/i18n/locales";
import { messages } from "../../shared/i18n/translations";
import { useSavedState } from "../preferences/settings-store";
import type { ImportInsertion } from "./prepare-import";
import { defaultImportSettings, detectMapping } from "./import-mapping";
import type { ImportSettings } from "./import-mapping";
import type { ImportSource } from "./import-source";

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
  openImportDialog: (dialog: "import" | "importPreview") => void;
  closeImportDialog: () => void;
  applyInsertion: (
    insertion: ImportInsertion,
    parent: string | null,
  ) => boolean;
  refreshLibrary: () => Promise<unknown>;
  openImportedTree: (id: string) => Promise<unknown>;
  setNotice: (message: string) => void;
};

function importReadOptionsKey(
  settings: ImportSettings,
  ocrLanguage: string,
  forceOcr: boolean,
) {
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
  setNotice,
}: ImportWorkspace) {
  const [importSettings, setImportSettings] = useSavedState<ImportSettings>(
    "account:import",
    defaultImportSettings,
  );
  const [importSource, setImportSource] = useState<ImportSource | null>(null);
  const [importImageCount, setImportImageCount] = useState(0);
  const [importWarnings, setImportWarnings] = useState<string[]>([]);
  const [importPreviewSettings, setImportPreviewSettings] = useState("");
  const importFileRef = useRef<File | null>(null);
  const importReadKey = useRef("");
  const importPreviewReadKey = useRef("");
  const importImages = useRef<Record<string, string>>({});
  const importUploaded = useRef<Record<string, string>>({});
  const [importTarget, setImportTarget] = useState<"new" | "current">("new");
  const [importParent, setImportParent] = useState("");
  const [importPosition, setImportPosition] = useState(0);
  const importTreeId = useRef<string | null>(null);
  const [importColor, setImportColor] = useState<string | null>(null);
  const [importDefinitions, setImportDefinitions] = useState<
    PropertyDefinition[] | undefined
  >(undefined);
  const [importText, setImportText] = useState(""),
    [importName, setImportName] = useState(""),
    [importNodes, setImportNodes] = useState<Node[] | null>(null),
    [importProgress, setImportProgress] = useState(""),
    [forceOcr, setForceOcr] = useSavedState("account:ocrForce", false),
    [ocrLanguage, setOcrLanguage] = useSavedState(
      "account:ocrLanguage",
      "ara+eng",
    );
  const fileRef = useRef<HTMLInputElement>(null);
  const [importFormat, setImportFormat] = useState("auto");
  const [importTranslationsOpen, setImportTranslationsOpen] = useState(false);

  const importNeedsPreview =
    !!importSource &&
    (JSON.stringify(importSettings) !== importPreviewSettings ||
      importReadOptionsKey(importSettings, ocrLanguage, forceOcr) !==
        importPreviewReadKey.current);

  function start(intoCurrent = false) {
    if (intoCurrent && isMetaTree(tree)) return;
    if (!protect()) return;
    if (intoCurrent && (!tree || !owned)) return;
    setImportTarget(intoCurrent ? "current" : "new");
    setImportTranslationsOpen(false);
    importTreeId.current = intoCurrent ? tree!.id : null;
    const parent = intoCurrent ? scope || "" : "";
    setImportParent(parent);
    setImportPosition(
      intoCurrent ? children(tree!.nodes, parent || null).length : 0,
    );
    setImportNodes(null);
    setImportSource(null);
    setImportWarnings([]);
    setImportImageCount(0);
    setImportPreviewSettings("");
    openImportDialog("import");
  }
  async function showImportPreview(
    source: ImportSource,
    settings: ImportSettings,
  ) {
    const { previewImport } = await import("./import-source");
    const result = previewImport(
      source,
      settings,
      importTarget === "current" && tree?.id === importTreeId.current
        ? definitions
        : undefined,
    );
    setImportNodes(result.nodes);
    setImportDefinitions(result.definitions);
    setImportColor(result.color || null);
    setImportWarnings(result.warnings);
    importImages.current = result.images;
    setImportImageCount(Object.keys(result.images).length);
    setImportPreviewSettings(JSON.stringify(settings));
    importPreviewReadKey.current = importReadKey.current;
    setImportProgress("");
    openImportDialog("importPreview");
  }
  async function selectFile(file: File, manual = false) {
    if (!protect()) return;
    await run(async () => {
      setImportProgress("");
      setImportDefinitions(undefined);
      setImportColor(null);
      setImportNodes(null);
      setImportSource(null);
      setImportPreviewSettings("");
      importPreviewReadKey.current = "";
      setImportWarnings([]);
      importUploaded.current = {};
      const { readImportSource } = await import("./import-source");
      const settings: ImportSettings = {
        ...importSettings,
        rtl: getLocale(language).direction === "rtl",
        mapping: null,
      };
      const source = await readImportSource(
        file,
        manual ? "txt" : importFormat,
        settings,
        { ocrLanguage, forceOcr, progress: setImportProgress },
      );
      if (source.columns.length)
        settings.mapping = detectMapping(source.columns);
      importFileRef.current = file;
      importReadKey.current = importReadOptionsKey(
        settings,
        ocrLanguage,
        forceOcr,
      );
      setImportSource(source);
      setImportSettings(settings);
      setImportName(file.name.replace(/\.[^.]+$/, ""));
      // Open the mapper even if the first automatic guess requires correction.
      openImportDialog("importPreview");
      await showImportPreview(source, settings);
    });
  }
  async function refreshPreview() {
    if (!importSource || !importFileRef.current) return;
    await run(async () => {
      let source = importSource;
      let settings = importSettings;
      const readKey = importReadOptionsKey(settings, ocrLanguage, forceOcr);
      if (readKey !== importReadKey.current) {
        const { readImportSource } = await import("./import-source");
        source = await readImportSource(
          importFileRef.current!,
          source.format,
          settings,
          { ocrLanguage, forceOcr, progress: setImportProgress },
        );
        importReadKey.current = readKey;
        setImportSource(source);
        if (
          source.columns.length &&
          !source.columns.includes(settings.mapping?.name || "")
        ) {
          settings = { ...settings, mapping: detectMapping(source.columns) };
          setImportSettings(settings);
        }
      }
      await showImportPreview(source, settings);
    });
  }
  async function confirmImport(translations?: { nodes: Node[]; definitions: PropertyDefinition[]; nameVariants?: NameVariants }) {
    if (busy) return;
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
    const assertCurrent = () => {
      if (!isCurrentTree(destinationTree))
        throw Error(messages.theTreeChangedWhilePreparingTheRequest);
    };
    return {
      tree: destinationTree,
      parent: importParent || null,
      position: importPosition,
      assertCurrent,
    };
  }

  async function performAcceptImport(translations?: { nodes: Node[]; definitions: PropertyDefinition[]; nameVariants?: NameVariants }) {
    if (
      !importNodes ||
      (importTarget !== "current" && !importName.trim()) ||
      importNeedsPreview
    )
      return;
    await run(async () => {
      const destination =
        importTarget === "current" ? currentDestination() : null;
      const { prepareImport } = await import("./prepare-import");
      const prepared = await prepareImport({
        previewNodes: translations?.nodes ?? importNodes,
        definitions: translations?.definitions ?? importDefinitions,
        destination,
        automaticTranslation: false,
        images: importImages.current,
        uploaded: importUploaded.current,
      });
      if (prepared.kind === "insertion") {
        if (!applyInsertion(prepared.insertion, importParent || null)) return;
        setImportNodes(null);
        closeImportDialog();
        setNotice(messages.nodesInsertedSaveToKeepTheChanges);
        return;
      }
      const result = await api("/api/trees", {
        name: importName,
        nameVariants: translations?.nameVariants,
        type: newTreeType,
        folder: null,
        nodes: prepared.nodes,
        propertyDefinitions: translations?.definitions ?? importDefinitions,
        color: importColor,
      });
      await refreshLibrary();
      setImportNodes(null);
      closeImportDialog();
      await openImportedTree(result.id);
      setNotice(messages.treeImportedAsAPrivateCopy);
    });
  }
  return {
    start,
    selectFile,
    refreshPreview,
    confirmImport,
    importTarget,
    importParent,
    setImportParent,
    importPosition,
    setImportPosition,
    importSettings,
    setImportSettings,
    importSource,
    importWarnings,
    importImageCount,
    importNeedsPreview,
    importText,
    setImportText,
    importName,
    setImportName,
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
    importTranslationsOpen,
    setImportTranslationsOpen,
  };
}

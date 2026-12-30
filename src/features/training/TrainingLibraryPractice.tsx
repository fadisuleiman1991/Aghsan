"use client";
import {CompactField} from "../../shared/ui/CompactField";
import { useId, useState } from "react";
import { Layers, Plus, Settings, UserRound } from "lucide-react";
import { baseTypes } from "../../domain/trees/model";
import { folderColor, type LibraryFolder } from "../../domain/library/library-folders";
import { messages } from "../../shared/i18n/translations";
import ActionButton from "../../shared/ui/ActionButton";
import Dialog from "../../shared/ui/Dialog";
import FieldMenu from "../../shared/ui/FieldMenu";
import { WorkspaceContext, type WorkspaceController } from "../../workspace/context";
import { usePreferences } from "../preferences/preferences";
import LibraryCatalog from "../library/components/LibraryCatalog";
import LibraryRootToggle from "../library/components/LibraryRootToggle";
import LibrarySearch from "../library/components/LibrarySearch";
import type { LibraryTree, LibraryView } from "../library/library-view";
import { trainingOwner, type TourStep } from "./training-tour";

type Draft = {
  kind: "folder" | "tree";
  name: string;
  folder: string;
  type: string;
  editId?: string;
};
const librarySteps: readonly TourStep[] = ["library", "types"];
export const hasLibraryPractice = (step: TourStep) => librarySteps.includes(step);
export const hasAccountPractice = (step: TourStep) =>
  ["account", "preferences", "advanced", "system", "privacy"].includes(step);
const modes = { folders: messages.folders, type: messages.type, visibility: messages.visibility };
const demoFolder = "practice-plan";
const demoTrees = ["practice-content", "practice-knowledge", "practice-tasks"];
const typeOptions = baseTypes.filter((type) => type.id !== "properties");
const draft = (kind: Draft["kind"]): Draft => ({ kind, name: "", folder: "", type: "content" });
const catalogOnlyUser = {
  id: trainingOwner,
  email: "",
  role: "user",
  must_change: 1,
  email_verified: 0,
} as const;

export default function TrainingLibraryPractice({
  treeName,
  step,
}: {
  treeName: string;
  step: TourStep;
}) {
  const { t } = usePreferences();
  const catalogId = useId();
  const [folders, setFolders] = useState<LibraryFolder[]>([]);
  const [trees, setTrees] = useState<LibraryTree[]>([]);
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<LibraryView>("folders");
  const [open, setOpen] = useState(true);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set([demoFolder]));
  const [selected, setSelected] = useState(demoTrees[0]);
  const [form, setForm] = useState<Draft | null>(null);
  if (!hasLibraryPractice(step)) return null;

  const practiceFolders = folders.some((folder) => folder.id === demoFolder)
    ? folders
    : [
        {
          id: demoFolder,
          parent: null,
          name: t(messages.trainingPlan),
          color: folderColor,
          sort_order: 0,
        },
        ...folders,
      ];
  const practiceTrees: LibraryTree[] = [
    {
      id: demoTrees[0],
      owner: trainingOwner,
      folder: demoFolder,
      type: "content",
      name: treeName || t(messages.content),
      visibility: "private",
    },
    {
      id: demoTrees[1],
      owner: "practice-shared",
      folder: null,
      type: "knowledge",
      name: t(messages.exampleWeb),
      visibility: "public",
    },
    {
      id: demoTrees[2],
      owner: trainingOwner,
      folder: null,
      type: "tasks",
      name: t(messages.exampleBuildPhase),
      visibility: "public",
    },
    ...trees,
  ];
  const creating = form;
  const dialogTitle = t(
    creating?.editId
      ? messages.folderName
      : creating?.kind === "tree"
        ? messages.newTree
        : messages.addFolder,
  );
  const begin = (kind: Draft["kind"]) => setForm(draft(kind));
  const openFolder = (id: string) => {
    const folder = practiceFolders.find((item) => item.id === id);
    if (folder)
      setForm({ ...draft("folder"), editId: id, name: folder.name, folder: folder.parent ?? "" });
  };
  const displayExpanded = query.trim()
    ? new Set(practiceFolders.map((folder) => folder.id))
    : expanded;
  // Only transient demonstration data enters the normal library catalog. Read-only
  // account status disables dragging; all remaining callbacks below are local.
  const context = {
    $tr: t,
    user: catalogOnlyUser,
    busy: false,
    types: baseTypes,
    typeName: (type: { name: string }) => t(type.name),
    trees: practiceTrees,
    folders: practiceFolders,
    tree: practiceTrees.find((tree) => tree.id === selected),
    openTree: (id: string) => setSelected(id),
    librarySearch: query,
    setLibrarySearch: setQuery,
    libraryOrder: {},
    folderExpanded: displayExpanded,
    setFolderExpanded: setExpanded,
    libraryDropTarget: undefined,
    libraryItemDropProps: () => ({}),
    manageFolder: openFolder,
    startLibraryDrag: () => {},
    finishLibraryDrag: () => {},
  } as unknown as WorkspaceController;

  return (
    <WorkspaceContext.Provider value={context}>
      <section
        className="training-inline-practice training-library-practice ui-scroll-region"
        aria-label={t(messages.mainLibrary)}
        data-training-library
        data-training-library-step={step}
      >
        <div className="library-tools">
          <button
            type="button"
            className="new-tree primary"
            aria-label={t(messages.newTree)}
            title={t(messages.newTree)}
            onClick={() => begin("tree")}
          >
            <Plus size={18} />
          </button>
          <LibrarySearch value={query} onValueChange={setQuery} t={t} />
          <FieldMenu
            aria-label={t(messages.groupTreesBy)}
            value={mode}
            onValueChange={(value) => {
              setMode(value as LibraryView);
              setOpen(true);
            }}
          >
            {Object.entries(modes).map(([id, label]) => (
              <option key={id} value={id}>
                {t(label)}
              </option>
            ))}
          </FieldMenu>
        </div>
        {mode === "folders" && (
          <div className="library-label main-library-label">
            <LibraryRootToggle
              open={open}
              controls={catalogId}
              onToggle={() => {
                setOpen((value) => !value);
                setExpanded(new Set());
              }}
              onExpandAll={() => {
                setOpen(true);
                setExpanded(new Set(practiceFolders.map((folder) => folder.id)));
              }}
            />
            <button
              type="button"
              className="icon-button library-add"
              aria-label={t(messages.addFolder)}
              title={t(messages.addFolder)}
              onClick={() => begin("folder")}
            >
              <Plus size={18} />
            </button>
          </div>
        )}
        <nav
          className="library ui-scroll-region"
          id={catalogId}
          hidden={!open}
          tabIndex={0}
          aria-label={t(messages.mainLibrary)}
        >
          <LibraryCatalog view={mode} />
        </nav>
        <Dialog
          className="modal"
          open={!!creating}
          title={dialogTitle}
          onCloseRequest={() => setForm(null)}
        >
          {creating && (
            <form
              className="training-practice-form"
              onSubmit={(event) => {
                event.preventDefault();
                if (!creating.name.trim()) return;
                const id = creating.editId ?? crypto.randomUUID();
                const name = creating.name.trim();
                const parent = creating.folder || null;
                if (creating.kind === "folder") {
                  const existing = practiceFolders.find((folder) => folder.id === id);
                  setFolders((items) => [
                    ...items.filter((item) => item.id !== id),
                    {
                      id,
                      name,
                      parent,
                      color: existing?.color ?? folderColor,
                      sort_order: existing?.sort_order ?? practiceFolders.length,
                    },
                  ]);
                } else {
                  setTrees((items) => [
                    ...items,
                    {
                      id,
                      owner: trainingOwner,
                      folder: parent,
                      type: creating.type,
                      name,
                      visibility: "private",
                    },
                  ]);
                  setSelected(id);
                }
                if (parent) setExpanded((items) => new Set([...items, parent]));
                setForm(null);
                setQuery("");
                setOpen(true);
              }}
            >
              <label>
                {t(creating.kind === "tree" ? messages.treeName : messages.folderName)}
                <input
                  value={creating.name}
                  onChange={(event) => setForm({ ...creating, name: event.target.value })}
                  required
                  maxLength={100}
                />
              </label>
              {creating.kind === "tree" && (
                <CompactField label={t(messages.type)}>
              <FieldMenu
                    value={creating.type}
                    onValueChange={(type) => setForm({ ...creating, type })}
                  >
                    {typeOptions.map((type) => (
                      <option key={type.id} value={type.id}>
                        {t(type.name)}
                      </option>
                    ))}
                  </FieldMenu>
                </CompactField>
              )}
              {!creating.editId && (
                <CompactField label={t(messages.trainingLibraryFolderChoice)}>
              <FieldMenu
                    value={creating.folder}
                    onValueChange={(folder) => setForm({ ...creating, folder })}
                  >
                    <option value="">{t(messages.mainLibrary)}</option>
                    {practiceFolders.map((folder) => (
                      <option key={folder.id} value={folder.id}>
                        {folder.name}
                      </option>
                    ))}
                  </FieldMenu>
                </CompactField>
              )}
              <ActionButton type="submit">
                {t(
                  creating.editId
                    ? messages.save
                    : creating.kind === "tree"
                      ? messages.createTree
                      : messages.createFolder,
                )}
              </ActionButton>
              {form && (
                <ActionButton type="button" onClick={() => setForm(null)}>
                  {t(messages.cancel)}
                </ActionButton>
              )}
            </form>
          )}
        </Dialog>
      </section>
    </WorkspaceContext.Provider>
  );
}

export function TrainingAccountPractice({ step }: { step: TourStep }) {
  const { t } = usePreferences();
  const titleId = useId();
  const [details, setDetails] = useState(false);
  const account = step === "account" || step === "privacy";
  const Icon = account ? UserRound : Settings;
  const title = t(account ? messages.accountSettings : messages.workspaceSettings);
  const options =
    step === "advanced" || step === "system"
      ? [
          messages.systemLibraryTree,
          messages.manageInterface,
          messages.systemSettingsOperations,
          messages.manageCode,
        ]
      : account
        ? [messages.accountDisplayName, messages.emailAddress, messages.privacyPolicy]
        : [messages.languageSettings, messages.interfaceTheme, messages.interfaceAnimations];
  return (
    <section
      className="training-inline-practice ui-scroll-region"
      aria-labelledby={titleId}
      data-training-account
    >
      <h2 id={titleId}>{title}</h2>
      <ActionButton
        type="button"
        aria-expanded={details}
        onClick={() => setDetails((value) => !value)}
      >
        <Icon size={17} aria-hidden="true" />
        {t(
          account
            ? messages.accountSettings
            : step === "preferences"
              ? messages.workspaceSettings
              : messages.advancedManagementTrees,
        )}
      </ActionButton>
      <ul className="training-practice-list" hidden={!details}>
        {options.map((label) => (
          <li key={label}>
            <Layers size={16} aria-hidden="true" />
            {t(label)}
          </li>
        ))}
      </ul>
    </section>
  );
}

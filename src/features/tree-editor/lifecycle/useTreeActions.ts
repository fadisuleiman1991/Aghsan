"use client";
import { useAppPrompts } from "../../../shared/ui/AppPrompts";
import { useRef, useState } from "react";
import type { NameVariants } from "../../../domain/library/localized-library-name";
import { api } from "../../../infrastructure/browser/workspace-api";
import { messages } from "../../../shared/i18n/translations";
import type { User } from "../../../shared/accounts/user";
import { inferDefinitions } from "../../../domain/properties/tree-properties";
import { selectableTreeTypes,type Node,type Tree } from "../../../domain/trees/model";
import type { Run, Setter, Refresh, Translate } from "../../../workspace/contracts";

import type { RequestLeave, OpenTree } from "../../../workspace/contracts";
import { isMetaTree } from "../../../domain/meta/meta-tree";
import type { TreeExampleOptions } from "../../../domain/trees/configurable-tree-example";
import { treeCreationExample } from "../../../domain/trees/tree-example";
import { dataColors } from "../../../shared/theme/colors";
import type { useDialogNavigation } from "../../../workspace/hooks/useDialogNavigation";
import type { useTreeEditor } from "../hooks/useTreeEditor";
import type { useTreePresentation } from "../hooks/useTreePresentation";
import { retainSortColumns } from "../sort-priority";

type Dialogs = ReturnType<typeof useDialogNavigation>;
type Editor = ReturnType<typeof useTreeEditor>;
type Presentation = ReturnType<typeof useTreePresentation>;

export function useTreeActions({
  tree,
  owned,
  canEdit,
  dirty,
  user,
  types,
  run,
  protect,
  requestLeave,
  workspace,
  openTree,
  setTree,
  setDirty,
  setPast,
  setFuture,
  setMultiIds,
  clearClipboard,
  setFilters,
  setSort,
  setSearchOptions,
  filteredTreeNodes,
  clearSavedDraft,
  setModal,
  setOps,
  setError,
  setNotice,
  $tr,
  language,
}: Pick<
  Editor,
  "tree" | "owned" | "canEdit" | "dirty" | "setTree" | "setDirty" | "setPast" | "setFuture"
> &
  Pick<Dialogs, "setModal" | "setOps"> &
  Pick<Presentation, "setFilters" | "setSort" | "setSearchOptions" | "filteredTreeNodes"> & {
    user: User | null;
    types: Parameters<typeof treeCreationExample>[2];
    run: Run;
    protect: () => boolean;
    requestLeave: RequestLeave;
    workspace: Refresh;
    openTree: OpenTree;
    clearSavedDraft: (id: string) => Promise<void>;
    setMultiIds: Setter<Set<string>>;
    clearClipboard: () => void;
    setError: (message: string) => void;
    setNotice: (message: string) => void;
    $tr: Translate;
    language: string;
  }) {
  const [typeForm, setTypeForm] = useState({
      name: "",
      icon: "◇",
      color: dataColors.node,
      semantics: "content",
    }),
    [newTree, setNewTree] = useState({ name: "", type: "content", folder: "" });
  const latestTypeCopy=useRef({tree,user,owned,canEdit,dirty,types});
  latestTypeCopy.current={tree,user,owned,canEdit,dirty,types};
  async function persistTree(current: NonNullable<typeof tree>) {
    const result = await api(
      isMetaTree(current)
        ? "/api/meta"
        : owned
          ? "/api/trees"
          : "/api/trees?" + new URLSearchParams({ lang: language }),
      {
        id: current.id,
        metaSnapshot: current.metaSnapshot,
        name: current.name,
        nameVariants:
          current.localizedName?.source === current.name
            ? current.localizedName.variants
            : undefined,
        color: current.color,
        folder: current.folder,
        type: current.type,
        nodes: current.nodes,
        propertyDefinitions: current.propertyDefinitions,
        taskStages: current.taskStages ?? null,
        examPlan: current.examPlan,
        nodeLevels: current.nodeLevels,
        relationTypes: current.relationTypes ?? null,
        version: current.version,
      },
      "PUT",
    );
    if (result.proposed) {
      // The submitted material is not a new saved revision. Reopen confirmed content.
      setDirty(false);
      setPast([]);
      setFuture([]);
      setMultiIds(new Set());
      clearClipboard();
      await openTree(current.id, true);
      return result;
    }
    setTree(
      isMetaTree(current)
        ? result
        : {
            ...current,
            version: result.version,
            nodeAudit: result.nodeAudit,
            draftNodeAudit: undefined,
          },
    );
    if (isMetaTree(current)) {
      setPast([]);
      setFuture([]);
      setMultiIds(new Set());
      clearClipboard();
    } else if (result.typeChanged && (types.find(type=>type.id===current.type)?.semantics??current.type)!=="tasks") {
      // Keep ordinary filters; status remains valid across task-type changes.
      // If the target does not offer task semantics, retire only status rules.
      setFilters(({ status: _status, ...remaining }) => remaining);
      setSort((previous) => retainSortColumns(previous, (key) => key !== "status"));
      setSearchOptions((previous) =>
        previous.field === "status" ? { ...previous, field: "all" } : previous,
      );
    }
    setDirty(false);
    await clearSavedDraft(current.id);
    return result;
  }
  async function save() {
    if (!tree || !canEdit) return false;
    return run(async () => {
      const result = await persistTree(tree);
      setNotice(result.proposed ? messages.collaborationSubmitted : messages.treeSaved);
      await workspace();
    });
  }
  async function createTree(
    e: React.FormEvent,
    includeExample = false,
    nameVariants?: NameVariants,
    exampleOptions?: TreeExampleOptions,
  ) {
    e.preventDefault();
    if (!protect()) return;
    requestLeave(() => performCreateTree(includeExample, nameVariants, exampleOptions));
  }
  async function performCreateTree(
    includeExample: boolean,
    nameVariants?: NameVariants,
    exampleOptions?: TreeExampleOptions,
  ) {
    await run(async () => {
      const t = await api("/api/trees", {
        ...newTree,
        nameVariants,
        folder: newTree.folder || null,
        useTypeDefaults: true,
        ...treeCreationExample(includeExample, newTree.type, types, $tr, exampleOptions),
      });
      setModal(null);
      await workspace();
      await openTree(t.id, true);
    });
  }
  const { requestText } = useAppPrompts();
  async function saveAs(filtered = false) {
    if (!tree || !protect() || isMetaTree(tree)) return;
    const name = await requestText(
      $tr(filtered ? messages.saveACopyUsingCurrentFilters : messages.saveAsPrivateCopy),
      tree.name + (filtered ? $tr(messages.filtered) : $tr(messages.copy)),
      $tr(messages.newCopyName),
    );
    if (!name?.trim()) return;
    await run(async () => {
      const t = await api("/api/trees", {
        name,
        type: tree.type,
        color: tree.color,
        folder: tree.owner === user?.id ? tree.folder : null,
        nodes: filtered
          ? (() => {
              const originalParents = new Map(tree.nodes.map((n) => [n.id, n.parentId]));
              return filteredTreeNodes().map((node) =>
                node.parentId === originalParents.get(node.id)
                  ? node
                  : { ...node, relationTypeId: undefined },
              );
            })()
          : tree.nodes,
        propertyDefinitions: tree.propertyDefinitions,
        taskStages: tree.taskStages ?? null,
        examPlan: tree.examPlan,
        nodeLevels: tree.nodeLevels,
        relationTypes: tree.relationTypes,
      });
      setDirty(false);
      await workspace();
      await openTree(t.id, true);
      setModal(null);
    });
  }
  /** The review provides the exact source snapshot and selected target. A
   * copy never modifies, saves, or discards the original's current edits. */
  async function saveAsType(targetType:string,snapshot:Tree):Promise<boolean>{
    const account=user?.id;
    const selectedType=selectableTreeTypes(types,snapshot.type).find(type=>type.id===targetType);
    const signature=(type:typeof selectedType)=>type?JSON.stringify([type.id,type.semantics,"schemaVersion" in type?type.schemaVersion:undefined]):"";
    const selectedSignature=signature(selectedType);
    const stillCurrent=()=>{
      const current=latestTypeCopy.current;
      return !!selectedSignature&&!!account&&current.user?.id===account&&!current.user?.must_change&&current.tree===snapshot&&
        current.owned&&current.canEdit&&!isMetaTree(snapshot)&&targetType!==snapshot.type&&
        signature(selectableTreeTypes(current.types,snapshot.type).find(type=>type.id===targetType))===selectedSignature;
    };
    if(!stillCurrent()||!protect()){setError(messages.treeTypeChangeStale);return false;}
    const name=await requestText($tr(messages.treeTypeChangeCopy),snapshot.name+$tr(messages.copy),$tr(messages.newCopyName));
    if(!name?.trim())return false;
    if(!stillCurrent()){setError(messages.treeTypeChangeStale);return false;}
    return run(async()=>{
      if(!stillCurrent())throw Error(messages.treeTypeChangeStale);
      const keepSource=latestTypeCopy.current.dirty;
      const t=await api("/api/trees",{
        name:name.trim(),type:targetType,color:snapshot.color,folder:snapshot.owner===account?snapshot.folder:null,
        nodes:snapshot.nodes,propertyDefinitions:snapshot.propertyDefinitions??inferDefinitions(snapshot.nodes),taskStages:snapshot.taskStages??null,
        examPlan:snapshot.examPlan,nodeLevels:snapshot.nodeLevels,relationTypes:snapshot.relationTypes,
        // Existing tree schema is complete. Do not silently merge the selected
        // type's default template or introduce newly required fields.
        useTypeDefaults:false,
      });
      if(typeof t.id!=="string"||!t.id)throw Error(messages.couldNotCompleteTheOperation);
      if(latestTypeCopy.current.user?.id!==account)return;
      if(stillCurrent())setModal(null);
      await workspace().catch(()=>{});
      // Opening the copy is safe only while the original is unchanged and clean.
      if(!keepSource&&stillCurrent()&&!latestTypeCopy.current.dirty)await openTree(t.id,true);
      setNotice(messages.treeTypeChangeCopyCreated);
    });
  }
  async function detach(n: Node, saveDraft: boolean): Promise<string | null> {
    if (!tree || !owned || isMetaTree(tree)) return messages.couldNotCompleteTheOperation;
    if (n.shortcutTo) return messages.cannotDetachShortcut;
    if (dirty && !saveDraft) return messages.saveTheTreeBeforeDetachingABranch;

    let destination: string | undefined;
    let failure = messages.couldNotCompleteTheOperation;
    const saved = await run(async () => {
      try {
        const version = dirty ? (await persistTree(tree)).version : tree.version;
        const result = await api(
          "/api/trees",
          { action: "detach", id: tree.id, nodeId: n.id, version },
          "PUT",
        );
        destination = result.id;
      } catch (reason) {
        failure = reason instanceof Error ? reason.message : messages.couldNotCompleteTheOperation;
      }
    });
    if (!saved || !destination) return failure;

    setOps(null);
    await openTree(destination, true);
    await workspace().catch(() => setNotice(messages.detachedTreeLibraryRefresh));
    return null;
  }
  async function visibility(action: string, id = tree?.id) {
    if (!id || id.startsWith("meta_")) return;
    await run(async () => {
      await api("/api/trees", { id, action }, "PUT");
      await workspace();
      if (tree?.id === id) await openTree(id, true);
      setNotice(
        action === "requestPublic"
          ? messages.publicationRequestSentToTheAdministrator
          : messages.visibilityUpdated,
      );
    });
  }

  return {
    typeForm,
    setTypeForm,
    newTree,
    setNewTree,
    save,
    createTree,
    saveAs,
    saveAsType,
    detach,
    visibility,
  };
}

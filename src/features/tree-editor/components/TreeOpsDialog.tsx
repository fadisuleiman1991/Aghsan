"use client";
import { messages } from "../../../shared/i18n/translations";
import { isMetaTree } from "../../../domain/meta/meta-tree";
import ActionButton from "../../../shared/ui/ActionButton";
import {
  PanelsTopLeft,
  RotateCcw,
  ClipboardPaste,
  Copy,
  FileDown,
  Globe,
  ListTree,
  MessageSquare,
  Lock,
  Pencil,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import { api } from "../../../infrastructure/browser/workspace-api";
import { useTreeControlsState } from "../../../workspace/context";

export default function TreeOpsDialog() {
  const {
    activeType,
    types,
    typeName,
    resetTreePreferences,
    trees,
    moveLibraryItem,
    busy,
    modal,
    startImport,
    setChatPlan,
    tree,
    setModal,
    openChildModal,
    saveAs,
    $tr,
    owned,
    setTree,
    setDirty,
    folders,
    clipboard,
    paste,
    scope,
    user,
    visibility,
    run,
    workspace,
  } = useTreeControlsState();
  const meta = isMetaTree(tree);
  return (
    modal === "treeOps" &&
    tree && (
      <div className="operation-menu embedded tree-operations-menu">
        <div
          className="operation-group"
          role="group"
          aria-label={$tr(messages.editData)}
        >
          <ActionButton disabled={meta} onClick={() => openChildModal("properties")}>
            <ListTree size={18} />
            {$tr(messages.treeProperties)}
          </ActionButton>
          {owned && !meta && (
            <ActionButton
              onClick={() => {
                const name = prompt($tr(messages.treeName), tree.name);
                if (name?.trim()) {
                  setTree({ ...tree, name: name.trim() });
                  setDirty(true);
                  setModal(null);
                }
              }}
            >
              <Pencil />
              {$tr(messages.rename)}
            </ActionButton>
          )}
          {owned && !meta && (
            <label>
              {$tr(messages.treeType)}
              <select
                aria-label={$tr(messages.treeType)}
                disabled={busy}
                value={tree.type}
                onChange={(e) => {
                  const type = e.target.value;
                  if (type !== tree.type && types.some((t) => t.id === type)) {
                    setTree({ ...tree, type });
                    setDirty(true);
                  }
                }}
              >
                {!types.some((t) => t.id === tree.type) && (
                  <option value={tree.type} disabled>{$tr(messages.treeTypeNotFound)}</option>
                )}
                {types.map((t) => (
                  <option key={t.id} value={t.id}>{t.icon} {typeName(t)}</option>
                ))}
              </select>
              <small>{$tr(messages.theTypeIsSavedWithSaveChanges)}</small>
            </label>
          )}
          {owned && !meta && (
            <ActionButton
              onClick={() => {
                setChatPlan(null);
                openChildModal("chat");
              }}
            >
              <MessageSquare size={18} />
              {$tr(messages.dataAssistant)}
            </ActionButton>
          )}
        </div>
        <div
          className="operation-group"
          role="group"
          aria-label={$tr(messages.copyAndMove)}
        >
          {owned && clipboard && (
            <ActionButton
              onClick={() => {
                paste(scope);
                setModal(null);
              }}
            >
              <ClipboardPaste />
              {$tr(messages.pasteAtCurrentLevel)}
            </ActionButton>
          )}
          <ActionButton disabled={meta}
            onClick={() => {
              saveAs();
            }}
          >
            <Copy />
            {$tr(messages.saveAsPrivateCopy)}
          </ActionButton>
          <ActionButton disabled={meta}
            onClick={() => {
              saveAs(true);
            }}
          >
            <Save />
            {$tr(messages.saveACopyUsingCurrentFilters)}
          </ActionButton>
          <ActionButton onClick={() => openChildModal("export")}>
            <FileDown />
            {$tr(messages.export)}
          </ActionButton>
          <ActionButton disabled={!owned || meta} onClick={() => startImport(true)}>
            <Upload />
            {$tr(messages.import)}
          </ActionButton>
        </div>
        <div
          className="operation-group"
          role="group"
          aria-label={$tr(messages.displaySettings)}
        >
          <ActionButton onClick={() => openChildModal("cardFaces")}>
            <PanelsTopLeft />
            {$tr(messages.slideAndGridCardFaces)}
          </ActionButton>
          {owned && (
            <label>
              {$tr(messages.treeColor)}
              <input
                type="color"
                aria-label={$tr(messages.treeColor)}
                disabled={busy}
                value={tree.color || activeType.color}
                onChange={(e) => {
                  setTree({ ...tree, color: e.target.value });
                  setDirty(true);
                }}
              />
              <small>{$tr(messages.theColorIsSavedWithSaveChanges)}</small>
            </label>
          )}
          {owned && !meta && (
            <label>
              {$tr(messages.treeFolder)}
              <select
                value={tree.folder || ""}
                onChange={(e) => {
                  setTree({ ...tree, folder: e.target.value || null });
                  setDirty(true);
                }}
              >
                <option value="">{$tr(messages.mainLibrary)}</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    <bdi>{f.name}</bdi>
                  </option>
                ))}
              </select>
            </label>
          )}
          {!owned &&
            tree.visibility === "public" &&
            user &&
            !user.must_change && (
              <label>
                {$tr(messages.treeFolder)}
                <select
                  disabled={busy}
                  value={trees.find((t) => t.id === tree.id)?.folder || ""}
                  onChange={(e) =>
                    void moveLibraryItem(
                      { kind: "tree", id: tree.id },
                      e.target.value || null,
                    )
                  }
                >
                  <option value="">{$tr(messages.mainLibrary)}</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
        </div>
        <div
          className="operation-group"
          role="group"
          aria-label={$tr(messages.visibility)}
        >
          {owned && !meta &&
            (tree.visibility === "private" ? (
              user?.role === "admin" ? (
                <ActionButton onClick={() => visibility("approve")}>
                  <Globe />
                  {$tr(messages.publishPublicly)}
                </ActionButton>
              ) : (
                <ActionButton
                  disabled={!!tree.pending}
                  onClick={() => visibility("requestPublic")}
                >
                  <Globe />{" "}
                  {tree.pending
                    ? $tr(messages.awaitingAdministratorApproval)
                    : $tr(messages.requestPublication)}
                </ActionButton>
              )
            ) : (
              <ActionButton onClick={() => visibility("private")}>
                <Lock />
                {$tr(messages.makePrivate)}
              </ActionButton>
            ))}
        </div>
        <div
          className="operation-group"
          role="group"
          aria-label={$tr(messages.advancedActions)}
        >
          <ActionButton disabled={busy} onClick={resetTreePreferences}>
            <RotateCcw />
            {$tr(messages.restoreThisTreeSDefaultSettings)}
          </ActionButton>
          {owned && !meta && (
            <ActionButton
              className="danger"
              onClick={() => {
                if (
                  confirm(
                    $tr(messages.permanentlyDeleteThisTreeAndAllIts),
                  )
                )
                  run(async () => {
                    await api("/api/trees", { id: tree.id }, "DELETE");
                    setTree(null);
                    setDirty(false);
                    setModal(null);
                    await workspace();
                  });
              }}
            >
              <Trash2 />
              {$tr(messages.deleteTree)}
            </ActionButton>
          )}
        </div>
      </div>
    )
  );
}

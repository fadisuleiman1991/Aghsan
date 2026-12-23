"use client";
import { DialogAdvanced, DialogAdvancedToggle } from "../../../../shared/ui/Dialog";
import { useInterfaceProfile } from "../../../preferences/hooks/useInterfaceProfile";
import ColorField from "../../../../shared/ui/ColorField";
import { useAppPrompts } from "../../../../shared/ui/AppPrompts";
import FieldMenu from "../../../../shared/ui/FieldMenu";
import { selectableTreeTypes } from "../../../../domain/trees/model";
import { propertyTreeBackLabel } from "../../../../domain/properties/property-tree";
import { messages } from "../../../../shared/i18n/translations";
import { isMetaTree } from "../../../../domain/meta/meta-tree";
import ActionButton from "../../../../shared/ui/ActionButton";
import {
  ArrowLeft,
  Archive,
  ArchiveRestore,
  RotateCcw,
  ClipboardPaste,
  Copy,
  FileDown,
  Globe,
  History,
  ListTree,
  Link2,
  MessageSquare,
  Lock,
  Pencil,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { api } from "../../../../infrastructure/browser/workspace-api";
import { useWorkspace } from "../../../../workspace/context";

export default function TreeOpsDialog() {
  const { confirmAction } = useAppPrompts();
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
    canEdit,
    setTree,
    setDirty,
    folders,
    clipboard,
    paste,
    scope,
    user,
    visibility,
    folderRequest,
    run,
    workspace,
    propertySource,
    returnToPropertySource,
  } = useWorkspace();
  const { shows } = useInterfaceProfile();
  const meta = isMetaTree(tree);
  if (modal === "treeOps" && propertySource)
    return (
      <div className="operation-menu embedded tree-operations-menu">
        <ActionButton disabled={busy} onClick={returnToPropertySource}>
          <ArrowLeft size={18} className="property-tree-return-icon" />
          {$tr(propertyTreeBackLabel(propertySource))}
        </ActionButton>
        <ActionButton disabled={busy} onClick={() => openChildModal("export")}>
          <FileDown size={18} />
          {$tr(messages.export)}
        </ActionButton>
        <ActionButton disabled={!owned || busy} onClick={resetTreePreferences}>
          <RotateCcw size={18} />
          {$tr(messages.restoreThisTreeSDefaultSettings)}
        </ActionButton>
      </div>
    );
  const archived = trees?.find((item) => item.id === tree?.id)?.archived === 1;
  return (
    modal === "treeOps" &&
    tree && (
      <div className="operation-menu embedded tree-operations-menu">
        <div
          className="operation-group"
          data-focus-group="tree-data"
          role="group"
          aria-label={$tr(messages.editData)}
        >
          {owned && !meta && (
            <label>
              {$tr(messages.treeType)}
              <FieldMenu
                aria-label={$tr(messages.treeType)}
                disabled={busy}
                value={tree.type}
                onValueChange={(fieldValue) => {
                  const type = fieldValue;
                  if (type !== tree.type && selectableTreeTypes(types).some((t) => t.id === type)) {
                    setTree({ ...tree, type });
                    setDirty(true);
                  }
                }}
              >
                {!types.some((t) => t.id === tree.type) && (
                  <option value={tree.type} disabled>
                    {$tr(messages.treeTypeNotFound)}
                  </option>
                )}
                {selectableTreeTypes(types, tree.type).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.icon} {typeName(t)}
                  </option>
                ))}
              </FieldMenu>
            </label>
          )}
          {owned && (
            <label>
              {$tr(messages.treeColor)}
              <ColorField
                aria-label={$tr(messages.treeColor)}
                disabled={busy}
                value={tree.color || activeType.color}
                onValueChange={(fieldValue) => {
                  setTree({ ...tree, color: fieldValue });
                  setDirty(true);
                }}
              />
            </label>
          )}
          {owned && !meta && (
            <label>
              {$tr(messages.treeFolder)}
              <FieldMenu
                value={tree.folder || ""}
                onValueChange={(fieldValue) => {
                  setTree({ ...tree, folder: fieldValue || null });
                  setDirty(true);
                }}
              >
                <option value="">{$tr(messages.mainLibrary)}</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    <bdi>{f.name}</bdi>
                  </option>
                ))}
              </FieldMenu>
            </label>
          )}
          {!owned && tree.visibility === "public" && user && !user.must_change && (
            <label>
              {$tr(messages.treeFolder)}
              <FieldMenu
                disabled={busy}
                value={trees.find((t) => t.id === tree.id)?.folder || ""}
                onValueChange={(fieldValue) =>
                  void moveLibraryItem({ kind: "tree", id: tree.id }, fieldValue || null)
                }
              >
                <option value="">{$tr(messages.mainLibrary)}</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </FieldMenu>
            </label>
          )}
          {owned && !meta && (
            <ActionButton onClick={() => openChildModal("treeName")}>
              <Pencil />
              {$tr(messages.rename)}
            </ActionButton>
          )}
        </div>
        <div
          className="operation-group"
          data-focus-group="tree-save"
          role="group"
          aria-label={$tr(messages.copyAndMove)}
        >
          <ActionButton
            disabled={meta}
            onClick={() => {
              saveAs();
            }}
          >
            <Copy />
            {$tr(messages.saveAsPrivateCopy)}
          </ActionButton>
          <ActionButton
            disabled={meta}
            onClick={() => {
              saveAs(true);
            }}
          >
            <Save />
            {$tr(messages.saveACopyUsingCurrentFilters)}
          </ActionButton>
          {canEdit && clipboard && (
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
        </div>
        {shows("transfer") && (
          <div
            className="operation-group"
            data-focus-group="tree-transfer"
            role="group"
            aria-label={$tr(messages.importAndExport)}
          >
            <ActionButton disabled={!owned} onClick={() => startImport(!meta)}>
              <Upload />
              {$tr(messages.import)}
            </ActionButton>
            <ActionButton onClick={() => openChildModal(meta ? "exportScope" : "export")}>
              <FileDown />
              {$tr(messages.export)}
            </ActionButton>
          </div>
        )}
        <div
          className="operation-group"
          data-focus-group="tree-management"
          role="group"
          aria-label={$tr(messages.advancedActions)}
        >
          {owned && !meta && (
            <ActionButton
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await folderRequest({
                    action: "archiveLibraryItem",
                    kind: "tree",
                    id: tree.id,
                    archived: !archived,
                  });
                  setModal(null);
                })
              }
            >
              {archived ? <ArchiveRestore /> : <Archive />}
              {$tr(archived ? messages.libraryUnarchiveItem : messages.libraryArchiveItem)}
            </ActionButton>
          )}
          {owned &&
            !meta &&
            (tree.visibility === "private" ? (
              user?.role === "admin" ? (
                <ActionButton onClick={() => visibility("approve")}>
                  <Globe />
                  {$tr(messages.publishPublicly)}
                </ActionButton>
              ) : (
                <ActionButton disabled={!!tree.pending} onClick={() => visibility("requestPublic")}>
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
          {owned && !!tree.version && !meta && (
            <ActionButton aria-haspopup="dialog" onClick={() => openChildModal("treeActivity")}>
              <History size={18} />
              {$tr(messages.treeActivity)}
            </ActionButton>
          )}
          {user && !user.must_change && !meta && (
            <ActionButton aria-haspopup="dialog" onClick={() => openChildModal("treePermissions")}>
              <ShieldCheck size={18} />
              {$tr(messages.collaborationPermissions)}
            </ActionButton>
          )}
        </div>
        <DialogAdvancedToggle />
        <div className="operation-menu embedded" data-focus-group="tree-advanced">
          {shows("schema") && (
            <DialogAdvanced>
              <ActionButton onClick={() => openChildModal("properties")}>
                <ListTree size={18} />
                {$tr(messages.treeProperties)}
              </ActionButton>
              {canEdit && !meta && (
                <ActionButton onClick={() => openChildModal("nodeLevels")}>
                  <ListTree size={18} />
                  {$tr(messages.nodeLevels)}
                </ActionButton>
              )}
              {canEdit && !meta && (
                <ActionButton onClick={() => openChildModal("relationTypes")}>
                  <Link2 size={18} />
                  {$tr(messages.relationTypes)}
                </ActionButton>
              )}
            </DialogAdvanced>
          )}
          <DialogAdvanced>
            {shows("assistant") && owned && !meta && (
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
            <ActionButton disabled={busy} onClick={resetTreePreferences}>
              <RotateCcw />
              {$tr(messages.restoreThisTreeSDefaultSettings)}
            </ActionButton>
            {owned && !meta && (
              <ActionButton
                className="danger"
                onClick={async () => {
                  if (
                    await confirmAction($tr(messages.permanentlyDeleteThisTreeAndAllIts), true, {
                      submitLabel: $tr(messages.deleteTree),
                    })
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
          </DialogAdvanced>
        </div>
      </div>
    )
  );
}

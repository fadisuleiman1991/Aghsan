"use client";
import { messages } from "../../../shared/i18n/translations";
import { translatedTreeText } from "../../../domain/trees/translated-tree-text";
import { isMetaTree } from "../../../domain/meta/meta-tree";
import ActionButton from "../../../shared/ui/ActionButton";
import {
  ClipboardPaste,
  Copy,
  Folder,
  GitBranch,
  Layers,
  Pencil,
  Plus,
  Scissors,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import Dialog from "../../../shared/ui/Dialog";
import { useBranchEditingState } from "../../../workspace/context";
import { usePreferences } from "../../preferences/preferences";

export default function NodeOperations() {
  const {
    $tr,
    tree,
    setSelected,
    openTree,
    ops,
    setOps,
    clipboard,
    owned,
    addNode,
    editNode,
    deleteNode,
    copyNode,
    paste,
    detach,
    depth,
  } = useBranchEditingState();
  const { language, dataDictionary } = usePreferences();
  return (
    ops &&
    tree &&
    (() => {
      const n = tree.nodes.find((x) => x.id === ops);
      return (
        n && (
          <Dialog
            open
            title={<bdi>{translatedTreeText(n, n.name, language, dataDictionary)}</bdi>}
            className="node-operations-dialog"
            dismissOnBackdrop
            onCloseRequest={() => setOps(null)}
          >
            <div className="operation-menu embedded">
              <div
                className="operation-group"
                role="group"
                aria-label={$tr(messages.viewAndNavigate)}
              >
                {isMetaTree(tree) && n.id.startsWith("tree:") && (
                  <ActionButton onClick={() => { setOps(null); void openTree(n.id.slice(5)); }}>
                    <GitBranch />
                    {$tr(messages.openTree)}
                  </ActionButton>
                )}
                <ActionButton
                  onClick={() => {
                    depth(n);
                    setOps(null);
                  }}
                >
                  <Layers />
                  {$tr(messages.openDescendants)}
                </ActionButton>
                <ActionButton
                  onClick={() => {
                    setSelected(n.id);
                    setOps(null);
                  }}
                >
                  <SlidersHorizontal />
                  {$tr(messages.showProperties)}
                </ActionButton>
              </div>
              <div
                className="operation-group"
                role="group"
                aria-label={$tr(messages.editData)}
              >
                {owned && (
                  <ActionButton onClick={() => editNode(n)}>
                    <Pencil />
                    {$tr(messages.editData)}
                  </ActionButton>
                )}
                {owned && (!isMetaTree(tree) || n.kind === "category") && (
                  <ActionButton onClick={() => addNode(n.id)}>
                    <Plus />
                    {$tr(messages.addBranch)}
                  </ActionButton>
                )}
                {owned && n.kind === "category" && (
                  <ActionButton onClick={() => addNode(n.id, "category")}>
                    <Folder />
                    {$tr(messages.addSubcategory)}
                  </ActionButton>
                )}
              </div>
              <div
                className="operation-group"
                role="group"
                aria-label={$tr(messages.copyAndMove)}
              >
                <ActionButton onClick={() => copyNode(n)}>
                  <Copy />
                  {$tr(messages.copyBranch)}
                </ActionButton>
                {owned && (
                  <ActionButton onClick={() => copyNode(n, true)}>
                    <Scissors />
                    {$tr(messages.cutBranch)}
                  </ActionButton>
                )}
                {owned && clipboard && (!isMetaTree(tree) || n.kind === "category") && (
                  <ActionButton
                    onClick={() => {
                      paste(n.id);
                      setOps(null);
                    }}
                  >
                    <ClipboardPaste />
                    {$tr(messages.pasteAsAChild)}
                  </ActionButton>
                )}
              </div>
              <div
                className="operation-group"
                role="group"
                aria-label={$tr(messages.advancedActions)}
              >
                {owned && !isMetaTree(tree) && (
                  <ActionButton onClick={() => detach(n)}>
                    <GitBranch />
                    {$tr(messages.detachAsASeparateTree)}
                  </ActionButton>
                )}
                {owned && (
                  <ActionButton
                    className="danger"
                    onClick={() => deleteNode(n)}
                  >
                    <Trash2 />
                    {$tr(messages.deleteWithAllDescendants)}
                  </ActionButton>
                )}
              </div>
            </div>
          </Dialog>
        )
      );
    })()
  );
}

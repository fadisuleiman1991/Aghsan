"use client";
import { ClipboardCopy, GitBranch, Layers, SlidersHorizontal } from "lucide-react";
import { messages } from "../../../../shared/i18n/translations";
import { translatedTreeText } from "../../../../domain/trees/translated-tree-text";
import { isMetaTree } from "../../../../domain/meta/meta-tree";
import ActionButton from "../../../../shared/ui/ActionButton";
import Dialog from "../../../../shared/ui/Dialog";
import { useWorkspace } from "../../../../workspace/context";
import { usePreferences } from "../../../preferences/preferences";
import BulkActions from "./BulkActions";
import { CardBranchCount, CardOverflowEntries, useCardOperationSize } from "../cards/CardOperationExtras";

export default function NodeOperations() {
  const {
    $tr,
    tree,
    setSelected,
    openTree,
    ops,
    operationEntry,
    setOps,
    canEdit,
    copyNode,
    depth,
  } = useWorkspace();
  const size = useCardOperationSize();
  const { activeLanguage, dataDictionary } = usePreferences();
  const node = ops ? tree?.nodes.find((entry) => entry.id === ops) : undefined;
  if (!tree || !node) return null;
  if (canEdit && !(isMetaTree(tree) && node.id.startsWith("shared:")))
    return (
      <BulkActions
        key={tree.id + ":" + node.id}
        anchorId={node.id}
        initialAction={operationEntry}
      />
    );

  const close = () => setOps(null);
  return (
    <Dialog
      open
      title={
        <>
          <bdi>{translatedTreeText(node, node.name, activeLanguage, dataDictionary)}</bdi>
          <CardBranchCount />
        </>
      }
      className={"node-operations-dialog" + size.className}
      style={size.style}
      onCloseRequest={close}
    >
      <CardOverflowEntries node={node} />
      <div className="operation-menu embedded">
        {isMetaTree(tree) && /^(?:tree|shared):/.test(node.id) && (
          <ActionButton
            onClick={() => {
              close();
              void openTree(node.id.slice(node.id.indexOf(":") + 1));
            }}
          >
            <GitBranch size={16} />
            {$tr(messages.openTree)}
          </ActionButton>
        )}
        <ActionButton
          onClick={() => {
            depth(node);
            close();
          }}
        >
          <Layers size={16} />
          {$tr(messages.openDescendants)}
        </ActionButton>
        <ActionButton
          onClick={() => {
            setSelected(node.id);
            close();
          }}
        >
          <SlidersHorizontal size={16} />
          {$tr(messages.showProperties)}
        </ActionButton>
        {!node.id.startsWith("shared:") && (
          <ActionButton onClick={() => copyNode(node)}>
            <ClipboardCopy size={16} />
            {$tr(messages.copyBranch)}
          </ActionButton>
        )}
      </div>
    </Dialog>
  );
}

"use client";
import { treeExampleCopy } from "../../../../domain/trees/tree-example";
import { messages } from "../../../../shared/i18n/translations";
import { useWorkspace } from "../../../../workspace/context";
import { ContextHelpButton } from "../../../../workspace/components/DialogHelp";

export default function TreeCreationInfo() {
  const { $tr, newTree, types, busy } = useWorkspace();
  const example = treeExampleCopy(newTree.type, types);
  return <ContextHelpButton topic="newTree" label={$tr(messages.treeCreationInfo)} disabled={busy}>
    <p>{$tr(messages.newTreesArePrivatePublicAccessRequires)}</p>
    {example && <>
      <p>{$tr(messages.treeCreationExampleInfo)}</p>
      <p>{$tr(example.hint)}</p>
    </>}
  </ContextHelpButton>;
}

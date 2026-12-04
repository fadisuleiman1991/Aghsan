"use client";
import ActionButton from "./ui/ActionButton";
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
import Dialog from "./ui/Dialog";
import { useWorkspace } from "../context";

export default function NodeOperations() {
  const {
    $tr,
    tree,
    setSelected,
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
  } = useWorkspace();
  return (
    ops &&
    tree &&
    (() => {
      const n = tree.nodes.find((x) => x.id === ops);
      return (
        n && (
          <Dialog
            open
            title={<bdi>{n.name}</bdi>}
            className="node-operations-dialog"
            dismissOnBackdrop
            onCloseRequest={() => setOps(null)}
          >
            <div className="operation-menu embedded">
              <div
                className="operation-group"
                role="group"
                aria-label={$tr("عرض وتنقل")}
              >
                <ActionButton
                  onClick={() => {
                    depth(n);
                    setOps(null);
                  }}
                >
                  <Layers />
                  {$tr("دخول إلى الفروع")}
                </ActionButton>
                <ActionButton
                  onClick={() => {
                    setSelected(n.id);
                    setOps(null);
                  }}
                >
                  <SlidersHorizontal />
                  {$tr("عرض الخصائص")}
                </ActionButton>
              </div>
              <div
                className="operation-group"
                role="group"
                aria-label={$tr("تعديل البيانات")}
              >
                {owned && (
                  <ActionButton onClick={() => editNode(n)}>
                    <Pencil />
                    {$tr("تعديل البيانات")}
                  </ActionButton>
                )}
                {owned && (
                  <ActionButton onClick={() => addNode(n.id)}>
                    <Plus />
                    {$tr("إضافة فرع")}
                  </ActionButton>
                )}
                {owned && n.kind === "category" && (
                  <ActionButton onClick={() => addNode(n.id, "category")}>
                    <Folder />
                    {$tr("إضافة صنف فرعي")}
                  </ActionButton>
                )}
              </div>
              <div
                className="operation-group"
                role="group"
                aria-label={$tr("نسخ ونقل")}
              >
                <ActionButton onClick={() => copyNode(n)}>
                  <Copy />
                  {$tr("نسخ الفرع")}
                </ActionButton>
                {owned && (
                  <ActionButton onClick={() => copyNode(n, true)}>
                    <Scissors />
                    {$tr("قص الفرع")}
                  </ActionButton>
                )}
                {owned && clipboard && (
                  <ActionButton
                    onClick={() => {
                      paste(n.id);
                      setOps(null);
                    }}
                  >
                    <ClipboardPaste />
                    {$tr("لصق كفرع")}
                  </ActionButton>
                )}
              </div>
              <div
                className="operation-group"
                role="group"
                aria-label={$tr("إجراءات متقدمة")}
              >
                {owned && (
                  <ActionButton onClick={() => detach(n)}>
                    <GitBranch />
                    {$tr("تحويل إلى شجرة مستقلة")}
                  </ActionButton>
                )}
                {owned && (
                  <ActionButton
                    className="danger"
                    onClick={() => deleteNode(n)}
                  >
                    <Trash2 />
                    {$tr("حذف مع كل الفروع")}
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

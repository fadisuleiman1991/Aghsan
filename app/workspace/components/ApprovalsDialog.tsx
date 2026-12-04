"use client";
import { Check, X } from "lucide-react";
import { useWorkspace } from "../context";

export default function ApprovalsDialog() {
  const { modal, trees, $tr, typeName, setModal, openTree, visibility } =
    useWorkspace();
  return (
    modal === "approvals" && (
      <div>
        {trees.filter((t) => t.pending).length === 0 ? (
          <p className="muted">{$tr("لا توجد طلبات معلقة.")}</p>
        ) : (
          trees
            .filter((t) => t.pending)
            .map((t) => (
              <div className="approval" key={t.id}>
                <strong>{typeName(t)}</strong>
                <button
                  className="text-button"
                  onClick={() => {
                    setModal(null);
                    openTree(t.id);
                  }}
                >
                  {$tr("مراجعة")}
                </button>
                <button
                  className="icon-button"
                  title={$tr("قبول النشر")}
                  onClick={() => visibility("approve", t.id)}
                >
                  <Check />
                </button>
                <button
                  className="icon-button danger"
                  title={$tr("رفض النشر")}
                  onClick={() => visibility("reject", t.id)}
                >
                  <X />
                </button>
              </div>
            ))
        )}
        <h3>{$tr("الأشجار العامة")}</h3>
        {trees
          .filter((t) => t.visibility === "public")
          .map((t) => (
            <div className="approval" key={t.id}>
              <span>
                <bdi>{t.name}</bdi>
              </span>
              <button
                className="text-button"
                onClick={() => visibility("unpublish", t.id)}
              >
                {$tr("إلغاء النشر")}
              </button>
            </div>
          ))}
      </div>
    )
  );
}

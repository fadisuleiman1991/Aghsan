"use client";
import { messages } from "../../../shared/i18n/translations";
import { Check, X } from "lucide-react";
import { useAdministrationState } from "../../../workspace/context";

export default function ApprovalsDialog() {
  const { modal, trees, $tr, typeName, setModal, openTree, visibility } =
    useAdministrationState();
  return (
    modal === "approvals" && (
      <div>
        {trees.filter((t) => t.pending).length === 0 ? (
          <p className="muted">{$tr(messages.noPendingRequests)}</p>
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
                  {$tr(messages.review)}
                </button>
                <button
                  className="icon-button"
                  title={$tr(messages.approvePublication)}
                  onClick={() => visibility("approve", t.id)}
                >
                  <Check />
                </button>
                <button
                  className="icon-button danger"
                  title={$tr(messages.rejectPublication)}
                  onClick={() => visibility("reject", t.id)}
                >
                  <X />
                </button>
              </div>
            ))
        )}
        <h3>{$tr(messages.publicTrees)}</h3>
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
                {$tr(messages.unpublish)}
              </button>
            </div>
          ))}
      </div>
    )
  );
}

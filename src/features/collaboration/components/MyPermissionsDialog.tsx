"use client";
import { ArrowDownToLine, ArrowUpFromLine, GitBranch } from "lucide-react";
import { useEffect, useState } from "react";
import { useWorkspace } from "../../../workspace/context";
import { messages as m } from "../../../shared/i18n/translations";
import ActionButton from "../../../shared/ui/ActionButton";
import { readMyPermissions } from "../collaboration-api";
import { treeAccessMessage, type MyAccessDetails } from "../collaboration-ui-model";

export default function MyPermissionsDialog() {
  const { $tr: t, requestLeave, openTree, setModal, busy, user, language } = useWorkspace();
  const [detail, setDetail] = useState<MyAccessDetails | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void readMyPermissions(language)
      .then((data) => {
        if (active) setDetail(data);
      })
      .catch((reason) => {
        if (active)
          setError(reason instanceof Error ? reason.message : m.couldNotCompleteTheOperation);
      });
    return () => {
      active = false;
    };
  }, [user?.id, language]);

  function open(id: string) {
    requestLeave(async () => {
      await openTree(id, true);
      setModal(null);
    });
  }

  return (
    <div className="operation-menu embedded collab-dialog">
      {error && (
        <p className="error" role="alert">
          {t(error)}
        </p>
      )}
      {!detail && !error && <p role="status">{t(m.communityLoading)}</p>}
      {detail && (
        <>
          <section className="operation-group collab-section" data-focus-group="collab-incoming">
            <h3>
              <ArrowDownToLine size={17} />
              {t(m.collaborationIncoming)}
            </h3>
            {!detail.incoming.length && <p>{t(m.collaborationNoIncoming)}</p>}
            {detail.incoming.map((value) => (
              <div className="collab-row" key={value.treeId}>
                <div className="collab-person">
                  <bdi>{value.treeName}</bdi>
                  <small>
                    <bdi>{value.ownerName || t(m.collaborationUnnamed)}</bdi> ·{" "}
                    {t(treeAccessMessage[value.role])}
                  </small>
                </div>
                <ActionButton disabled={busy} onClick={() => open(value.treeId)}>
                  <GitBranch size={16} />
                  {t(m.desktopOpen)}
                </ActionButton>
              </div>
            ))}
          </section>
          <section className="operation-group collab-section" data-focus-group="collab-outgoing">
            <h3>
              <ArrowUpFromLine size={17} />
              {t(m.collaborationOutgoing)}
            </h3>
            {!detail.outgoing.length && <p>{t(m.collaborationNoGrants)}</p>}
            {detail.outgoing.map((value) => (
              <div className="collab-row" key={value.treeId + ":" + value.userId}>
                <div className="collab-person">
                  <bdi>{value.treeName}</bdi>
                  <small>
                    <bdi>{value.name || t(m.collaborationUnnamed)}</bdi> ·{" "}
                    {t(treeAccessMessage[value.role])}
                  </small>
                </div>
                <ActionButton disabled={busy} onClick={() => open(value.treeId)}>
                  <GitBranch size={16} />
                  {t(m.desktopOpen)}
                </ActionButton>
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}

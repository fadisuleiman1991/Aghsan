"use client";
import { Check, ChevronLeft, GitBranch, UserMinus, UserPlus, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useWorkspace } from "../../../workspace/context";
import { messages as m } from "../../../shared/i18n/translations";
import ActionButton from "../../../shared/ui/ActionButton";
import FieldMenu from "../../../shared/ui/FieldMenu";
import LibrarySearch from "../../library/components/LibrarySearch";
import { useAppPrompts } from "../../../shared/ui/AppPrompts";
import {
  communityApi,
  communityName,
  type CommunityPerson,
} from "../../accounts/community-browser";
import {
  readEditProposal,
  readTreePermissions,
  resolveEditProposal,
  updateTreePermission,
} from "../collaboration-api";
import {
  proposalDifference,
  treeAccessMessage,
  treeRoles,
  type ProposalContent,
  type ProposalSummary,
  type TreeAccessDetails,
  type TreeRole,
} from "../collaboration-ui-model";

export default function TreePermissionsDialog() {
  const { tree, dirty, user, language, $tr: t, openTree, workspace } = useWorkspace();
  const { confirmAction } = useAppPrompts();
  const [detail, setDetail] = useState<TreeAccessDetails | null>(null);
  const [query, setQuery] = useState("");
  const [people, setPeople] = useState<CommunityPerson[] | null>(null);
  const [roles, setRoles] = useState<Record<string, TreeRole>>({});
  const [review, setReview] = useState<{
    summary: ProposalSummary;
    content: ProposalContent;
  } | null>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const id = tree?.id;
  useEffect(() => {
    if (!id) return;
    let active = true;
    void readTreePermissions(id, language)
      .then((result) => {
        if (active) setDetail(result);
      })
      .catch((reason) => {
        if (active)
          setError(reason instanceof Error ? reason.message : m.couldNotCompleteTheOperation);
      });
    return () => {
      active = false;
    };
  }, [id, language]);
  const changes = useMemo(
    () => (tree && review ? proposalDifference(tree, review.content) : null),
    [tree, review],
  );
  const [limit, setLimit] = useState(50);

  async function act(work: () => Promise<void>) {
    if (working) return;
    setWorking(true);
    setError("");
    try {
      await work();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : m.couldNotCompleteTheOperation);
    } finally {
      setWorking(false);
    }
  }
  async function changeAccess(userId: string, role: TreeRole | null) {
    if (!id) return;
    if (
      role === null &&
      !(await confirmAction(t(m.collaborationConfirmRevoke), false, {
        submitLabel: t(m.collaborationRevoke),
        tone: "warning",
      }))
    )
      return;
    await act(async () => {
      await updateTreePermission(id, userId, role, language);
      setDetail(await readTreePermissions(id, language));
      await workspace();
    });
  }
  async function reviewDecision(decision: "approve" | "reject") {
    if (
      !review ||
      !id ||
      (decision === "approve" && (dirty || review.summary.baseVersion !== tree?.version))
    )
      return;
    if (
      !(await confirmAction(
        t(decision === "approve" ? m.collaborationConfirmApprove : m.collaborationConfirmReject),
        false,
        {
          submitLabel: t(
            decision === "approve" ? m.collaborationReviewApprove : m.collaborationReviewReject,
          ),
          tone: decision === "reject" ? "warning" : undefined,
        },
      ))
    )
      return;
    await act(async () => {
      await resolveEditProposal(id, review.summary.id, decision, language);
      setReview(null);
      setDetail(await readTreePermissions(id, language));
      if (decision === "approve") await openTree(id, true);
      await workspace();
    });
  }

  if (!tree) return null;
  const mine = detail?.access;
  const granted = new Set(detail?.grants.map((grant) => grant.userId));
  const options =
    people?.filter((person) => person.id !== user?.id && !granted.has(person.id)) ?? [];
  const dated = (time: number) => new Date(time).toLocaleString(language);
  const roleOptions = treeRoles.map((role) => (
    <option key={role} value={role}>
      {t(treeAccessMessage[role])}
    </option>
  ));
  const compare = (before: unknown, after: unknown) => (
    <div className="collab-compare">
      {(
        [
          ["before", before],
          ["after", after],
        ] as const
      ).map(([key, object]) => (
        <section key={key}>
          <strong>{t(key === "before" ? m.collaborationBefore : m.collaborationAfter)}</strong>
          <pre dir="ltr">{object == null ? "—" : JSON.stringify(object, null, 2)}</pre>
        </section>
      ))}
    </div>
  );

  return (
    <div className="operation-menu embedded collab-dialog">
      {error && (
        <p className="error" role="alert">
          {t(error)}
        </p>
      )}
      {!detail && !error && <p role="status">{t(m.communityLoading)}</p>}
      {mine && mine !== "owner" && (
        <div className="operation-group" data-focus-group="collab-role">
          <p>
            {t(m.collaborationRole)}: <strong>{t(treeAccessMessage[mine])}</strong>
          </p>
        </div>
      )}
      {detail && !mine && <p className="action-hint">{t(m.collaborationPublic)}</p>}
      {detail && mine === "owner" && !review && (
        <>
          {tree.visibility === "public" && (
            <p className="action-hint">{t(m.collaborationPublic)}</p>
          )}
          <section className="operation-group collab-section" data-focus-group="collab-grants">
            <h3>{t(m.collaborationOutgoing)}</h3>
            {!detail.grants.length && <p>{t(m.collaborationNoGrants)}</p>}
            {detail.grants.map((grant) => (
              <div className="collab-row" key={grant.userId}>
                <bdi>{grant.name || t(m.collaborationUnnamed)}</bdi>
                <FieldMenu
                  aria-label={
                    t(m.collaborationRole) + ": " + (grant.name || t(m.collaborationUnnamed))
                  }
                  value={grant.role}
                  disabled={working}
                  onValueChange={(value) => void changeAccess(grant.userId, value as TreeRole)}
                >
                  {roleOptions}
                </FieldMenu>
                <ActionButton
                  disabled={working}
                  title={t(m.collaborationRevoke)}
                  aria-label={
                    t(m.collaborationRevoke) + ": " + (grant.name || t(m.collaborationUnnamed))
                  }
                  onClick={() => void changeAccess(grant.userId, null)}
                >
                  <UserMinus size={17} />
                </ActionButton>
              </div>
            ))}
          </section>
          <section className="operation-group collab-section" data-focus-group="collab-search">
            <h3>{t(m.collaborationGrant)}</h3>
            <form
              className="collab-search"
              role="search"
              onSubmit={(event) => {
                event.preventDefault();
                if ([...query.trim()].length < 2) return;
                void act(async () => {
                  setPeople((await communityApi(language, { q: query.trim() })).people);
                });
              }}
            >
              <LibrarySearch
                t={t}
                label={t(m.communitySearch)}
                clearLabel={t(m.collaborationClearPeopleSearch)}
                value={query}
                onValueChange={(value) => {
                  setQuery(value);
                  setPeople(null);
                }}
              />
              <ActionButton type="submit" disabled={working || [...query.trim()].length < 2}>
                {t(m.search)}
              </ActionButton>
            </form>
            {people && !options.length && <p role="status">{t(m.collaborationNoPeople)}</p>}
            {options.map((person) => (
              <div className="collab-row" key={person.id}>
                <bdi>{communityName(person, language)}</bdi>
                <FieldMenu
                  aria-label={t(m.collaborationRole) + ": " + communityName(person, language)}
                  value={roles[person.id] ?? "read"}
                  disabled={working}
                  onValueChange={(value) =>
                    setRoles((previous) => ({ ...previous, [person.id]: value as TreeRole }))
                  }
                >
                  {roleOptions}
                </FieldMenu>
                <ActionButton
                  disabled={working}
                  title={t(m.collaborationGrant)}
                  aria-label={t(m.collaborationGrant) + ": " + communityName(person, language)}
                  onClick={() => void changeAccess(person.id, roles[person.id] ?? "read")}
                >
                  <UserPlus size={17} />
                </ActionButton>
              </div>
            ))}
          </section>
          <section className="operation-group collab-section" data-focus-group="collab-proposals">
            <h3>{t(m.collaborationReview)}</h3>
            {!detail.proposals.length && <p>{t(m.collaborationNoProposals)}</p>}
            {detail.proposals.map((summary) => (
              <div className="collab-row" key={summary.id}>
                <div className="collab-person">
                  <bdi>{summary.authorName || t(m.collaborationUnnamed)}</bdi>
                  <small>{dated(summary.createdAt)}</small>
                </div>
                <ActionButton
                  disabled={working}
                  onClick={() =>
                    void act(async () => {
                      const result = await readEditProposal(tree.id, summary.id, language);
                      setLimit(50);
                      setReview({ summary, content: result.proposal });
                    })
                  }
                >
                  <GitBranch size={16} />
                  {t(m.collaborationReviewOpen)}
                </ActionButton>
              </div>
            ))}
          </section>
        </>
      )}
      {review && changes && (
        <>
          <section className="operation-group collab-section" data-focus-group="collab-compare">
            <ActionButton onClick={() => setReview(null)} disabled={working}>
              <ChevronLeft size={17} />
              {t(m.collaborationReview)}
            </ActionButton>
            <p>
              <bdi>{review.summary.authorName || t(m.collaborationUnnamed)}</bdi> ·{" "}
              {dated(review.summary.createdAt)}
            </p>
            {dirty && <p role="status">{t(m.collaborationReviewDirty)}</p>}
            {!dirty && review.summary.baseVersion !== tree.version && (
              <p role="status">{t(m.collaborationReviewStale)}</p>
            )}
            {!changes.nodeChanges.length && !changes.structure && (
              <p>{t(m.collaborationReviewEmpty)}</p>
            )}
            {changes.structure && (
              <ReviewComparison
                heading={t(m.collaborationStructure)}
                values={changes.structure}
                render={compare}
              />
            )}
            {changes.nodeChanges.slice(0, limit).map(({ id, before, after }) => (
              <ReviewComparison
                key={id}
                heading={
                  <>
                    {t(
                      before && after
                        ? m.collaborationNodeChange
                        : after
                          ? m.collaborationNodeAddition
                          : m.collaborationNodeRemoval,
                    )}
                    : <bdi>{after?.name ?? before?.name}</bdi>
                  </>
                }
                values={{ before, after }}
                render={compare}
              />
            ))}
            {changes.nodeChanges.length > limit && (
              <ActionButton onClick={() => setLimit(limit + 50)}>{t(m.showMore)}</ActionButton>
            )}
          </section>
          <div className="operation-group collab-buttons" data-focus-group="collab-review">
            <ActionButton
              className="button primary"
              disabled={working || dirty || review.summary.baseVersion !== tree.version}
              onClick={() => void reviewDecision("approve")}
            >
              <Check size={17} />
              {t(m.collaborationReviewApprove)}
            </ActionButton>
            <ActionButton disabled={working} onClick={() => void reviewDecision("reject")}>
              <X size={17} />
              {t(m.collaborationReviewReject)}
            </ActionButton>
          </div>
        </>
      )}
    </div>
  );
}

function ReviewComparison({
  heading,
  values,
  render,
}: {
  heading: React.ReactNode;
  values: { before: unknown; after: unknown };
  render: (before: unknown, after: unknown) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <details className="collab-details" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>{heading}</summary>
      {open && render(values.before, values.after)}
    </details>
  );
}

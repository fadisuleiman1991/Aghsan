"use client";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { api } from "../../../infrastructure/browser/workspace-api";
import { getLocale } from "../../../shared/i18n/locales";
import { messages } from "../../../shared/i18n/translations";
import ActionButton from "../../../shared/ui/ActionButton";
import { useAppPrompts } from "../../../shared/ui/AppPrompts";
import { useWorkspace } from "../../../workspace/context";
import ManualRecoveryLinkDialog, {
  type ManualRecoveryDisclosure,
} from "./ManualRecoveryLinkDialog";

import { AdminUsersTable, AdminUserCards } from "./AdminUsersList";
import type { Account, AccountPage, Action } from "./admin-user-types";
export { AdminUsersTable, AdminUserCards } from "./AdminUsersList";

const confirmation = {
  suspend: messages.adminUserSuspendConfirm,
  reactivate: messages.adminUserReactivateConfirm,
  revoke: messages.adminUserRevokeConfirm,
  sendRecovery: messages.adminRecoverySendConfirm,
  manualRecovery: messages.adminRecoveryManualConfirm,
};

export default function AdminUsersDialog({
  desktop = false,
  onRecoveryChange,
}: {
  desktop?: boolean;
  onRecoveryChange?: () => void;
}) {
  const { $tr, language } = useWorkspace();
  const { confirmAction } = useAppPrompts();
  const [input, setInput] = useState("");
  const [search, setSearch] = useState({ query: "", page: 1 });
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<AccountPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [disclosure, setDisclosure] = useState<ManualRecoveryDisclosure | null>(null);
  const dates = useMemo(
    () => new Intl.DateTimeFormat(language, { dateStyle: "medium" }),
    [language],
  );
  const rtl = getLocale(language).direction === "rtl";
  useEffect(() => {
    let current = true;
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ q: search.query, page: String(search.page) });
    void api("/api/admin-users?" + params)
      .then(
        (accounts: AccountPage) => {
          if (current) setResult(accounts);
        },
        (failure: unknown) => {
          if (current) {
            setResult(null);
            setError(
              failure instanceof Error ? failure.message : messages.couldNotCompleteTheOperation,
            );
          }
        },
      )
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [search, revision]);

  async function manage(account: Account, action: Action) {
    if (working || loading || account.protected) return;
    const recovery = action === "manualRecovery" || action === "sendRecovery";
    const text = $tr(confirmation[action]);
    const label = $tr(
      {
        suspend: messages.adminUserSuspend,
        reactivate: messages.adminUserReactivate,
        revoke: messages.adminUserRevoke,
        manualRecovery: messages.adminRecoveryCreateLink,
        sendRecovery: messages.sendRecoveryLink,
      }[action],
    );
    const confirmed = await confirmAction(text, action === "suspend" || action === "revoke", {
      title: recovery
        ? $tr(
            action === "manualRecovery"
              ? messages.adminRecoveryManualCreate
              : messages.adminRecoverySend,
          )
        : label,
      recipient: account.email,
      submitLabel: label,
    });
    if (!confirmed) return;
    setWorking(true);
    setError("");
    setNotice("");
    try {
      if (action === "manualRecovery") {
        // Keep the child modal open while generating a link that cannot be retrieved again.
        setDisclosure({});
        const result: ManualRecoveryDisclosure = await api("/api/admin-users", {
          id: account.id,
          action,
          identityVerified: true,
        });
        if (!result.recoveryLink || !result.expires)
          throw Error(messages.couldNotCompleteTheOperation);
        setDisclosure(result);
      } else {
        await api("/api/admin-users", { id: account.id, action, language });
        setNotice(
          action === "sendRecovery" ? messages.adminRecoverySent : messages.adminUserUpdated,
        );
      }
      if (recovery) onRecoveryChange?.();
      setRevision((value) => value + 1);
    } catch (failure) {
      setDisclosure(null);
      setError(failure instanceof Error ? failure.message : messages.couldNotCompleteTheOperation);
    } finally {
      setWorking(false);
    }
  }
  function page(number: number) {
    setNotice("");
    setSearch((previous) => ({ ...previous, page: number }));
  }

  const AccountList = desktop ? AdminUsersTable : AdminUserCards;
  return (
    <section className="admin-accounts">
      <form
        className="admin-accounts-search"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          setNotice("");
          setSearch({ query: input.trim(), page: 1 });
        }}
      >
        <input
          type="search"
          aria-label={$tr(messages.adminUserSearch)}
          placeholder={$tr(messages.adminUserSearch)}
          value={input}
          maxLength={254}
          onChange={(event) => setInput(event.target.value)}
        />
        <ActionButton type="submit" className="button" disabled={working}>
          <Search size={16} aria-hidden="true" />
          {$tr(messages.search)}
        </ActionButton>
      </form>
      {error && (
        <p className="form-error" role="alert">
          {$tr(error)}
        </p>
      )}
      {notice && <p role="status">{$tr(notice)}</p>}
      {loading && <p role="status">{$tr(messages.adminUserLoading)}</p>}
      {result && !result.users.length && !loading && (
        <p role="status">{$tr(messages.adminUserNoResults)}</p>
      )}
      {result && result.users.length > 0 && (
        <AccountList
          accounts={result.users}
          emailEnabled={result.emailEnabled}
          busy={loading || working}
          language={language}
          dates={dates}
          translate={$tr}
          onManage={manage}
        />
      )}
      {result && (result.page > 1 || result.total > result.pageSize) && (
        <nav className="admin-accounts-pages" aria-label={$tr(messages.adminManageUsers)}>
          <ActionButton
            className="button"
            disabled={loading || working || result.page <= 1}
            onClick={() => page(result.page - 1)}
            aria-label={$tr(messages.dataTranslationPreviousPage)}
          >
            {rtl ? (
              <ChevronRight size={16} aria-hidden="true" />
            ) : (
              <ChevronLeft size={16} aria-hidden="true" />
            )}
          </ActionButton>
          <bdi>
            {result.page} / {Math.max(1, Math.ceil(result.total / result.pageSize))}
          </bdi>
          <ActionButton
            className="button"
            disabled={loading || working || result.page * result.pageSize >= result.total}
            onClick={() => page(result.page + 1)}
            aria-label={$tr(messages.dataTranslationNextPage)}
          >
            {rtl ? (
              <ChevronLeft size={16} aria-hidden="true" />
            ) : (
              <ChevronRight size={16} aria-hidden="true" />
            )}
          </ActionButton>
        </nav>
      )}
      {disclosure && (
        <ManualRecoveryLinkDialog
          disclosure={disclosure}
          translate={$tr}
          onClose={() => {
            setDisclosure(null);
            setRevision((value) => value + 1);
          }}
        />
      )}
    </section>
  );
}

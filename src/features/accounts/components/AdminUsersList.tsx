"use client";
import { Ban, KeyRound, LogOut, UserCheck } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { messages } from "../../../shared/i18n/translations";
import ActionButton from "../../../shared/ui/ActionButton";
import type { Account, Action } from "./admin-user-types";

type AccountListProps = {
  accounts: Account[];
  emailEnabled: boolean;
  busy: boolean;
  language: string;
  dates: Intl.DateTimeFormat;
  translate: (message: string) => string;
  onManage: (account: Account, action: Action) => void | Promise<void>;
};
type AccountPartsProps = Omit<AccountListProps, "accounts" | "language"> & { account: Account };

export function accountName(account: Account, language: string) {
  return (language.split("-")[0] === "ar" && account.arabicName) || account.displayName;
}

function AccountRole({ account, translate }: Pick<AccountPartsProps, "account" | "translate">) {
  return (
    <span className="badge">
      {translate(
        account.role === "admin" ? messages.workspaceAdministrator : messages.adminUserRole,
      )}
    </span>
  );
}

function RegistrationDate({ account, dates }: Pick<AccountPartsProps, "account" | "dates">) {
  return (
    <time dateTime={new Date(account.created).toISOString()}>{dates.format(account.created)}</time>
  );
}

function AccountInfo({
  account,
  dates,
  emailEnabled,
  translate,
}: Pick<AccountPartsProps, "account" | "dates" | "emailEnabled" | "translate">) {
  return (
    <>
      <div className="admin-account-meta">
        <span>
          {translate(
            account.emailVerified
              ? messages.adminUserEmailVerified
              : messages.adminUserEmailUnverified,
          )}
        </span>
        <span className="badge">
          {translate(account.suspended ? messages.adminUserSuspended : messages.adminUserActive)}
        </span>
      </div>
      {account.recovery && (account.recovery.needsAttention || account.recovery.linkActive) && (
        <div className="admin-account-recovery">
          <span
            className="badge"
            data-recovery-pending={account.recovery.needsAttention || undefined}
          >
            {translate(
              account.recovery.needsAttention
                ? messages.adminRecoveryPending
                : account.recovery.manual
                  ? messages.adminRecoveryManualReady
                  : messages.adminRecoveryAlreadySent,
            )}
          </span>
          <time dateTime={new Date(account.recovery.requestedAt).toISOString()}>
            {dates.format(account.recovery.requestedAt)}
          </time>
          {account.recovery.needsAttention && !emailEnabled && (
            <p className="service-note">
              {translate(messages.emailDeliveryIsNotConfiguredConnectAn)}
            </p>
          )}
        </div>
      )}
    </>
  );
}

export function AccountActions({ account, emailEnabled, busy, translate, onManage }: AccountPartsProps) {
  const row = useRef<HTMLDivElement>(null);
  const recoveryLabel = translate(
    emailEnabled ? messages.adminRecoverySend : messages.adminRecoveryManualCreate,
  );
  const reactivateLabel = account.suspended ? translate(messages.adminUserReactivate) : "";
  const revokeLabel = account.suspended ? "" : translate(messages.adminUserRevoke);
  const suspendLabel = account.suspended ? "" : translate(messages.adminUserSuspend);
  useLayoutEffect(() => {
    const element = row.current;
    if (!element) return;
    const measure = () => {
      element.removeAttribute("data-icons-only");
      const widths = [...element.children].map((button) => button.getBoundingClientRect().width);
      const gap = parseFloat(getComputedStyle(element).columnGap) || 0;
      const total =
        widths.reduce((sum, width) => sum + width, 0) + gap * Math.max(0, widths.length - 1);
      element.toggleAttribute(
        "data-icons-only",
        total > element.getBoundingClientRect().width + 0.1,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    document.fonts?.addEventListener("loadingdone", measure);
    return () => {
      observer.disconnect();
      document.fonts?.removeEventListener("loadingdone", measure);
    };
  }, [account.protected, recoveryLabel, reactivateLabel, revokeLabel, suspendLabel]);

  if (account.protected) return null;
  return (
    <div ref={row} className="admin-account-actions">
      {!account.suspended && (
        <ActionButton
          type="button"
          className="button primary"
          aria-label={recoveryLabel}
          title={recoveryLabel}
          disabled={busy}
          onClick={() => void onManage(account, emailEnabled ? "sendRecovery" : "manualRecovery")}
        >
          <KeyRound size={16} aria-hidden="true" />
          <span>{recoveryLabel}</span>
        </ActionButton>
      )}
      {account.suspended ? (
        <ActionButton
          className="button"
          disabled={busy}
          aria-label={reactivateLabel}
          title={reactivateLabel}
          onClick={() => void onManage(account, "reactivate")}
        >
          <UserCheck size={16} aria-hidden="true" />
          <span>{reactivateLabel}</span>
        </ActionButton>
      ) : (
        <>
          <ActionButton
            className="button"
            disabled={busy}
            aria-label={revokeLabel}
            title={revokeLabel}
            onClick={() => void onManage(account, "revoke")}
          >
            <LogOut size={16} aria-hidden="true" />
            <span>{revokeLabel}</span>
          </ActionButton>
          <ActionButton
            className="button danger"
            disabled={busy}
            aria-label={suspendLabel}
            title={suspendLabel}
            onClick={() => void onManage(account, "suspend")}
          >
            <Ban size={16} aria-hidden="true" />
            <span>{suspendLabel}</span>
          </ActionButton>
        </>
      )}
    </div>
  );
}

export function AdminUsersTable({ accounts, language, ...parts }: AccountListProps) {
  const { busy, translate } = parts;
  const columns = [
    messages.name,
    messages.emailAddress,
    messages.adminUserRoleColumn,
    messages.adminUserRegistered,
    messages.adminUserOtherInfo,
    messages.actions,
  ];
  return (
    <div
      className="admin-accounts-table-scroll"
      role="region"
      aria-label={translate(messages.adminManageUsers)}
      tabIndex={0}
    >
      <table className="admin-accounts-table" aria-busy={busy}>
        <thead>
          <tr>
            {columns.map((column) => (
              <th scope="col" key={column}>
                {translate(column)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {accounts.map((account) => {
            const name = accountName(account, language);
            return (
              <tr
                key={account.id}
                data-recovery-pending={account.recovery?.needsAttention || undefined}
              >
                <td className="admin-account-name">
                  {name ? (
                    <bdi>{name}</bdi>
                  ) : (
                    <span aria-label={translate(messages.noValue2)}>—</span>
                  )}
                </td>
                <td className="admin-account-email">
                  <bdi dir="ltr">{account.email}</bdi>
                </td>
                <td>
                  <AccountRole account={account} translate={translate} />
                </td>
                <td className="admin-account-date">
                  <RegistrationDate account={account} dates={parts.dates} />
                </td>
                <td>
                  <AccountInfo account={account} {...parts} />
                </td>
                <td>
                  {account.protected ? (
                    <span
                      className="admin-account-protected"
                      aria-label={translate(messages.adminUserProtected)}
                      title={translate(messages.adminUserProtected)}
                    >
                      —
                    </span>
                  ) : (
                    <AccountActions account={account} {...parts} />
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function AdminUserCards({ accounts, language, ...parts }: AccountListProps) {
  const { busy, translate, dates } = parts;
  return (
    <ul
      className="admin-account-cards"
      role="list"
      aria-label={translate(messages.adminManageUsers)}
      aria-busy={busy}
    >
      {accounts.map((account) => {
        const name = accountName(account, language);
        return (
          <li
            key={account.id}
            className="admin-account-card"
            data-recovery-pending={account.recovery?.needsAttention || undefined}
          >
            <div className="admin-account-card-identity">
              {name && (
                <strong>
                  <bdi>{name}</bdi>
                </strong>
              )}
              <span>
                <bdi dir="ltr">{account.email}</bdi>
              </span>
            </div>
            <div className="admin-account-card-details">
              <AccountRole account={account} translate={translate} />
              <span>
                {translate(messages.adminUserRegistered)}:{" "}
                <RegistrationDate account={account} dates={dates} />
              </span>
            </div>
            <AccountInfo account={account} {...parts} />
            <AccountActions account={account} {...parts} />
          </li>
        );
      })}
    </ul>
  );
}

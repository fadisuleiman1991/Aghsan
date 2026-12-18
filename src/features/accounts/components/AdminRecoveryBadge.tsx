"use client";
import { messages } from "../../../shared/i18n/translations";
import { useWorkspace } from "../../../workspace/context";

export default function AdminRecoveryBadge({ count }: { count: number }) {
  const { $tr } = useWorkspace();
  return count ? (
    <span
      className="badge admin-recovery-badge"
      role="status"
      title={$tr(messages.adminRecoveryRequests)}
      aria-label={$tr(messages.adminRecoveryRequests) + ": " + count}
    >
      {count}
    </span>
  ) : null;
}

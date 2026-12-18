import type { AuditActor } from "../../domain/trees/node-audit";
import { auditDisplayName, displayProfileKey } from "../../shared/accounts/display-profile";
import { config, db } from "./server";

/** Use the verified account name, never a full address or a client-supplied name. */
export async function readAuditActor(
  owner: string,
  email?: string,
): Promise<AuditActor | undefined> {
  const row = await db()
    .prepare("SELECT value FROM user_preferences WHERE owner=? AND key=?")
    .bind(owner, displayProfileKey)
    .first<{ value: string }>();
  const input =
    row?.value ?? (owner === "administrator" ? config().AGS_SITE_OWNER_DISPLAY_PROFILE : undefined);
  try {
    return auditDisplayName(input ? JSON.parse(input) : null, email);
  } catch {
    return auditDisplayName(null, email);
  }
}

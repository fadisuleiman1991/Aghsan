import {treeNameConflict} from "../../infrastructure/cloudflare/owner-tree-name";
import { messages } from "../../shared/i18n/translations";
import { user, canWrite, safe, reply, fail } from "../../infrastructure/cloudflare/server";
import {
  readMetaTree,
  saveMetaTree,
  metaConflictMessage,
} from "../meta-tree-service";
export async function GET(request: Request) {
  const account = await user(request);
  if (!account) return fail(messages.pleaseLogIn, 401);
  // No owner parameter: even an administrator can only read their own meta tree.
  const response = reply(await readMetaTree(account.id));
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
export async function PUT(request: Request) {
  try {
    safe(request);
    const account = await user(request);
    if (!canWrite(account)) return fail(messages.logInAndChangeAnyTemporaryPassword, 401);
    const body=await request.json();
    const result = await saveMetaTree(account!.id, body, account!.role);
    return result.conflict ? fail(metaConflictMessage, 409) : reply(result.tree);
  } catch (error) {
    if(treeNameConflict(error))return fail(messages.duplicateNamedEntry,409);
    return fail(error instanceof Error ? error.message : messages.saveFailed);
  }
}
// There is deliberately no create/delete/share operation for this virtual root.

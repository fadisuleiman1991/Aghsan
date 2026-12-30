import { termsRequired } from "../../infrastructure/cloudflare/moderation-safety";
import { user, canWrite, fail, reply, safe } from "../../infrastructure/cloudflare/server";
import {
  backupSummary,
  listBackups,
  maintenance,
  inspectTreeBackup,
  restoreTree,
} from "../backups/backups";
export async function GET(r: Request) {
  const u = await user(r);
  if (u?.role !== "admin" || !canWrite(u)) return fail("Admin access required", 403);
  try {
    return reply({ backups: (await listBackups()).map(backupSummary) });
  } catch {
    return fail("Backups could not be loaded", 500);
  }
}
export async function POST(r: Request) {
  try {
    safe(r);
    const u = await user(r);
    if (u?.role !== "admin" || !canWrite(u)) return fail("Admin access required", 403);
    const b: any = await r.json();
    if (b.action === "create") return reply(await maintenance());
    if (b.action === "preview") {
      const { tree } = await inspectTreeBackup(b.backupId, b.treeId);
      return reply({ name: tree.name, nodes: tree.nodes.length });
    }
    if (b.action === "restore" && b.confirm === "RESTORE PRIVATE COPY") {
      const terms=await termsRequired(u!.id);if(terms)return terms;
      return reply(await restoreTree(b.backupId, b.treeId, u!.id));
    }
    return fail("Choose a backup action");
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Backup operation failed");
  }
}

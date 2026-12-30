import { config, reply, db, random, digest } from "../../src/infrastructure/cloudflare/server";
import { accountAvailableSql,suspensionKey } from "../../src/infrastructure/cloudflare/account-access";
import { parseGoogleConfiguration,googleLiveIntegrationReady } from "../../src/infrastructure/external-sources/google-oauth";
import { checkDueGoogleProfiles,googleConnection } from "../../src/application/http/google-sync-profiles";
import { readConnectedPage } from "../../src/application/http/google-sources";
import type { User } from "../../src/shared/accounts/user";
import { maintenance, listBackups, backupSummary } from "../../src/application/backups/backups";
// Sites dispatch supplies verified caller headers; a public visitor is never sufficient.
export async function POST(r: Request) {
  let id: unknown = null;
  try {
    const input: any = await r.json();
    id = input.id;
    if (input.method === "server/discover")
      return reply({
        jsonrpc: "2.0",
        id,
        result: {
          supportedVersions: ["2026-07-28"],
          capabilities: { tools: {} },
        },
      });
    if (input.method === "tools/list")
      return reply({
        jsonrpc: "2.0",
        id,
        result: {
          tools: [
            {
              name: "owner_password_recovery",
              description:
                "Create a single-use 30-minute password-reset link for the verified Site owner's existing admin account only. Does not change the password until the owner uses the link. Never creates accounts or changes roles.",
              inputSchema: { type: "object", properties: {}, additionalProperties: false },
            },
            {
              name: "backup_maintenance",
              description:
                "Create and verify a private backup of the tree workspace and images, then safely remove unreferenced chunks older than 24 hours. Retains at least 14 backups and all backups younger than 14 days. Never overwrites user data.",
              inputSchema: {
                type: "object",
                properties: {},
                additionalProperties: false,
              },
            },
            {
              name: "google_sync_check_due",
              description: "Check only the verified Site owner's explicitly scheduled, due Google source profiles. Reads at most the first page of authorized metadata and prepares encrypted previews for later approval in Aghsan. Returns counts only. Never imports, deletes, archives, or transmits metadata to AI.",
              inputSchema: { type: "object", properties: {}, additionalProperties: false },
            },
            {
              name: "backup_status",
              description:
                "Read the private workspace backup recovery points. Returns counts and timestamps only.",
              inputSchema: {
                type: "object",
                properties: {},
                additionalProperties: false,
              },
            },
          ],
        },
      });
    const email = r.headers.get("oai-authenticated-user-email");
    if (
      !r.headers.get("oai-authenticated-user-id") ||
      !email ||
      email.toLowerCase() !== config().ADMIN_EMAIL?.toLowerCase()
    )
      return reply(
        {
          jsonrpc: "2.0",
          id,
          error: { code: -32001, message: "Site owner identity required" },
        },
        403,
      );
    if (input.method === "tools/call") {
      let data;
      if (input.params?.name === "owner_password_recovery") {
        const account = await db()
          .prepare("SELECT id FROM users WHERE lower(email)=? AND role='admin'")
          .bind(email.toLowerCase())
          .first<{ id: string }>();
        if (!account) throw Error("Owner account not found");
        const token = random();
        const hash = await digest(token);
        const expires = Date.now() + 30 * 60 * 1000;
        await db().batch([
          db()
            .prepare(
              "DELETE FROM account_tokens WHERE user_id=? AND purpose='reset' AND used IS NULL",
            )
            .bind(account.id),
          db()
            .prepare(
              "INSERT INTO account_tokens(token,user_id,purpose,expires,used) VALUES (?,?,'reset',?,NULL)",
            )
            .bind(hash, account.id, expires),
        ]);
        data = {
          resetUrl: new URL("/#reset=" + token, r.url).toString(),
          expiresAt: new Date(expires).toISOString(),
          singleUse: true,
        };
      } else if (input.params?.name === "google_sync_check_due") {
        const args=input.params?.arguments??{};
        if(typeof args!=="object"||Array.isArray(args)||Object.keys(args).length)throw Error("No arguments accepted");
        const settings=parseGoogleConfiguration(config());
        if(!googleLiveIntegrationReady(config())||!settings||settings.testEmail!==email.toLowerCase())data={configured:false,checked:0,partial:0,failed:0,skipped:0,pending:0,added:0,duplicates:0};
        else{
          const account=await db().prepare("SELECT u.id,u.email,u.role,u.must_change,u.email_verified FROM users u WHERE lower(u.email)=? AND u.role='admin' AND u.must_change=0 AND "+accountAvailableSql).bind(email.toLowerCase(),suspensionKey).first<User>();
          if(!account)throw Error("Active owner account required");
          data={configured:true,...await checkDueGoogleProfiles(account,settings,await googleConnection(account.id),(source,generation)=>readConnectedPage(account.id,settings,source,undefined,generation))};
        }
      } else if (input.params?.name === "backup_maintenance") data = await maintenance();
      else if (input.params?.name === "backup_status")
        data = {
          backups: (await listBackups()).map((m) => {
            const s = backupSummary(m);
            return {
              id: s.id,
              created: s.created,
              trees: s.trees.length,
              images: s.media,
            };
          }),
        };
      else throw Error("Unknown tool");
      return reply({
        jsonrpc: "2.0",
        id,
        result: { content: [{ type: "text", text: JSON.stringify(data) }] },
      });
    }
    return reply({
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: "Method not found" },
    });
  } catch {
    return reply({
      jsonrpc: "2.0",
      id,
      error: {
        code: -32000,
        message: "Operation did not complete. Check the Site owner account and try again.",
      },
    });
  }
}

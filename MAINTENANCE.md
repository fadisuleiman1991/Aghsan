# Backup operation

The production source declares a Sites MCP server. The published Site's private owner plugin exposes `backup_maintenance` and `backup_status`. Only the verified Sites owner email matching `ADMIN_EMAIL` can use them. The public website does not grant maintenance rights to anonymous visitors. The normal account API additionally requires the app administrator session and same-origin JSON requests.

The linked daily task should call `backup_maintenance` once, then `backup_status`, and confirm the new recovery-point ID appears. On failure it should report the error; never retry a restore, modify content, change visibility, or republish the website. Runtime credentials are obtained by the connected Site plugin, not stored in this file or in task prompts.

A successful maintenance run:

1. Acquires a renewable, expiring D1 lease shared with manual backup/restore operations.
2. Captures users, folders, custom types, tree metadata and image metadata in one D1 batch. Immutable active tree revisions are copied individually and checked with SHA-256 after R2 write. Legacy inline trees are supported.
3. Copies all registered image binaries and verifies their checksums.
4. Writes the manifest last. Only complete backups appear in the recovery-point list.
5. Deletes only chunk rows older than 24 hours that are no longer referenced by any current tree. A failed backup prevents this step.
6. Retains at least fourteen complete recovery points, and every recovery point younger than fourteen days. Retirement removes its manifest before its files, so an incomplete retired point is not offered for restore.

Backups live under the private R2 prefix `backups/v1/<UUID>/`. Only media IDs registered in D1 can be served through `/api/media`; backup files are never public media. The manifest contains password salts/hashes for disaster recovery, so it must remain private. Sessions, reset/verification tokens, provider keys and runtime secrets are excluded.

## Restore

The administrator opens **Backup and restore**, chooses a recovery point and a tree, and runs verification/preview before confirming **Restore as a private copy**. All files are checksum-checked. Images get fresh IDs; the new tree belongs to the restoring administrator and starts private, at version 1, outside folders. A missing custom type falls back to `content`. Existing trees, accounts, passwords, permissions and folders are untouched. Save current edits first.

This UI is deliberately an additive tree recovery workflow. Full-account/database disaster recovery is not performed through the public app; retain the production environment configuration separately. Backups share the application's R2 storage and do not provide protection against deletion of the entire hosting account/bucket. An independent off-provider copy is still needed for that scenario.

No destructive restore is run against real user data during validation. `tests/backups.test.mjs` verifies snapshots, corruption rejection, restore, ownership, retention and garbage collection in disposable SQLite and R2 substitutes.

## Application layout

- `app/page.tsx`: workspace provider entry point.
- `app/workspace/controller.tsx`: orchestration of authenticated workspace requests and user operations.
- `app/workspace/hooks/useTreeEditor.ts`: tree ownership, validated edits, undo/redo history.
- `app/workspace/hooks/useTreePresentation.ts`: view scope, selection, filtering, sorting and outline derivation.
- `app/workspace/components/`: sidebar/navigation, four view components, cards/actions, inspector canvas, account/import/export/editor dialogs, backup dashboard.
- `app/workspace/api.ts`: shared browser API client.
- `app/styles/`: component CSS, responsive rules, direction rules and themes. `globals.scss` fixes their cascade order.
- `app/lib/backups.ts`: shared snapshot, validation, restore, retention and cleanup operations.
- `app/api/backups/route.ts`: administrator dashboard API.
- `app/mcp/route.ts`: owner-only unattended maintenance tools.

Production still uses React/TypeScript with Vinext, Cloudflare Workers, D1 (SQLite), and R2. This deployment is not running Spring/PostgreSQL/Docker; that separate stack requires a host supporting those services.

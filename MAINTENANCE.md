# Backup operation

The production source declares a Sites MCP server. The published Site's private owner plugin exposes `backup_maintenance` and `backup_status`. Only the verified Sites owner email matching `ADMIN_EMAIL` can use them. The public website does not grant maintenance rights to anonymous visitors. The normal account API additionally requires the app administrator session and same-origin JSON requests.

The linked daily task should call `backup_maintenance` once, then `backup_status`, and confirm the new recovery-point ID appears. On failure it should report the error; never retry a restore, modify content, change visibility, or republish the website. Runtime credentials are obtained by the connected Site plugin, not stored in this file or in task prompts.

A successful maintenance run:

1. Acquires a renewable, expiring D1 lease shared with manual backup/restore operations.
2. Captures only the allowlisted tree metadata, revision pointers and minimal media index in one D1 batch. Immutable active tree revisions are copied individually and checked with SHA-256 after R2 write. Legacy inline trees are supported.
3. Copies only media binaries referenced by the backed-up nodes and verifies their checksums. Unused uploads are not backed up.
4. Writes the manifest last. Only complete backups appear in the recovery-point list.
5. Deletes only chunk rows older than 24 hours that are no longer referenced by any current tree. A failed backup prevents this step.
6. Retains at least fourteen complete recovery points, and every recovery point younger than fourteen days. Retirement removes its manifest before its files, so an incomplete retired point is not offered for restore.

Backups live under the private R2 prefix `backups/v1/<UUID>/`. Only media IDs registered in D1 can be served through `/api/media`; backup files are never public media. New version 2 manifests contain only tree and referenced media entries, not accounts, credential hashes/salts, reset or verification data, preferences, community profiles/messages, folders, or permissions. Tree content, including its saved audit trail, may itself contain sensitive information; the storage must remain private.

Existing version 1 manifests stay unchanged and remain restorable under the same retention rules. They may contain historical user records (including password hashes/salts) and settings; the read path ignores and does not return that metadata. This change does not purge or rewrite historical points. There is no account restore or independent account backup workflow.

## Restore

The administrator opens **Backup and restore**, chooses a recovery point and a tree, and runs verification/preview before confirming **Restore as a private copy**. All files are checksum-checked. Images get fresh IDs; the new tree belongs to the restoring administrator and starts private, at version 1, outside folders. A missing custom type falls back to `content`. Existing trees, accounts, passwords, permissions and folders are untouched. Save current edits first.

This UI is deliberately an additive tree recovery workflow. Full-account/database disaster recovery is not performed through the public app; retain the production environment configuration separately. Backups share the application's R2 storage and do not provide protection against deletion of the entire hosting account/bucket. An independent off-provider copy is still needed for that scenario.

No destructive restore is run against real user data during validation. `tests/backups.test.mjs` verifies snapshots, corruption rejection, restore, ownership, retention and garbage collection in disposable SQLite and R2 substitutes.

## Application layout

See [code structure and rollback](docs/CODE-STRUCTURE.md) for directory ownership, CSS cascade and release checkpoints.

- `src/application/backups/backups.ts`: snapshot, validation, restore, retention and cleanup operations.
- `app/api/backups/route.ts`: administrator dashboard API entry point.
- `app/mcp/route.ts`: owner-only unattended maintenance tools.

Production still uses React/TypeScript with Vinext, Cloudflare Workers, D1 (SQLite), and R2. This deployment is not running Spring/PostgreSQL/Docker; that separate stack requires a host supporting those services.

### Public application version

For a new public app release, advance the three-part version in `src/shared/app-release.ts` (following 3.5.4 is 3.5.5 for a patch). Hosting revision numbers are not app versions. Keep the machine build ID backward compatible in `/api/release` so clients already open can update without reinstalling.

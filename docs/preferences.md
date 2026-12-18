# Preferences and local drafts

- `user_preferences` stores one JSON record per account and scope key. Session identity is authoritative. Every mutation also supplies the expected owner to reject stale account-switch requests. Independent keys are updated independently.
- `account:*`: locale, library grouping and expanded folders, export defaults, import mapping and OCR defaults.
- `tree:<id>:*`: personal view/navigation/expanded branches/inspector state, table visibility and ordering, property panel state, export options/columns, and named views. These records never modify source trees or sharing permissions.
- `tree:<id>:value-sort-orders`: personal, per-column order of raw fixed values; named views include the applied ordering in their sort settings.
- Device layout uses `aghsan-device`; update snooze stays local. Legacy grouping/column/locale choices migrate into the account when absent remotely. A local per-account outbox retries interrupted preference writes on the next load.
- Named views explicitly capture filters/search/sort and table columns, including optional ordered logical expressions and their final result. Ordinary navigation never silently restores an old filter. Export defaults apply to trees without overrides.
- IndexedDB `aghsan-drafts` holds independent snapshots keyed by owner and tree ID. Dirty editor snapshots are queued in order. A successful Save deletes only that tree's draft after pending writes finish. Restoring is explicit; it checks source owner/ID/version. A conflicting or deleted source can be recovered as a new private copy.
- Reset cancels queued preference changes, clears the current account's preferences and relevant local layout/legacy keys, and restores defaults in the mounted interface. It does not write trees, folders, permissions or IndexedDB drafts.
- Preferences sync on account/workspace initialization and on edits. This is not a live multi-device collaboration protocol. Drafts remain on the device and are not included in server backups; version 2 tree-recovery snapshots do not include account preferences. Historical version 1 snapshots may still contain them until normal rotation.

Tests: `tests/preferences.test.mjs` exercises client rehydration, owner isolation, independent writes, reset cancellation and draft partition/conflict policy with isolated adapters. `tests/api.test.mjs` exercises authenticated persistence/reset against a disposable migrated SQLite database, including preservation of all tree/folder rows. Existing UI, filtering, locale and backup suites cover integration regressions.

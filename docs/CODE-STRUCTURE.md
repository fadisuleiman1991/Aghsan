# Aghsan code structure

- `app/`: Vinext pages, framework layout and HTTP/MCP entry points. HTTP API URLs stay stable; handlers live in `src/application/http/`. The owner Sites MCP route remains a small deployment-specific integration.
- `src/workspace/`: assembles the workspace, shared screen state and dialogs. Feature components consume this context today; extract narrower contracts when changing their internals rather than adding new workspace dependencies.
- `src/features/`: feature-facing UI and adapters for accounts, library, meta administration, tree editing, import, export, drafts, preferences, backups and the assistant. Import and export are separate; Excel, Word, PDF and structured exporters load on demand.
- `src/domain/`: tree, library, meta, property/expression and filtering models and rules. Domain code must not perform storage, HTTP or DOM operations. A few defaults reuse the shared translation and color tables.
- `src/application/`: server workflows for accounts, libraries, trees, preferences and administration, using the infrastructure below. Backup and restore work is in `src/application/backups/`; the dialog remains in `src/features/backups/components/`.
- `src/infrastructure/`: Cloudflare D1/R2 and identity, browser storage/download/printing, connector integration, email and AI provider calls.
- `src/shared/`: reusable app UI, i18n, theme, base styles and motion, together with the account, attachment and preference contracts shared by the client and server. The server does not import feature or workspace modules. The unused generated UI kit is kept separate in `vendor/ui-kit/` until its dependencies can be reviewed; it isn't a second source of app UI.
- `db/`, `drizzle/`, `worker/`, `public/`, `scripts/`, `tests/` and `docs/`: schema, migrations, runtime entry, static files and tooling stay at the root.
- `apps/android/`: Gradle project and native web wrapper. Moving folders did not change app identifiers, Gradle settings, wrapper source or live site URL.

## Import workflow

`features/import/useImportWorkflow.ts` owns the selected file, mapping settings, destination and preview. Its flow is `start → selectFile → refreshPreview (when needed) → confirmImport`. Preview state is grouped under `workspace.importFlow`; library and tree menus use only `startImport`.

`features/import/prepare-import.ts` validates the destination, prepares an insertion or new tree, and runs opt-in translation and image uploads. The workspace still controls authentication, dialog history, unsaved edits, editor commit/undo and opening the created tree.

## Maintenance milestones

See [release-milestone maintenance](REFACTORING.md) for whole-project review,
the next release milestone, and the reversible maintenance workflow.

## Styles and rollback

`src/shared/styles/globals.scss` preserves the stylesheet load order. Slide rules live in `src/features/tree-editor/styles/slides.scss`. Its mixins are included at the legacy cascade positions until overlapping responsive and shared card rules can be consolidated safely. Theme and spacing values remain CSS custom properties.

Deployment **103** is the fallback before extracting the import workflow. Deployment **102** introduced Sass and is the rollback point for the source layout change. Deployment **101** is the fallback before Sass. Redeploy a previously saved Sites version to restore the published build; do not restore D1/R2 data or rewrite Git history. For source changes, use a revert commit and a fresh build. This migration adds no database migration or permission change.

Keep PDF popup creation synchronous with the triggering click, before work or dynamic imports are awaited, to preserve Android and browser popup permission.

## Workspace controller

`src/workspace/controller.tsx` now wires workflows together instead of implementing them. Use this map to find the owner of a change:

| Responsibility | Folder (under `src/`) |
| --- | --- |
| Sign-in, account recovery and authentication guard | `features/accounts/` |
| Library refresh, folder forms, ordering and drag/drop | `features/library/` |
| Device drafts, write queue and restore conflicts | `features/drafts/` |
| Opening/leaving a tree, dirty-state prompt and app reload | `workspace/navigation/` |
| Saving, creating, duplicating, detaching and publishing a tree | `features/tree-editor/lifecycle/` |
| Node form, validation, translation and file attachment | `features/tree-editor/node-form/` |
| Branch selection, movement and canvas drag/drop | `features/tree-editor/movement/` |
| Copy, cut and paste, including cross-tree transfers | `features/tree-editor/clipboard/` |
| Assistant request, stale-tree guard and applying the plan | `features/assistant/` |
| Export preferences and coordinating the existing format exporters | `features/export/` |

The previous import extraction stays in `features/import/`. Presentation state and undo/redo stay in the existing editor hooks. Each workflow receives only the data and operations it needs; feature components still use the existing workspace context, so this split does not change their contract. There is no data or schema migration. Deployment **104** is the fallback before this split.

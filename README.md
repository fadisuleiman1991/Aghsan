# أغصان — Tree Data Representation

Arabic React/Vinext application hosted on Sites, using D1 for records and R2 for uploaded PNG/JPEG/WebP images. This replaces the original one-column prototype.
User guides: [Arabic](docs/user-guide/Aghsan-User-Guide-AR.md) · [English](docs/user-guide/Aghsan-User-Guide-EN.md) · [German](docs/user-guide/Aghsan-User-Guide-DE.md).

## Data and access

- See DATA_MODEL.md for the complete current schema, including tree_chunks and account_tokens.
- `users`, hashed expiring `sessions`, throttled `login_attempts`, `trees`, nested `folders`, user-defined `tree_types`, and `media`.
- The append-only migration `0001_thankful_warbound.sql` creates the new schema and drops the explicitly retired `names` table.
- A tree stores a validated adjacency list with recursive custom properties. Categories may contain categories or items; items may contain items only. Cycles, dangling parents, duplicate IDs and invalid category ancestry are rejected on the server.
- Every tree starts private. Its owner can grant individual read, edit-with-approval, or direct content-edit access. The owner manages access and can delete the tree. Users request publication; only the administrator can approve or unpublish. Public trees can be read anonymously, but anonymous visitors cannot make changes. Administrators may inspect pending trees to review publication.
- Email/password accounts use PBKDF2-SHA256 with random salts; session cookies are Secure, HttpOnly, SameSite=Lax. The first admin login must change the temporary password; changing it revokes old sessions. Verification and password-recovery workflows are implemented. Actual delivery requires MAIL_API_KEY, MAIL_FROM and an email provider; delivery is unavailable until configured.
- Bootstrap values are configured as server runtime secrets, never committed: ADMIN_EMAIL, ADMIN_PASSWORD_SALT, ADMIN_PASSWORD_HASH, AUTH_PEPPER. The administrator is inserted only once, outside schema migrations.

## Editing and views

Persistent sidebar library with nested folders; tree, grid, table, and slides views; separate current-object card; node name/color/image/description and recursive custom properties. Each node offers depth, property and operation controls. Tables support per-column sorting/filtering and sticky names/actions. Opening/closing is disabled while column sorting/filtering is active.

Node insertion, recursive deletion, drag-to-parent moves, precise move/reorder dialog, copy/cut/paste, branch-to-tree detach, atomic cross-tree transfer, 50-step in-session undo/redo, explicit save, save-as and filtered copies. Saves use optimistic versions. Unsaved changes are not persisted until Save. Detach and cross-tree cut require saved trees and commit immediately.

## Files

- DOCX: Arabic-aware headings, paragraphs, nested item lists, recursive property text, images, configurable descriptions, fonts, size, color, margins, merging and two-column short content.
- PDF: print-optimized document through the browser's Print / Save as PDF dialog.
- XLSX: selectable visible columns, numeric totals, frozen name column, autofilter, and hidden hierarchy/metadata columns for faithful structural re-import.
- Word import interprets headings as categories and paragraphs/lists as items. Complex Word layouts do not preserve all original styling or images.
- Excel import reads the first worksheet, recognizes exported internal metadata or Arabic/English name/parent/kind headers. Formula cells use their cached display text; macros are never run.
- JSON preserves the app's complete node model.

Limits: No fixed node-count or ancestry-depth cap. Resource limits remain: 12 MB UTF-8 per saved tree revision, 12 custom-property levels, 2 MiB per image and 32 MiB per imported file. Validate imported documents after conversion. Email delivery is unavailable without a configured provider. Collaboration in real time and automatic database rollback are not provided.

## Verification

```sh
node --experimental-strip-types tests/api.test.mjs
node --experimental-strip-types tests/office.test.mjs
node node_modules/typescript/bin/tsc --noEmit
```

The API suite uses a disposable in-memory SQLite/D1 adapter and synthetic credentials. It verifies account/session behavior, private-data isolation, owner-only writes, tree validation, concurrency, publication approval, atomic detach/transfer, folders and retirement of the prototype table. Office tests create real XLSX/DOCX bytes and check hierarchy/recursive-property preservation and Arabic content.

Build and publish with the Sites workflow. The managed preview relay was unavailable in the authoring environment; no alternate preview server was installed.

## Upgrade: languages, themes, import and account recovery

Arabic/English/German UI with direction-aware layouts and persistent dark/light/forest preferences. Password fields include a visibility toggle. Grid and slide cards enter the next node level when clicked, with action controls remaining independent.

Trees use UTF-8 chunked D1 revisions to avoid the per-row size limit. Existing inline JSON trees are read compatibly and move to chunks on save. No node count limit is imposed; large outlines, tables and grids progressively show more rows.

Text import supports indentation. PDF reads text layers and can OCR scanned pages (or all pages on request); JPG/PNG/WebP are OCRed in the browser. Review all imports before saving. OCR accuracy depends on scan quality and language selection. Engines and Arabic/English/German language models are self-hosted under public/ocr and public/pdf. Recreate them with `node scripts/prepare-import-assets.mjs` after installing dependencies.

The command assistant proposes add/update/move/delete plans with English, German and Arabic commands. OpenAI-backed free-form planning is optional and requires OPENAI_API_KEY **and** OPENAI_TREE_EDIT_ENABLED=1; each AI request has a 300-node context limit separate from tree capacity. Tree translation similarly requires OPENAI_TREE_TRANSLATION_ENABLED=1. Leave both flags unset during a classification-only trial. Plans are never saved automatically.

**External-link intelligent classification trial.** An administrator may opt in for each import; the existing local keyword classifier is always available. Only selected link titles and descriptions and bounded relative category labels are submitted, with common URL/credential patterns stripped. URLs, actual files/videos, authors, account data, category IDs, descriptions and property values are not submitted. Results are proposals passed through the normal import preview and explicit save. Existing canonical link identities are skipped before calling the classifier, and normal merge preserves existing category data. The provider call uses the Responses API with strict structured output, no tools, `store: false`, and the documented [GPT-6 Luna](https://developers.openai.com/api/docs/models/gpt-6-luna) standard-tier model. It does not analyze video or file content.

Store OPENAI_API_KEY as a server secret, set OPENAI_CLASSIFICATION_ENABLED=1; OPENAI_CLASSIFICATION_MODEL defaults to gpt-6-luna (other values fail closed until the budget policy is reviewed). The D1 migration 0020 creates a non-resetting server-owned trial ledger. At most 12 items per request, 12 requests per administrator per hour, 24,000 UTF-8 bytes for the complete provider JSON, 2,048 output tokens; each call reserves $0.01 against the $5 lifetime shared AI trial ceiling before any outbound request, including failed or uncertain provider outcomes. This is a conservative application-side reservation at documented rates, not a provider billing cap or guarantee against future price changes or unrelated project usage. No automatic top-up, no refund/reset; missing ledger, unsupported model, malformed responses, rate/budget limits and provider outages fail closed to the local classifier. The data-management assistant may separately be enabled with OPENAI_TREE_EDIT_ENABLED=1. It is administrator-only, requires fresh per-request consent, and shares the exact same rate key and non-resetting $5 ledger with classification; its fixed model defaults to gpt-6-luna (OPENAI_TREE_EDIT_MODEL). Only the request and up to 100 names, types, colors and scoped parent relationships are sent using temporary identifiers, with common URL/credential patterns stripped. Existing descriptions, property values, files and unrelated branches are excluded. Review and explicitly confirm a validated plan before any edit; normal save is still required. The local command assistant remains available to other users. Keep independently gated translation disabled until separately approved and budgeted. No secret values or live paid calls are used by tests.

Account settings provide email verification and reset requests; the email adapter supports Resend, SendGrid and Brevo. Set EMAIL_PROVIDER to resend (default), sendgrid or brevo, store MAIL_API_KEY as a production secret and set MAIL_FROM to a sender email verified with the selected provider (optionally with a display name, such as Aghsan <no-reply@example.com>). For Brevo, use an API key rather than SMTP credentials. Successful provider acceptance is not proof of inbox delivery; test verification and recovery with a controlled mailbox after configuration. No provider credentials are committed. Account links use single-use hashed tokens, expiry checks, request throttling, and session revocation after password reset.

Additional tests: `node --experimental-strip-types tests/imports.test.mjs` and `node --experimental-strip-types tests/translations.test.mjs`. API tests cover a 12000-node chunk round trip and mocked delivery/recovery without sending real email. Import tests run actual PDF extraction and actual OCR on synthetic fixtures. Browser-specific PDF rendering and OCR Worker asset delivery still need browser verification after publication.

## Maintainability and backups

Start with the [Arabic code map](docs/code-map-ar.md) to find which module to change.

The workspace now separates presentation components, editor history and view derivation. CSS is split into ordered component/theme/responsive files. See [MAINTENANCE.md](./MAINTENANCE.md) for private verified backups, additive restore, retention, scheduled maintenance and operational limits.

Additional regression checks:

```sh
node tests/workspace.test.mjs
node --experimental-strip-types tests/backups.test.mjs
```


## Shared property schemas and advanced matching

Define custom properties once in **Tree operations → Tree properties**. Node dialogs edit typed values only. Types are text, number, fixed choices, and nested properties. Definitions and node values participate in one undo/redo history and optimistic save. Existing schemas are inferred lazily without modifying stored data until saving. JSON/XLSX exports preserve definitions and allowed choices.

Each table column has a type-aware value control and expandable comparison/include/exclude settings. Text supports contains, equals, starts/ends with, whole words, case sensitivity and safe regular expressions; numbers support equality and ordered comparisons. Empty/nonempty checks are available. Node search supports the same controls and an optional target field. Column conditions and search combine with AND.

Run `node tests/properties.test.mjs` for interactive hook regression tests in addition to the API, Office, workspace, import and backup checks.


## Library folders and interface controls

Folder menus support nested creation, name/color editing, moving to another parent, numeric position, up/down reordering and removal that preserves contents. Server-side validation prevents cycles and foreign-owner moves; a workspace revision prevents stale partial writes. Tree property settings have their own icon/button. Header controls use separate icon/text/chevron tracks, card disclosure styles are scoped to cards, and advanced filters dismiss on outside click or Escape while remaining open during editing. Form dialogs require their close button, protecting unfinished input.


## Viewport layout and central colors

The document is fixed to the dynamic viewport. Tree/grid/table/slides use `.canvas-scroll` for the available space, with the current-object inspector in a fixed lower pane. Long inspector contents, the library and dialogs scroll within their own panes. Root navigation is always shown; no tree data or root node is removed.

`src/shared/theme/colors.ts` is the single source for semantic dark/light/forest interface palettes and built-in content/export defaults. The root layout emits palette CSS variables; component CSS contains no literal colors or per-theme color overrides. User-selected colors remain stored content. `node --experimental-strip-types tests/palette.test.mjs` verifies palette completeness, alias references, absence of literal CSS colors and key text contrast.

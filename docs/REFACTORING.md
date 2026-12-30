# Release-milestone maintenance

Review the whole project at successfully published Sites versions 130, 140, 150,
and so on. The maintenance commit is based on the milestone, so its publication
may have the next version number. Android versions and unpublished saves do not
count. Review broadly, but change only code with a concrete reason to change it.

1. Record the current live release and source SHA as a rollback point.
2. Run `node scripts/refactor-inventory.mjs` to review module size and domain
   boundaries across the app, features, shared code, infrastructure, tests,
   server and Android wrapper. Inspect the highest-impact candidates.
3. Keep refactors in small reversible commits. Keep public behavior, stored data,
   account boundaries, and supported formats stable. Separate feature fixes.
4. Typecheck, run the full tests and build, then verify the affected flow before
   reporting. If rollback is needed, redeploy the previous build or revert the
   commit; don't restore databases or rewrite Git history.

## Milestone 130

- Baseline: published v130, source `1683f1f14ea9c4f54fc503a899e053ce48046699`.
- Reviewed the repository inventory and identified a storage operation in the
  domain layer. Moved shared-tree placement under application services with its
  SQL, owner checks, and concurrency guards unchanged.
- As part of the transfer update, consolidated dialog language selection and
  separated import translation staging and export text projection from the UI.
- Follow-up candidates: separate the table's interaction state from rendering
  and split transition calculation from browser effects in the motion engine.
  Do not split the translation catalog just because its data is large.
- Next milestone: **140**.

## Milestone 140

- Target: v140. Rollback checkpoint: published v139, source
  `a9a82c0cfb192d5ddf1a5849aad5c3f070878111`.
- Reviewed the repository inventory across the web, API, worker, Android and tests.
  No domain runtime imports into higher layers were detected.
- Extracted pure transition and direction calculations into
  `src/shared/motion/keyframes.ts`. The existing motion entry point re-exports
  the functions; the DOM effects, durations, preference and reduced-motion
  behavior are unchanged. The example content update is a separate commit.
- Follow-up candidate: separate table interaction state from rendering.
- Next milestone: **150**.
- If reverting only the new example UI, keep its versioned image assets and
  accepted references so examples already created in v140 remain editable.

## Milestone 150

- Target: v150. Rollback checkpoint: published v149, source
  `27563b8773e4ec9e1dd18e0256d21cd85d46c66a`.
- Reviewed the repository inventory across the website, API, worker, Android,
  and tests. No domain runtime imports into higher layers were detected.
- Extracted table column measurement, resize preview, and sticky offsets into
  `useTableColumnLayout`. Default widths, persistence, logical direction,
  drag/cancel behavior, and the table markup remain unchanged by the refactor.
  The desktop sidebar and node-count corrections are a separate commit.
- Follow-up candidates: separate reading and saving concerns in tree HTTP
  handlers, and split presentation-state concerns without changing saved keys.
  Next milestone: **160**.

## Milestone 160

- Target: published v160. Rollback checkpoint: published v166, source
  `d83bb47bd9fb175e94264b148c8d5aceca3d42f2`. Review catches up on the
  latest published source rather than replacing releases 161–166.
- Reviewed the repository inventory across the website, API, worker, Android,
  and tests. No domain runtime imports into higher layers were detected.
- Extracted persisted view navigation and selection into
  `useSavedTreeNavigation`, with explicit state types. The stored key,
  defaults, expansion, inspector and favorites behavior remain unchanged.
  Filtering, localized content, and slide selection from filtered nodes stay
  in `useTreePresentation`, where the row projection is available.
- Follow-up candidate: review the tree HTTP read/save separation with focused
  tests of existing authorization and storage behavior before changing it.
- Next milestone: **170**.

## Milestone 170

- Target: published v170, source `16dcc4c6a23d2714a317ef922e93c961863a6774`.
  Catch-up review and rollback checkpoint: live v181, source
  `71a9af830f5db0067020ae34a86870809734d9fd`. No intervening versions are replaced.
- Reviewed the repository inventory across the web, API, worker, Android and
  tests. The inventory flagged no runtime imports from domain to higher layers.
- Extracted bulk edit form-to-patch conversion into a pure function. Kept field
  gates, value conversion, change validation, saving and undo semantics in
  their existing roles. Tests cover unset fields, rename patterns, quiz choices,
  and the distinction between an unset and explicitly cleared passing score.
- Deferred the larger tree HTTP split: ownership, shared placement and write
  concurrency need focused coverage before changing those handlers.
- v180 was already reviewed; next new milestone is **190**.

## Milestone 180

- Target: v180. Rollback checkpoint: published v179, source
  `ea7a235ef87bb2c97b4b6b65205e0413bd780bcc`.
- Reviewed the repository inventory across the web, API, worker, Android and
  tests. No domain runtime imports into higher layers were detected.
- Extracted drag placement and the corresponding marker state from branch
  movement into `useBranchDropPlacement`. Kept placement rules, stored data
  and undo history unchanged. The drag image respects branch expansion.
- Next milestone: **190**.

## Milestone 190

- Rollback checkpoint: published v189, source
  `256b812b14438106d3ea45b27e6e9ac12319d2fe`.
- Reviewed the repository inventory across app routes, domain, features,
  infrastructure, data bindings, Android, and tests. The library projection
  still imports a presentation-defined type only; there is no runtime import
  from that domain module into the library feature.
- Consolidated card overflow and node operations into one dialog flow. The
  size-fit rule is pure and independently tested; the DOM measurement, footer,
  and dialog navigation have separate responsibilities. No storage, access,
  tree operation semantics, or Android packaging changes.
- Next milestone: **200**.

## Milestone 200

- Target: published v200 (`0c85391afb4a9b0a71ff061be8b4fa8406a9d4a2`).
  Catch-up rollback checkpoint for all three reviews: published v223
  (`0ffc50fbbb64f7c9a8c58a101ad5024bbd182805`), which includes library ZIP.
- Re-ran the source inventory across the app, features, domain, infrastructure,
  bindings, Android wrapper and tests; zero higher-layer runtime imports from
  domain. Separated the tree read handler from mutation handlers, keeping the
  same route, ownership checks, response and attachment hints. Mutation
  transactions and stored formats remain untouched.
- The larger write controller is still a candidate for focused extraction;
  do not restructure transactions for size alone.

## Milestone 210

- Target: published v210 (`b70abf4c724da79ef565497f30f68847f473f2b9`).
- Separated actionable focus-group discovery from event binding and tab-stop
  management. No keyboard order, native control rules, or markup changes.
  The UI primitives tests exercise focus grouping and arrow behavior.

## Milestone 220

- Target: published v220 (`7dd2018ce61c13d88b924ce05efe304fae8c6686`).
- Separated the admin account lists, responsive action layout and row types
  from search, pagination and account management. Both presentations continue
  to share the same actions; server permissions and recovery remain unchanged.
- Verify with the full suite (including tree API, ZIP, navigation and admin
  rendering), typecheck, and managed build. Next milestone: **230**.

## Milestones 230, 240 and 250

- Confirmed published checkpoints: v230 (`51af0b22f0e5e29e9e53342f81f701efe6767bcd`),
  v240 (`ec5663f3c64978d3b72ea2ad05999d68be1f0d7e`) and v250
  (`5d5c1578599cb23be92bfed366716815ee951683`). The catch-up review uses v250
  as the rollback checkpoint; no earlier publication is replaced.
- Re-ran the source inventory across app routes, features, domain, infrastructure,
  workspace, database bindings, Android wrapper, worker, scripts and tests.
  The inventory found no higher-layer domain runtime imports. Reviewed the
  large-file candidates and kept the HTTP write transactions, motion engine,
  translation catalog and saved preference schemas unchanged.
- v230 review: separated global search values and matching from the workspace
  hook, preserving raw and translated properties, quiz text, and exclusion rules.
- v240 review: isolated compatibility for formerly textual Code Tree filters,
  keeping the stable enum values and localized labels for existing saved views.
- v250 review: shared the ancestor-path calculation between the outline and
  filtered export, preserving both the current scope and its enclosing levels.
- Added focused tests for the three paths above. The next milestone is **260**.

## Milestone 290

- Published rollback checkpoint: web v290, source
  `fe8cebbdb510b223bec8b42441814a9a33ab49d0`. Keep that release intact.
- Reviewed the repository inventory across the workspace, UI, API, domain,
  infrastructure, database, Android wrapper and tests. The domain inventory
  has no runtime imports into higher layers.
- Made library search a controlled field; archive and open-tree browsing own
  their search state without changing library sorting, visibility or selection.
- Colocated workspace dialog metadata (title, size, access and keyboard groups)
  while retaining the existing native dialog, callers and rollback paths.
- Consolidated archive, relation and original-node column definitions. Existing
  IDs, ordering, translated labels, raw filter values and export scope remain
  separate and unchanged. Pending larger projection and shortcut changes are
  out of scope for this pass.
- Backup and restore changes are prepared separately; this refactor does not
  modify the backup format, retention, recovery permissions or live records.

### Workspace command bar and dialog layout

- `WorkspaceToolbar` keeps the order of its groups. Its layout rules live in
  `workspace-command-bar.scss`: the workspace provides the outer gutter, a row
  provides its own gaps, and desktop groups wrap as units when captions do not
  fit. Check the actual translated widths before showing captions. The bar is
  not a scroll or clipping container, so menus and focus rings stay visible.
- `Dialog` owns its viewport inset, padding and header/body split in the shared
  primitives. Header controls stay together on the logical trailing edge and
  do not compete with wrapped title text. The body, not the header or page,
  grows to the viewport limit and scrolls. A feature that needs its own table or
  list scroll must explicitly constrain that region.
- When adding a control, reuse the owning module's spacing and minimum sizes
  rather than adding margins in a global responsive sheet. Test at a narrow
  width in Arabic (RTL) and German (LTR) with long labels and a wrapped title.

The shared advanced disclosure is only visible when the dialog contains
advanced controls. A form with no advanced fields (for example, New tree) does
not render the disclosure at all; conditional dialogs have a shared guard
against displaying an empty switch.

### Card frame and table scroll boundaries

- Grid and slide cards share the title/action frame, caption rules, and shrinkable
  body in `card-layout.scss`. The specific view still decides the footprint,
  title position, media size, and whether a swipe chains to the grid or lane.
  When a shortcut is added or removed, re-measure the current controls even if
  the footer itself did not resize. Reserve the operations menu before hiding
  lower-priority shortcuts.
- `table-tools.css` owns the table shell, header, and sticky cells. Keep the
  wrapper non-scrolling: the shared canvas is the only scroll container on
  both axes so sticky headers and pinned columns use the same reference.
  Do not disable native pan on table cells: long-press pickup has its own
  gesture controller. Sparse tables fill the desktop width only until the
  user fixes column widths.

### Sidebar and current-item panel

- `sidebar-layout.css` owns the expanded and compact sidebar, the mobile drawer,
  and the drag-to-resize geometry. Its top and bottom controls stay stationary;
  the ordinary catalog or compact list scrolls. A compact flyout remains outside
  the list's clip. Keep movement and keyboard behavior in their existing owners.
- `inspector.scss` owns title/actions, body scroll, and preview sizing. The title
  does not scroll with the body; long attachments can still wrap. The outer
  workspace grid decides how much room the panel gets and how it collapses.

## Catch-up: milestones 260, 270, 280, 300 and 310

- Confirmed successful web checkpoints: v260 (`08155af5a25c`), v270
  (`29f2e07a82ad`), v280 (`0b71e25fb0fc`), v300 (`f81d0b7848cc`)
  and v310 (`a82b817f5804`). The latest known-good release, v311
  (`0f946068a11660e8dc40e0a5de55203db3167cb7`), is the rollback point.
- Re-ran the source inventory across the workspace, UI, application/API,
  domain, infrastructure, bindings, worker, Android wrapper and tests. The
  domain has no runtime imports into higher layers. The older 260–280
  checkpoints were reviewed together on current source: system-tree
  navigation stays in the existing workspace; tree operation menus retain
  their ordering; relation validation and transfer formats remain unchanged.
- The 300–310 review extracted pure tree row projections from
  `useTreePresentation`. Favorites retain their nearest visible ancestor,
  shortcut groups remain display-only, and a scoped outline and filtered
  export preserve their different ancestry rules. Existing sorting, selection,
  saved settings and task-column access decisions stay in their owners.
- Kept tree-write transactions, media storage and document rendering outside
  the refactor. The 84 model references already document the latest persisted
  additions; no schema, transfer format or user-facing workflow changed here.
- Regression tests cover the pure projections, including hidden parents,
  shortcuts to missing originals and export from inside a branch. Next web
  milestone: **320**.

## Milestone 320

- Confirmed web v320 (`c9280f61fddf`) and kept v321
  (`f7286c3b1e47`) as the rollback checkpoint.
- Re-ran the source inventory across app routes, workspace, features, domain,
  infrastructure, database bindings, scripts, worker, Android wrapper and tests.
  No domain modules import higher-layer runtime code.
- Moved branch disclosure scrolling, focus and motion out of the workspace
  controller and into its own tree-editor hook. Only the clicked branch still
  opens or closes; selection and explicit bulk operations keep their existing
  behavior. Existing motion timing and scroll anchoring are unchanged.
- Kept the write transactions, permission rules, and named model count unchanged.
  Synchronized the references for the optional saved column-filter join and the
  practical user guides for the AND/OR controls added in v321.
- Next web milestone: **330**.

## Milestone 330

- Confirmed successful web v330 (`b94073a502a2`). Keep v332
  (`1cdd5ebfa5dfae375a6d9ecd3bae21cc3ab63ccf`) as the rollback checkpoint.
- Reviewed the architecture inventory and the v324–332 changes across UI,
  workspace, application/API, domain, infrastructure, database migrations, the
  Android wrapper and tests. The inventory found no upward domain dependencies.
- Moved table sort controls and per-tree fixed-value preferences out of
  `TableView` into `useTableSorting`. Retained the existing preference key,
  saved-view format, precedence, keyboard and pointer behavior, comparator and
  export path.
- No database or transfer-model change. Aligned the Arabic, German and English
  references for search options and saved sorting, and updated the PDF guides
  for moving the “No value” choice. Kept all 84 models in their existing order.
- Browser fixture: moved the empty value first, pinned and unpinned a numeric
  column, then reset fixed-value order while retaining ordinary column sort.
  Next web milestone: **340**.

## Catch-up: milestones 340, 350, 360, 370, 380, 390 and 400

- Confirmed successful web checkpoints at v340, v350, v360, v370, v380,
  v390 and v400. Keep v401 (`2db7935a2592d634c29d37c13dcfdb91a3c877cc`)
  as the rollback checkpoint. No intervening deployment is replaced.
- Re-ran the source inventory across web routes, app services, domain,
  features, shared UI and styles, workspace, persisted schema, worker,
  Android wrapper and tests. The inventory found no higher-layer domain
  runtime imports. Recent changes concentrate in the edit outline, quiz
  workflow and card settings; those flows were checked without rewriting
  their interaction or persistence logic.
- Moved ordinal localization out of the editor and shared identical translated
  messages without changing their keys or copy. Replaced an undefined drag
  radius variable with its existing visual fallback. Updated the workspace
  fixture to supply the separately stored card flip setting.
- Synchronized the 84-model references in Arabic, German and English: tree
  exam plan and private attempt history, saved view snapshots, card metadata
  and sibling-order flag. No table migration or user-data change. The three
  practical user guides are unchanged.
- Centralized the existing install text and kept browser-native picker and bidirectional template content in scope of focused tests.
- Next successful web milestone: **410**.

## Catch-up: milestones 410, 420, 430, 440, 450, 460 and 470

- Confirmed successful web publications for all seven milestones. Keep v477
  (`5baf8b99a6941bb6f222fcaed2e1db18a0a40f07`, app 3.6.67) as the rollback
  checkpoint; no previous release or database is replaced.
- Reviewed the full inventory across routes, application services, domain,
  workspace, features, shared UI, infrastructure, database, worker, Android
  wrapper and tests. The inventory found zero upward domain runtime imports.
  The recent changes concentrated in property schemas and projections, activity,
  card settings, saved expressions, and shared UI/presentation controls.
- Isolated the shared card-expression ID registry from the face migration.
  Kept the deterministic collision suffixes, legacy restoration data, layout
  order, cache, link semantics and independent face settings unchanged. Each
  face usage query now resolves a view once. Consolidated the existing effective
  column-order translation without removing stable language-pack keys and moved
  the legacy expression label into the shared translation catalog.
- The full baseline suite exposed five failures: outdated toolbar/card fixtures,
  three local CSS geometry variables incorrectly classified as palette colors,
  and ambiguous duplicate translation keys. Updated the tests to exercise the
  current expression manager and face controls, assert locally defined geometry,
  and recognize the exact logical-filter grammar tokens. Added a collision,
  immutability and linked/independent face regression case. No user-data,
  schema, permissions, native wrapper or on-screen behavior change.
- Updated all three model references together, retaining the existing 1–84 order
  and adding models 85–89 for the new activity and expression/Studio structures.
  Integrated the relevant user-facing workflows into the existing sections of
  all three guides, with sequential text and PDF checks.
- Full suite: 315 passed; TypeScript check passed. The browser preview remains
  unavailable in this environment, so interaction tests are not physical-device
  or viewport measurement evidence.
- Next successful web milestone: **480**.

## Catch-up: milestones 480, 490, 500, 510 and 520

- Verified successful web deployments at v480 (`33ac0aac85fb`), v490
  (`6874533b05ce`), v500 (`a4e03c16f5d9`), v510 (`5a8458effe2b`)
  and v520 (`41099c3c52e579b44a140f89f6ec14376e2354b4`, app 3.7.10).
  The last is the rollback checkpoint. No earlier release is replaced.
- Re-ran the complete architecture inventory over the app routes, application,
  domain, features, shared UI and styles, workspace, storage, worker, Android
  wrapper, build scripts and tests. The inventory found zero higher-layer
  runtime imports from domain modules. Since v478, the changes are concentrated
  in property definitions and type templates, portable settings, path-matched
  import, multiple values, card layouts, and the workspace.
- Unify the width-only desktop viewport hook used by the workspace, card
  settings, Studio, training and system trees, keeping the 761px breakpoint
  and previous workspace exports. Independent mouse/touch gestures remain
  unaffected. Share Studio gesture dispatch between ordinary media and
  system-source previews, retaining their distinct file permissions and
  the mobile preview versus desktop entry action.
- Reuse the same scalar field inventory and labels for new and existing
  rows in matched-import preview. The exact field order, merge/replace
  semantics, path identity, and candidate validation stay unchanged.
  No schema migration, user records, security policy or Android change.
- Synchronized the 96-model references (89 retained, seven added structured
  types, not seven new tables) and practical guides in Arabic, German and
  English with web v520: type templates, multiple values, portable settings,
  matched import/ZIP, card formatting and the desktop Studio UI. The six
  PDFs were reopened, checked for extraction and visually reviewed.
- The targeted desktop/card/import/layout regression tests passed (38);
  TypeScript and the full suite passed (405).
- Next successful web milestone: **530**.

## Milestone 530 (catch-up on v532)

- Verified successful deployment v530 (`2fb1c8d4ec1a25e9a4bbed6b52583412b437d8b3`),
  then used v532 (`198489bcb7346abda87cc71c24722a0bd4ca9617`, app 3.7.22)
  as the rollback checkpoint. Earlier releases remain unchanged.
- Re-ran the complete architecture inventory over the source and build layers.
  Domain modules had zero higher-layer runtime imports. Compared the changes
  since v522 with the complete repository inventory.
- Reuse normalized rich-text sidecars and card-zone settings instead of computing
  them twice. Preserve canonical text and property values, card layouts, and
  independent face settings.
- Harden manual recovery-link preparation against delayed concurrent requests:
  a newer live link issued during a competing request is not silently invalidated.
  Retain atomic compare-and-swap and explicit sequential rotation.
- Treat blank optional link values, including an empty structured link, as absent.
  Accept a bare valid hostname with HTTPS implied, but reject malformed or unsafe
  destinations and caption-only values. Required-property validation is unchanged.
  Regression coverage exercises a fresh link definition and blank node save via
  the workspace controller as well as typed values and duplicate identity.
- Updated the 103-model references (seven additional structured models, not new
  tables) and practical guides in Arabic, German and English, covering text
  formatting, hyperlinks, presence filters, replacement preview, and card zones.
  Reopened all six PDFs and visually checked their new pages.
- Next successful web milestone: **540**.
- TypeScript and the full test suite passed (428/428); the account recovery
  regression suite also passed five consecutive runs. The workspace controller
  test is not a physical-device UI test.

## Milestones 540, 550 and 560 (combined catch-up)

- Verified successful hosted revisions 540 (`267d60d93026dcfecbc6f357aa394332a1c02ed1`),
  550 (`18187b6326b09edff44b5c7a25e873e4c42c4031`) and 560
  (`f3d97bf9c0edf6e1b7a6f7c5ab69cb2de89a5fa0`, app 3.7.50). The latter is the
  rollback checkpoint. The catch-up reviews the changes since the last
  documented cycle against the now-current source, rather than rebuilding
  individual historical releases.
- Read-only architectural inventory on v559 confirmed no higher-layer runtime
  imports from domain modules. Reviewed assistant and external-source boundaries,
  scope/permission and preview checks, bounded provider output, trial budget,
  typed multiple values, import safety and duplicate identity. The focused
  regression suite passed 77/77. Actual Google connection remains disabled;
  provider metadata retention/revocation and restricted scope requirements are
  independent from this maintenance cycle.
- v560 updated the three-language user guides and data-model references through
  109 models, including six durable records/fields for email grants, Google
  connection generation, OAuth state, trial budget, refresh profiles and
  encrypted previews. This count is not a count of database tables. All six
  PDFs were rendered and visually inspected. v560 passed 507/507 automated tests,
  and the live desktop mouse import actions and duplicate/classification
  review dialogs were checked without saving user data.
- Move the shared bounded UTF-8 JSON stream reader out of AI translation into
  the neutral HTTP infrastructure layer. Five existing callers now import that
  helper directly; the historical export is retained with identical function
  identity. Byte limits, error messages, cancellation and decoding semantics
  are unchanged. Add regression coverage for header and streamed byte limits,
  split UTF-8, malformed bodies and cancellation. The focused suite passed
  34/34. No route limit, persistence, permission, user data or Android change.
- Defer wider checksum refactoring: distinct identity and preview digest
  preimages must remain stable. A separate assistant request-size hardening
  review is appropriate only with validated limits for large local-command
  trees. Do not introduce behavior changes merely for maintenance.
- Full TypeScript and automated verification passed: 508/508 tests in 111 test files.
- Next successful web milestone: **570**.

## Milestone 570 (catch-up on v573)

- Verified successful web deployments v570 (`0d8feb8d490801c9926a171036fd47996652d810`) and v573 (`5fb472c4df5f71629b356bb0c01581c768293313`, 3.7.63). v573 is rollback baseline. Full architecture inventory includes the application, domain, features, shared UI, workspace, infrastructure, routes, worker, Android wrapper, scripts and tests; zero higher-layer runtime imports from domain. The v561–v573 delta was reviewed, including draft deletion receipts, external-source preview guards, filtered hierarchy, strict image-only import, library projections, permission groups, revision/media gates and scoped proposals. 541/541 baseline tests passed with the project's TypeScript loader, and TypeScript passed.
- Reuse the property-picker branch template for eligible tree/folder selection and import destinations. The selected ID and eligibility constraints remain unchanged; branches only organize the display. Rename the Arabic group terminology consistently. No permission/visibility policy, user records, backend schema or Android package change in this maintenance release. Wider permission policy is a separate ongoing feature and is not enabled in this release.
- Synchronized all three model references up to 122 models (110–117 durable records; 118–122 structured transfer/projection models); existing metadata and view fields documented, Code Tree catalog regenerated. All six new model PDF pages rendered and checked. Practical guides reflect the new chooser. Next successful milestone: **580**.

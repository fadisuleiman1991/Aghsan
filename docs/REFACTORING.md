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

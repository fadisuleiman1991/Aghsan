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

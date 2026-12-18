# Project maintenance conventions

- Use descriptive Conventional Commit messages, e.g. `refactor(ui): unify dialogs, actions and spacing tokens`. Do not use the generic `Update Site source` message.
- Keep interface translations in src/shared/i18n/translations.ts; locale direction/fonts in src/shared/i18n/locales.ts; theme colors in src/shared/theme/colors.ts; shared spacing and control dimensions in src/shared/styles/tokens.css.
- Use src/shared/ui/Dialog.tsx for every modal. Its header stays fixed and only its body scrolls. Preserve busy dismissal guards and server-enforced mandatory-password restrictions; all idle application dialogs allow backdrop dismissal. Prefer native modal focus management; keep accessible labels, Escape behavior and focus return.
- Use ui/ActionButton.tsx for icon-and-text operations. Preserve native button/disabled semantics and use explicit submit buttons for forms. Icon-only controls must have translated accessible labels.
- Use logical CSS start/end/inline/block alignment. User content aligns with the interface language; isolate mixed-script inline content with bdi when necessary.
- Reuse ui-fixed-region, ui-scroll-region and ui-viewport-column for layout boundaries. Keep the document fixed; let library, canvas and dialog body scroll independently. Keep minimum sizes at zero inside flexible containers.
- Add reusable tokens/components for repeated patterns; do not add another competing modal, spacing or button stylesheet. Breakpoint values stay literal because native CSS media queries do not support custom properties.
- Validate meaningful behavior, not snapshots of implementation details. For shared UI changes run tests/ui-primitives.test.mjs, tests/workspace.test.mjs, tests/locales.test.mjs, tests/translations.test.mjs, tests/palette.test.mjs and TypeScript. Build and verify the published interaction. Do not edit user records to test visual changes.
- Preserve repository identity, deployment audience, data and permissions. Do not rewrite existing commit history.

- Open child workflows with useDialogNavigation.openChildModal; cancel with closeModal and complete with setModal(null). Preserve caller context when a shared form is reused. Use CountLabel for count/noun pairs.

- For each feature, extend the shared component, action, or domain rule that owns it rather than adding a parallel implementation. Check simple/advanced interface profiles, desktop and fullscreen toolbars, system trees, keyboard shortcuts and navigation, and every supported locale where the change applies. Keep existing behavior and styling consistent; cover changed behavior with regression tests.

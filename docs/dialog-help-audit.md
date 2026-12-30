# Help and information in dialogs

General searchable help and the downloadable guide belong to the main workspace toolbar. Individual dialogs use the shared `InfoDialogButton` through `ContextHelpButton` and render only the relevant `DialogHelpContent`. The same popup contains existing information that explains that dialog; it is not a second copy of the general help center. Opening it temporarily suspends the caller's native dialog without replacing its route or discarding edits.

## Covered configuration and workflow surfaces

- Main workspace: tree creation, new/edit node, property definition/value settings, levels, relations, types, settings/interface modes/application settings, library picker/archive/export scope and backup, account/community/administration, sign-in or recovery where appropriate, tree activity/operations/permissions, folders, publication requests, drafts, import/preview/archive and export. Experimental Google-source information documents the existing read-only workflow without changing its authorization or service behavior.
- View dialogs: outline formatting; table settings menu plus field size, visibility, order and filtering; grid/slides general settings; card face style, visibility, order and expressions; expression creation/edit and rich text; task stages, saved views, quiz configuration.
- Other local forms: choice and column filtering, existing regex-specific guide, sort priority; bulk editing/addition; language packs and import language mapping; group membership, group creation/edit, permission matrix; interface positions.

The public-tree access explanation is combined with the tree-permissions help icon. Tree creation, transfer, account and community information use the same icon and retain the original contextual details. Nonessential instructions previously displayed between fields (node properties, levels, interface mode, backups, bulk edits, expression defaults, language packs, saved-view semantics, import languages, interface positions and assistant examples) now live in their matching help topic.

## Intentionally inline or excluded

Explicit validation messages, errors, required-field labels, progress, service availability, consent and confirmations remain visible. In particular import mode/preview safety, attachment/reference-only format warnings, sensitive account recovery, temporary-password restrictions, public sharing consequences, moving folders with contents, read-protected property structure and external-source privacy/consent are not hidden by default. Simple confirmations, destructive prompts, one-field rename/copy dialogs, read-only previews/details and technical inspection views need no generic help button. Already specific inline field guides (regular-expression patterns and arithmetic/logical expression syntax) are retained rather than repeated. Active quiz attempts are not interrupted by a new help affordance.

All authored text is in the centralized Arabic/English/German message catalog. The route and formatting resolver enumerates the covered contexts; extend those shared definitions and the existing shared UI components for future additions. Test actual opening/closing and draft preservation, locale/RTL accessibility and single header action, not merely the presence of a help label.

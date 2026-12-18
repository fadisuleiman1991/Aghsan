# Shared interface architecture

| Concern | Source of truth |
| --- | --- |
| Interface messages | src/shared/i18n/translations.ts |
| Locale direction, font fallback | src/shared/i18n/locales.ts |
| Theme roles and color palettes | src/shared/theme/colors.ts |
| Spacing/control/dialog dimensions | src/shared/styles/tokens.css |
| Modal lifecycle, title/close/body | src/shared/ui/Dialog.tsx |
| Icon/text operations | src/shared/ui/ActionButton.tsx |
| Shared presentation rules | src/shared/styles/primitives.css |
| Fixed/scroll boundaries | ui-fixed-region, ui-scroll-region, ui-viewport-column |

## Dialog contract

All eight modal uses render the same native dialog wrapper: workspace forms/help/management, node operations, table visibility/order, filters, transfer information, bulk edit and node details. The wrapper supplies an accessible heading, a consistent close control on the opposite side, Escape cancellation and busy/mandatory-state protection. Browser-native showModal provides focus trapping, background inertness and focus restoration. The main workspace modal is controlled with open/onCloseRequest; secondary dialogs retain ref.showModal()/close(). Backdrop dismissal is opt-in for operation menus; form clicks never dismiss the dialog.

Only dialog-body scrolls. Long labels wrap; header/control spacing uses tokens. Checkbox lists reset the global stacked form-label spacing and use compact rows. Table visibility retains per-user/tree browser preferences, including hidden pinned columns' remembered positions.

## Layout and spacing

Root scrolling remains disabled. Fixed toolbars and sidebar boundaries use ui-fixed-region; changing lists use ui-scroll-region. The shared min-width/min-height:0 contract prevents flexible children from forcing viewport overflow. Existing tree-grid-table-slides behavior and inspector sizing are preserved.

Existing spacing measurements have been moved to --ui-space-* rem tokens without changing their ratios. Named dialog/control tokens provide one place for density adjustments; themes use the existing central semantic colors. Screen-specific breakpoints remain literal CSS media/container queries. Special offsets, indentation, chart/image dimensions and safe-area calculations remain local where their meaning is specific.

## Future changes

Reuse these components before adding abstractions. Keep feature logic in its current model/hooks/controller boundaries; this refactor changes interface infrastructure and does not migrate database/runtime or alter import/export business rules. Further controller/export separation can be done in dedicated changes with matching regression coverage.

## Nested navigation and counts

useDialogNavigation records parent locations when openChildModal opens a child. closeModal restores the last parent (including a node operations menu and optional folder-form snapshot); setModal(null) completes an operation and clears the navigation history. Root navigation also clears history. Rebuilding an import preview or reopening the same child does not push duplicates. Native secondary dialogs keep their parent mounted and use the same common shell.

Use ui/CountLabel for number/noun pairs. Its explicit separator is independent of JSX indentation and translation whitespace; numeric zero is retained.

## Library grouping and property defaults

Library grouping is a local per-user preference (folders, visibility, type). Visibility separates owned private, owned public, and other users' public trees. Users icons distinguish the latter from the public Globe. This is organization of existing authorized results, not a new sharing permission. Technical email truncation is isolated LTR so its prefix remains visible in RTL interfaces.

Property definitions optionally carry defaultMode (constant/expression), defaultValue and readOnly. Missing values are initialized when applying a schema or saving a node; existing editable values, including explicit empty edits, are preserved. Read-only values are recomputed by the shared normalizer in the node preview, editor commits and server save/read paths. Schema changes retain undo/redo. Definition settings remain in the existing JSON schema, so no database migration is needed.

The expression language accepts numbers, double-quoted strings, + - * / %, parentheses, general field references such as {{name}}, and custom references such as {{السعر}} or stable {{p:ID}}. Numeric properties supply numbers; + joins text when either operand is text. It disallows JavaScript/function/object access, bounds expression length/depth/output, and rejects missing/ambiguous references, cycles, invalid numeric results and disallowed select values. Import/copy remaps stable property references and rejects conflicting configurations.

## Library moves

Folder mode exposes native desktop drag/drop plus a pointer-based touch handle that does not consume scrolling gestures on the entire row. Drop targets are folder rows and the fixed main-library root. The shared planLibraryDrop validates source ownership, destination and descendant cycles. Folder moves reuse the existing versioned folder service. Tree moves use a dedicated owner/version-guarded metadata-only API operation; local unsaved nodes and dirty state remain intact. Moves persist immediately and are independent of node-edit undo/redo. Visibility and type lists suppress empty groups and visually indent group members.

## Personal placement and multi-value filters

Shared trees now live directly in the folder hierarchy. shared_tree_placements stores only viewer/tree/folder, with a composite primary key and deletion cascades; the public tree remains unchanged. Workspace listing overlays the viewer's personal location. Writes share the library revision guard and verify public visibility and folder ownership inside the transaction. Folder deletion lifts personal placements to its parent. Backups include the new organization metadata. Owned tree moves keep the existing versioned metadata-only path. Existing folder/type icons provide the touch-drag surface; no extra dot handle is rendered.

FilterRule.values represents OR selection for categorical fields and observed node colors; an empty selection disables the filter. MultiSelectFilter supplies a compact dialog picker with checkboxes and color swatches, used by both table filters and field-specific search. Table select/color filters omit the comparison-settings button. Text/numeric filters keep their existing operators. The operation header is top-aligned independently of neighboring filter fields.

A column rule can also specify a join (AND by default, OR for a union). Apply only active rules, in the same configured order as the table headers: each rule combines with the running result, and the first active rule has no predecessor. Hiding a column does not disable its filter. Global search still narrows the combined result. Table screens, saved views and filtered exports share this logic.

## Keyboard commands and app-owned controls

- `src/features/tree-editor/editor-shortcuts.ts` defines editing shortcuts, accessible labels and key matching. `hooks/useTreeKeyboardShortcuts.ts` dispatches those commands.
- `src/shared/ui/spatial-focus.ts` coordinates Tab groups; `focus-lanes.ts` calculates directional moves. `operation-key-navigation.ts` handles ungrouped dialogs. Use `focus-field-exit.ts` to move forward from a field on Escape without dismissing its dialog.
- `FieldMenu` renders choices with the same Radix menu as the preference toolbar, including keyboard movement and selected-state indicators. `ColorField` provides presets and exact hexadecimal input. Sidebar resize is pointer-only; collapsing always has a separate accessible button.
- `AppPrompts` uses the common `Dialog` to await confirmation or text. Do not call browser alert/confirm/prompt. The file picker and printing still need browser/system UI, and the browser owns the final warning on leaving an unsaved page.

App full-screen covers the viewport rather than requesting browser fullscreen, so Escape belongs to the active editor surface. The shared five-second toast explains how to leave. Filter fields give Escape to the next control before the filter panel can close; submenu Escape returns to the preceding screen. Plain choice menus use their native-to-the-app Radix arrow navigation and Escape restores the trigger. `KeyboardPopover` provides spatial arrows and a Tab cycle to form-like panels; `operation-key-navigation.ts` covers controls, checkboxes, and links in ungrouped dialogs.

## Interface tree layout

The Interface Tree is a projection of stored layout preferences, not a mutable tree of arbitrary DOM nodes. Its layout editor can stage changes to known controls only. It must keep account/Settings navigation recoverable; compatible toolbar tool placements are allowlisted. Render the saved order in the workspace itself, not just in the editor. Restore resets layout and visibility, not shortcut bindings or tree data. Keep settings operations inside the existing dialog, field and navigation components.

The library group in the tour uses an isolated practice catalog with its own scrolling area. Opening an add/edit form in the tour changes practice state only. Task-card status is a footer action; table status remains an editable table field. Leave drag pickup on the card body and exclude interactive footer controls.

### Desktop workspace boundary

The application menu, compact library and side-by-side inspector use the desktop layout from 761 CSS pixels of viewport width. Pointer precision and hover are not
layout requirements. The sidebar drawer closes when that same breakpoint
changes to desktop.

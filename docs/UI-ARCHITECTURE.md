# Shared interface architecture

Shared-component inventory: [العربية](UI-COMPONENTS-AR.md) · [English](UI-COMPONENTS-EN.md) · [Deutsch](UI-COMPONENTS-DE.md).

| Concern                           | Source of truth                                       |
| --------------------------------- | ----------------------------------------------------- |
| Interface messages                | src/shared/i18n/translations.ts                       |
| Locale direction, font fallback   | src/shared/i18n/locales.ts                            |
| Theme roles and color palettes    | src/shared/theme/colors.ts                            |
| Spacing/control/dialog dimensions | src/shared/styles/tokens.css                          |
| Modal lifecycle, title/close/body | src/shared/ui/Dialog.tsx                              |
| Icon/text operations              | src/shared/ui/ActionButton.tsx                        |
| Shared presentation rules         | src/shared/styles/primitives.css                      |
| Fixed/scroll boundaries           | ui-fixed-region, ui-scroll-region, ui-viewport-column |

## Dialog contract

All eight modal uses render the same native dialog wrapper: workspace forms/help/management, node operations, table visibility/order, filters, transfer information, bulk edit and node details. The wrapper supplies an accessible heading, a consistent close control on the opposite side, Escape cancellation and busy/mandatory-state protection. Browser-native showModal provides focus trapping, background inertness and focus restoration. The main workspace modal is controlled with open/onCloseRequest; secondary dialogs retain ref.showModal()/close(). Backdrop dismissal is opt-in for operation menus; form clicks never dismiss the dialog.

Only dialog-body scrolls. Long labels wrap; header/control spacing uses tokens. Checkbox lists reset the global stacked form-label spacing and use compact rows. Table visibility retains per-user/tree browser preferences, including hidden pinned columns' remembered positions.

## Layout and spacing

Root scrolling remains disabled. Fixed toolbars and sidebar boundaries use ui-fixed-region; changing lists use ui-scroll-region. The shared min-width/min-height:0 contract prevents flexible children from forcing viewport overflow. Existing tree-grid-table-slides behavior and inspector sizing are preserved.

Existing spacing measurements have been moved to --ui-space-\* rem tokens without changing their ratios. Named dialog/control tokens provide one place for density adjustments; themes use the existing central semantic colors. Screen-specific breakpoints remain literal CSS media/container queries. Special offsets, indentation, chart/image dimensions and safe-area calculations remain local where their meaning is specific.

## Future changes

Reuse these components before adding abstractions. Keep feature logic in its current model/hooks/controller boundaries; this refactor changes interface infrastructure and does not migrate database/runtime or alter import/export business rules. Further controller/export separation can be done in dedicated changes with matching regression coverage.

## Nested navigation and counts

useDialogNavigation records parent locations when openChildModal opens a child. closeModal restores the last parent (including a node operations menu and optional folder-form snapshot); setModal(null) completes an operation and clears the navigation history. Root navigation also clears history. Rebuilding an import preview or reopening the same child does not push duplicates. Native secondary dialogs keep their parent mounted and use the same common shell.

Use ui/CountLabel for number/noun pairs. Its explicit separator is independent of JSX indentation and translation whitespace; numeric zero is retained.

## Library grouping and property defaults

Library grouping is a local per-user preference (folders, visibility, type). Visibility separates owned private, owned public, and other users' public trees. Users icons distinguish the latter from the public Globe. This is organization of existing authorized results, not a new sharing permission. Technical email truncation is isolated LTR so its prefix remains visible in RTL interfaces.

Property definitions optionally carry defaultMode (constant/expression), defaultValue and readOnly. Missing values are initialized when applying a schema or saving a node; existing editable values, including explicit empty edits, are preserved. Read-only values are recomputed by the shared normalizer in the node preview, editor commits and server save/read paths. Schema changes retain undo/redo. Definition settings remain in the existing JSON schema, so no database migration is needed.

The expression language accepts numbers, double-quoted strings, + - \* / %, parentheses, general field references such as {{name}}, and custom references such as {{السعر}} or stable {{p:ID}}. Numeric properties supply numbers; + joins text when either operand is text. It disallows JavaScript/function/object access, bounds expression length/depth/output, and rejects missing/ambiguous references, cycles, invalid numeric results and disallowed select values. Import/copy remaps stable property references and rejects conflicting configurations.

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

## Tree creation

The tree type still determines the default example (20 nodes). In the new-tree
dialog, select **Add sample data → Customize sample** to set total nodes, maximum
depth, properties per original node and their data type, typed parent–child
links, and shortcuts. Shortcuts count toward the total and point to originals in
the same tree. **Import** opens the existing new-tree import flow; cancelling it
returns to the creation draft.

### Direct entry and column headers

The outline and table share a toolbar toggle for direct entry. Enter adds the
first child of a row that already has children, expanding it if necessary. A row
without children (including an empty category) gets a new sibling directly below
it, at the same depth and node level.
Enter, Backspace or Delete on a blank nested draft outdents it. It keeps its
position whenever allowed by the category and level rules, and may adopt the
following siblings on commit. Space indents a blank draft. A root draft stays
editable until typed into or cancelled with Escape. Enter in a non-name column
commits the cell and moves to the next writable row in the same column. Tab and
Shift+Tab move between writable cells. Up and Down move the caret through
wrapped text before crossing to the adjacent row at the first or last line.
Opening a field places
the caret at the end without selecting its text. Inputs retain native editing
shortcuts, including clipboard operations and undo. Outside fields, standalone
Shift indents the checked or focused rows and Alt+Shift outdents.
Stored rows still pass through the normal permission, validation, undo, and save
paths. Drag a column by its title within its pinned or free region. A separate
arrow button cycles ascending, descending and off. Each active column receives
a sort priority automatically. Select its number to change precedence. The
arrow and priority sit beside the title; AND/OR stays at the end of the header.

Leaving a named inline draft commits it to the tree while allowing other cells
in its row to be filled first. Direct entry hides unrelated row controls.
Branch disclosure and inline removal still work. The pen follows
the format control. The button inside the name field discards a plain draft.
Raising a row that already picked up descendants inserts a temporary row to
preserve their depth. Restoring the indentation removes the corresponding
empty temporary row. A temporary row can also be raised with Backspace or
Delete; it leaves a replacement level for its children. Enter advances to the
next empty temporary row or starts a new row after committing the completed
branch. Closing direct entry removes genuinely empty temporary rows and moves
their descendants to the nearest surviving ancestor that accepts their level
and relationship. Named rows and any existing descendants are preserved. A
row containing notes or property values still needs a name.
For an existing node it confirms a single-node removal with its children
promoted to the former parent; it does not run the delete-branch command.

A branch cut is a reversible clipboard preview: the affected branches disappear
from the outline and table, but the model stays intact until paste. Cancel cut
restores the rows. Copy and text-field clipboard behavior are unchanged.

## General taskbar operation reachability

Every independent operation should have a general route from the desktop application menu or the phone's corresponding tree, view, library, or settings toolbar. Contextual row/card controls remain shortcuts to the same operation. Do not copy a dialog, bypass an availability check, or silently change the active view or target. A menu entry may open a shared operation menu or selector; individual dialog parameters do not need duplicate buttons in the global bar.

| Operation family | Desktop general route | Phone general route | Scope |
| --- | --- | --- | --- |
| Open/create trees and folders; library refresh and folder operations | File → Open/New tree/New folder/Refresh libraries/Folder operations; folder chooser uses full localized path and exposes indent/outdent | Library drawer → tree, folder, and refresh controls; Folder operations → Indent/outdent | Existing signed-in, archive-visibility and busy checks. Arbitrary destination drag/drop stays on its target; folder movement uses the explicitly selected folder. |
| Import, structured/document export, presentation export | File → Import/Export/Export current view | Tree operations → Import/Export/Export current view | Format menus only control formatting; current view action dispatches to existing tree print, grid print options, slide print, or Excel table export. Archive scope remains independent. |
| Current tree library indent/outdent | File → Indent and outdent tree in library | Tree operations → Indent and outdent tree in library | Existing library movement model; active user, actual owned/public catalog membership, versioned movement and validation. Not movement of nodes inside a tree. |
| Share, tree copy, archive, publication, type/name/folder/color, activity, permissions | File plus Edit → Tree settings | Tree operations | No visibility or ownership change from simply sharing a URL; existing permission/owner checks remain. Type and property fields belong inside their dialogs. |
| Save, undo/redo, node add/edit/delete, clipboard, duplicate, bulk editing and descendants, full details and favorite | Edit → selected Node operations, with direct edit shortcuts retained | Tree operations → Node operations plus existing add/save/history controls | Selected or checked nodes only; reuse the current node/bulk menu and its validation. |
| Branch indent/outdent | Edit → Node operations → Indent/outdent | Tree operations → Node operations → Indent/outdent | Ordinary editable tree/table hierarchy, not filtered-context, flat/shortcut projection, direct-entry, read-only system or restricted layouts. The existing row menu owns adaptation and movement validation. |
| Four representations, view formatting, expand/collapse, parent navigation, select all, clear selection, direct entry | View and Edit menus | View tabs, selection and view tools on top of the canvas | View-specific controls apply to the visible representation. The select-all checkbox also clears all when checked; field editing, swipe, pinch, drag and media controls depend on their current target. |
| Search, filters, sorting, named views, favorites, translations, shortcut visibility, fullscreen | View menu and table settings | Application view toolbar and view settings, including fullscreen More | Profile settings and projection/record permissions stay authoritative; query and filter parameters stay in their shared controls. |
| Schema and expressions, assistant, source classification/deduplication | Edit → Tree settings / Tools; Settings → Application settings | Tree operations and Library settings | Tree type, source eligibility, owner and edit rights preserved. Preview/apply steps and confirmation remain inside operation dialogs. |
| Task and quiz results, progress/exams | Tools → results; selected node editing via Edit | Results shortcut; selected node menu | Only the matching tree type. Answering a quiz, changing an individual task status, and opening an asset require the actual target rather than a duplicate global command. |
| Personal settings, account/recovery, app settings/installation/update, archived library, admin operations, technical trees | Settings/Tools → relevant shared settings or management dialog | Library settings; system-tree navigation | Existing account, role, profile and data-readiness gates preserved. A system tree's special actions keep their authorized system context. |
| Help, features/use cases, video/guide downloads and training | Help menu and main information/video controls | Header information/video and Library settings | Shared content/dialog actions; device/language defaults stay unchanged. |

This review covers the registered application-menu and toolbar operations, the mobile Tree Operations and library routes, and the shared node/context action menus. It does not redefine a pointer gesture, editor field, selected media action, quiz answer control, mandatory confirmation, or dialog parameter as an independent global operation. Operation availability can still depend on profile settings, the current tree/view, selection and rights. Interface-tree parity tests compare actual menu locations, operation labels, shortcuts, action availability evidence, tree actions, fullscreen actions and toolbar groups; route tests invoke the actual mobile and desktop action handlers. Native device focus and browser printing still require a real-device smoke test.

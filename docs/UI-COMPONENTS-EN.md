# Inventory of Aghsan's shared UI components

Audit baseline: private preview 3.7.88 (December 28, 2026), before the export redesign.
The figures below count source files that import a component directly, not the
number of times it appears on screen. The generated code-tree file is excluded.
This is a user-interface audit, not a consolidation of business rules,
permissions or data storage.

## Shared components already in use

| Component | Current use | Source / examples |
|---|---|---|
| Dialog | 56 files; heading, close, navigation, actions, scrolling and operation guards | `Dialog.tsx` and `useDialogNavigation` |
| Information and help icon | On-demand explanations for account settings, the user directory and contextual help | `InfoDialogButton.tsx` and the `Dialog.tsx` context; required warnings and errors remain visible |
| Action button | 76 files; icon, text and disabled state | `ActionButton.tsx` |
| Choice menu | 45 files; keyboard support, single and hierarchical selection | `FieldMenu.tsx` |
| Compact field and group | 35 files; label and control, one- or two-column arrangement | `CompactField.tsx` |
| Property selection tree | 8 files; columns, cards, import, export and permissions | `PropertyFieldBranches.tsx`: branch, branches and settings group |
| Expression editor | 5 files; cards, export, import, default values and logical expressions | `ExpressionInput.tsx` and `ExpressionReferenceTree` |
| Rich text | Description, multiline property and expressions (card and export); rendering at four points | `RichTextField.tsx` and `RichTextValue.tsx` |
| Simple text search | Library, Help, shortcuts, multi-value filters, user directory and account management | `SearchField.tsx` and `search-field.css`; added in this batch |
| Field value formatting | Cards, table and property operations table | `FieldTextControls.tsx` and `FieldValueText.tsx` |
| Color and attachment | Color in 7 files, attachment in 5 | `ColorField.tsx` and `FileField.tsx` |
| Ordering controls | 3 files for cards, columns and filter values; reusable dragging | `ListOrderButtons.tsx` and `useSortableDrag` |
| Translation | Level, relation and expression names, among others; editing values | `LabelTranslations.tsx` (8 files), `DataTranslationEditor.tsx` (7), `DataLanguagePicker.tsx` (6) |
| Name, date and choices | Name (7), date (6), property types and allowed values | `NameField.tsx`, `DatePropertyInput.tsx`, `PropertyTypeOptions.tsx`, `AllowedValuesInput.tsx`, `ChoiceTextInput.tsx` |
| Confirmation and notices | `AppPrompts` (20), confirmation content (12), notices and counts | `AppPrompts.tsx`, `ConfirmationContent.tsx`, `CountLabel.tsx`, `Toast.tsx` |
| Visibility selection | Keyboard-accessible choice row with a check mark | `SettingsCheckRow.tsx` (4); `GroupedSelection.tsx` |
| Formatting foundation | Spacing, sizing, colors, Arabic direction and dialog dimensions | `src/shared/styles/tokens.css`, `primitives.css`, `controls.css`, `dialogs.css`, `property-field-tree.css`, `src/shared/theme/colors.ts` |

## What should be consolidated now

1. **Simple text search (done):** one shared row for the icon, input, clear
   action and focus restoration. Used in the library, Help, node selection and
   other surfaces. Advanced search with numeric ranges, dates, comparisons or
   logical filters still needs its existing internal controls. Keep the search
   behavior separate from its presentation.
2. **Column, card and export visibility settings (export now uses the shared
   settings tree):** share the selection tree, row, ordering and formatting
   controls. Have the controller supply fields, visibility/order state and
   settings. Table and Excel use the same `TableSettingsPanel` through an
   independent export controller; card and Word/PDF share the expression
   editor. JSON/YAML use data field selection without visual formatting.
   Do not duplicate the dialog or allow export preferences to change a saved
   view without the user's request.
3. **Field row with actions (done):** a label associated with an input, followed
   by the field and its buttons on one row. Levels and relations are two uses of
   the same pattern. `FieldActionRow.tsx` was extracted without changing their
   CSS, constraints or feature-specific buttons.
4. **Choice and property rows:** 18 files use `check-label` and 40 use
   checkboxes. They are not necessarily identical. Distinguish a visibility
   choice, an ordinary option and multiselect, then use the appropriate row
   component; do not replace them all at once.
5. **Reorderable item list:** further consolidate the name/handle/move/delete
   row using `useSortableDrag` and `ListOrderButtons`. Child rules and permissions
   should not move into the visual component.
6. **Hierarchical item picker:** share tree/folder/property selection through
   `FieldMenu` and `PropertyFieldBranches` where the selection semantics match,
   keeping the library's ownership/sharing picker separate from selecting a
   property inside a tree.

## What should remain separate

- A node editor is not an account editor. They share inputs and dialogs but
  not validation rules.
- Cards, tables and exports are different representations. Field selection
  and formatting can be shared without erasing individual features such as
  pinning, column width, card face, text direction and links.
- Excel, Word, PDF and JSON/YAML are not equivalent formats. Export operations
  remain in the application layer, and each exporter handles its own format.
- Read/write permission checks and authentication belong in the domain and
  server rules, not in a button color or visibility condition.

See `UI-ARCHITECTURE.md` for focus and layout contracts. Each consolidation must
preserve existing UI elements, test the actual form and verify Arabic, English
and German on narrow screens without changing data or existing user preferences.

### Reusable expression libraries (3.7.93)
One `CardExpressionManager` serves the general library in Application Settings
and the private library in Tree Operations. It reuses `ExpressionInput`,
`RichTextField`, `FieldMenu`, `LabelTranslations` and the shared dialog shell.
The definition owns type, levels and allowed references; cards and exports
select saved definitions rather than duplicating an editor or changing levels.
Card layout (visibility, order and outer formatting) remains independent.

The definition also determines its permitted placement (card, export, or both).
The same restriction applies when selecting and rendering an expression;
existing definitions default to both.

### Search and export expression selection (3.7.95)
Ordinary text search uses canonical Unicode folding to ignore letter marks
(e.g. أ/إ/آ and ö/õ), without changing stored text. Explicit character classes, escapes and quantifiers sensitive to character
composition retain their own regex semantics. Replacement preserves original
text boundaries. Directory and account searches keep existing access and paging rules.
All compatible export expressions remain selectable; picking an overlapping
definition replaces the conflicting definition and retains other selections.

### Interface mode customization
Simple and advanced modes share the `interfaceFeatures` registry, with independent
controls for saved-expression management and inline editing. Exporting the current
table follows the existing Import and Export control. Hiding management controls
does not remove saved expressions or interrupt an active editor. Help and essential
warnings remain available.

### Optional smart search (3.7.96)
Free-text tree search uses the smart setting only when selected. It compares
exact text first, then inflections, typos and limited related words across
authorized search fields and nearby small category memberships. Hierarchy and
explicit sort remain intact; unsorted card/slide results rank by relevance.
Column and logical filters, exact comparisons and replacement are separate.
No AI service receives the data.

The shared information menu has four ordered destinations: advantages, use cases,
download and help. It reuses the common menu and dialog, separating the introductory
statement and feature list from usage help. Download reuses the existing web-app
installation flow and instructions; the PDF user guide remains in Help. No unreleased store version is claimed.

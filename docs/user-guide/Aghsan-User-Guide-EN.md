# Aghsan User Guide

Organize information and tasks in one tree. View the same data as a tree, table, cards, or slides without entering it again.

## 1. Get started

### Think in trees
- The library holds your trees and folders. A folder organizes trees; a branch organizes nodes within a tree.
- A node is anything you save: a section heading, task, file, question, or piece of information. A node can have other nodes below it.

### Aghsan at a glance
Aghsan supports content, task and knowledge management, quizzes, custom tree types and typed properties; manage nested information, relations and shortcuts, view it as a tree, table, grid or slides, and share or export it. The detailed workflows are organized in the following chapters.

### Try it in five minutes
1. Open Aghsan. To try the tools without changing your data, go to Settings > Guided tour. You can go back, skip ahead, or finish the tour.
2. To create your own tree, sign in and choose Add tree in the library. Enter a name, choose a type, and include the example if you want sample data to work with.
3. Add a node called “Plan,” then use Add child to put “Set the date” under it. Use Add sibling to add another node at the same level.
4. Save your changes and switch from Tree to Table. The same nodes are there.

> Try a “Weekend trip” tree with “Plan” and “Packing” branches. Under “Packing,” add “Map” and “Water.”
[Open Aghsan](https://quiet-branch-demo-fs26.fadi-suleiman-de.chatgpt.site/)

### In this guide
- 1 Get started, 2 Library and trees, 3 Views
- 4 Editing and saving, 5 Search, filters and sorting, 6 Properties and relations
- 7 Tasks, quizzes and languages, 8 Sharing and files, 9 Account and help, 10 Software architecture and quality

- Open **Information > Download**, choose the language and portrait or landscape orientation of the promotional video, and download the MP4.

## 2. Library and trees
Before you open a tree, you are in the library. After you open one, the editing and view tools apply to that tree.

### Organize your library
- Open the sidebar to see the library. Add folders to keep work trees together, for example, or to separate them from study trees.
- Use library search to find a tree or folder by name. Searching within a tree is separate.
- Group the library by folder, visibility, or type depending on what you want to find.
- On desktop, use File > Open to browse trees, or the recent trees submenu to reopen one. You can also adjust the sidebar width.

### Archive items you no longer need to see
- In a folder or tree's actions, choose **Archive**. The item and any contents remain in your library but are hidden from the normal view.
- Open **Settings > Show archived** to browse or search archived trees. The dialog also lets you show archived items in the sidebar.
- In **Foundation trees > Main Library**, the **Archive status** column shows each item's status. Archiving is not deletion and does not change sharing permissions.

- Drafts are stored on the current device. Archiving a tree (or its containing folder) hides its draft without deleting it; restoring the tree makes the draft available again. A confirmed permanent deletion removes the corresponding local draft. If the status of an older draft cannot be verified, it is retained for recovery rather than deleted on the basis of missing data.
- When restoring a Main Library draft, shared trees and permissions come from the current authorized server view rather than obsolete sharing rows.

### Choose a tree type
- **Content:** Notes, files, a procedure guide, or an ordered list.
- **Tasks:** Work that moves through stages, such as planning a trip or running a project.
- **Quizzes:** Questions, answers, and scores for practice or review.
- **Knowledge:** Related information, such as a glossary or topic summaries. Start with broad sections, then add detail.

### Change a tree's settings
- In Tree operations, you can change the name, type, color, or folder, depending on your permissions. Switching views does not change the tree type.
- To reorganize several folders and trees at once, use Foundation trees > Main Library. Changes saved there apply to the actual library.
- In Main Library, **Node count** displays the actual number of nodes in each tree (including categories and shortcuts), and sums the contents of all trees in a folder and its subfolders. The read-only count updates when opening the library or moving items.
- Main Library groups its fields into general, metadata, tree type and custom properties. The initial display shows name, type, node count, visibility and last modified; ID, owner, revision and category, item, shortcut, property, level, relation type, attachment and task stage counts are selectable in view settings. Computed fields are read-only. Library descriptions, attachments and custom properties are personal annotations on folder and tree rows, stored separately from tree content and not shared with others.
- After opening several trees in succession, the browser or Android Back button returns through them in reverse order. Temporary workspace overlays close first, and unsaved changes still offer the save, draft, or cancel decision.
- During filtering in the tree and table, nonmatching parents remain disabled for context, with branch disclosure as their only action. **Hide nonmatching parents** in formatting shows matches under their nearest matching ancestor, or at the display root. Select all excludes contextual ancestors; stored node positions do not change. Full details show the canonical path, and card children visibility is independent of general properties.
- In **Manage types**, use the type's properties action to inspect the built-in type and the properties of its trees. A custom type has an editable property tree, initially empty; add definitions there to use in new trees of that type. Open the custom type's property-tree operations to delete the type.

## 3. Choose a view

Open the view-formatting control for the current view, or choose **View > View formatting** on desktop to configure any of the four views without switching to it.

The four views show the same data. Pick the one that suits what you are doing.

### Tree
- Best for seeing where each node belongs. Open and close branches to move between the big picture and detail.
- In view settings, adjust row density, spacing between levels, or guide lines.

### Table
- Best for comparing values across nodes. Show the property columns you need, hide the rest, and reorder, pin, or resize columns.
- Drag a column heading to move the column. Use the separate sort icon beside the heading to sort. Hiding a column does not delete its values.
- Table settings separate column formatting, visibility, order, and sorting/filtering. Toggle a group’s optional columns together, pin or unpin them, or drag them across groups in the order settings. Formatting includes fitting widths to content and a simple header with the sort arrow.
- In column **Visibility**, format the text of each ordinary visible column: choose color, font size, horizontal alignment, bold, italic, underline or strike-through. At narrow widths, alignment and text-style controls are grouped into menus. The settings change cell content, not node data. The property tree's Operations table has separate column formatting; its controls-only columns do not offer text styling. Saved views and exported tree settings carry the formatting.
- Use the reset control to restore a column's default text style. Hiding or moving the column retains its format; pinning, filtering and sorting are unchanged. Headers and operation buttons keep their normal appearance. Fitting widths to content takes the selected fonts into account.

### Grid
- In **Grid view settings**, set the number of cards per row and configure both card faces. Enable **Flip card when clicked** to flip an individual card by clicking its body. In a task tree, the task board appears when you reach the task level.
- Use the flip button or the face label to turn a card over. To open details, double-click or double-tap the card body, or use the details action, depending on your device and view.

### Slides
- Best for reading step by step or presenting content and questions. Slide settings also let you enable click-to-flip. Move through slides at the current level and go up a level when needed.
- Enter full screen from the view toolbar. In Tree or Table, the direct-edit and selection icons stay visible even when disabled. In Grid or Slides, Customize content template takes the place of direct edit. You can still switch views, and the three-dot menu gives you more actions. Use the exit full-screen button to return.

### Card settings
- In Grid and Slides, choose **General**, **Front face**, or **Back face**. Format a face, choose visible fields, and set their order separately. Use **Customize content template** to save a named content template in the general or tree-specific template library, then show and order it like a field. Copy from the opposite face if needed.
- In a face’s formatting options, enable Studio to fill the card with its attachment. Only one face can use Studio at a time. On touch layouts, tap and double-tap open the file and flip the card; on desktop, click and double-click enter the card (or open Full details for a leaf) and flip it. Swap the two actions in settings. The desktop footer below the full image has View file, Download and Favorite actions. Press and hold the card body to move it. While the full PDF or other attachment viewer is open, its page and zoom controls act on the file, not the underlying card.
- If a view uses the other view’s settings, make changes in the source view. Unlinking restores the view’s own settings. Resetting changes the card layout, not node data.
- Open **Full details** to see available properties by group, even when they are hidden on the card or in the table. Expand or collapse each group using its heading.
- In a face's **Visibility** list, enable **Node children** to show the direct children inside the card; expand an entry to see its descendants. Use the tag icon to show field titles; a slashed tag means they are hidden. Beside each visible field, set color, font size, horizontal alignment, bold, italic, underline or strike-through. At narrow widths the alignment and text-style controls are grouped into menus.
- In **Order**, arrange fields in the top, middle and bottom groups and reorder them within each group. When the card fits its content, fields stay anchored in their assigned zones; longer content scrolls with a space between occupied groups. Studio shows the full attachment without cropping, with the separate desktop footer actions below it. Pinch to enter/exit cards; releasing past the midpoint finishes the transition, otherwise it returns to the starting branch.

- At the **Top**, **Middle** and **Bottom** group headings, choose a bulleted or numbered list and line spacing. Grouped text-format controls in the Operations table keep its columns compact.

## 4. Edit nodes and save
### Add and edit
- Add child creates a node under the current node. Add sibling creates one at the same level.
- Open node details or its actions menu to edit the name, description, color, properties, or file. Click or tap the image itself to open it.
- Checking a box selects a node for an operation. It is not the same as opening that node's details. Check one or more boxes for a bulk operation and confirm the selection count.
- Use unique sibling names under each parent. Identical names in different branches are fine. A full hierarchical name path then identifies a node; changing its name or moving it changes that path. The internal ID stays unchanged.

### Move and arrange
- On desktop, drag the item. On a phone, press and hold, then drag when moving is supported. A marker shows where the item will go when you release it.
- Drop inside a node to turn the moved item into its child. Drop between rows to place the item at the position and level shown by the marker. A red marker means the move is not allowed.
- Indent moves a node down a level. Outdent moves it up a level, when the tree structure allows it. Check the result before saving.
- Use the Edit menu to copy, cut, paste, or duplicate. If an action is missing, check your permissions, the node type, and the view.

### Edit directly in a tree or table
- Turn on inline editing with the pencil. In the name field, Enter splits the text at the cursor. The text after it moves to the new node: the first child if there are already children, otherwise the next sibling. At the start of the name, Enter inserts a blank row above. In other table columns, Enter moves to the next editable cell in that column.
- With the cursor at the start of a name and no text selected, press Space to indent or Backspace to outdent. On an empty new row, Enter also outdents. Arrow keys move within the text first. At the top or bottom, Up or Down moves to the adjacent visible row.
- Use × to delete just that row. The others stay in order and their levels adjust if needed. If the change conflicts with node order or relationship rules, review the options Aghsan offers before applying it.

### Edit and format long text
- Open **Edit text** beside a long-text field. Select a passage to format it and use preview, undo/redo, and Save or Cancel. To add a link within the text, select the desired text and enter an HTTP/HTTPS destination. Plain text remains the searchable value.

### Review temporary nodes
- Type a name to keep a temporary row as a regular node. When you finish, Aghsan asks what to do with the remaining unnamed helpers. Choose “Keep as permanent” to save them as “Permanent node 1”, and so on, “Keep unchanged” to retain their temporary status after saving, or “Remove and move children up” to bring children to the nearest valid level without losing their content. Choose “Cancel” to keep editing.
- Aghsan does not reorder rows in the background. If removing the temporary rows would change the order, continue editing or keep the temporary nodes instead.
- Temporary and permanent nodes use the same style. To see the status, enable the hidden-by-default “Node permanence” column in the table column settings.

### Save and undo
- Save applies your data edits. Save view saves how you look at the data, including filters and formatting. It does not replace Save for node edits.
- Use Undo and Redo to review editing changes. Before confirming a deletion, check the selected nodes and their branches.
- The tree owner can open **Tree operations > Activity log** to review saved changes, sharing and permission changes from today, the last seven days, or the last 30 days. Delete an entry or clear the log without changing the tree’s data.

> After moving many nodes, open the destination branch before continuing. The moved nodes may be hidden in a collapsed branch or by an active filter.

- Dialogs with extra options show the basic fields first. Select Advanced settings below the last basic option to reveal the rest, such as a node’s color and attachment. Select it again to hide those options without losing your edits. The dialog grows to fit; if it reaches the screen limit, scroll inside it.

## 5. Find what you need
### Search and filter
- Enter text in the search box inside the tree. To narrow results further, open the filter options and select a field or column.
- Use **AND** beside a column heading to require both the previous result and this filter. Use **OR** to allow either. Filters run in column order and skip columns without an active filter. For numeric ranges, enter the lower and upper values; both are included. Leave one blank for an open-ended range.
- Open **General filter → Advanced settings → Logical expression filter**. For example, name an expression `urgent` and enter `{{name}} CONTAINS "urgent"`. Later expressions can use earlier names. In **Result**, enter `urgent AND NOT ({{name}} CONTAINS "archived")` and apply it. Use the insert menu for field names and expression names containing spaces. The result replaces general search but still combines with column filters. Saved views and filtered exports use the same result.
- Use +, -, *, /, % (remainder), and ^ (power) in expressions. Insert the price and quantity fields and multiply them in an expression named `Total`, then use `Total > 100` as the result. If the condition needs a calculation that cannot be evaluated, such as a missing value or division by zero, the node does not match.
- Choose **Save current expression** to keep a named logical expression in the tree. Reuse it in compatible filters, card and export content templates, or insert a compatible arithmetic copy into a numeric property default. Edit or delete expressions from the saved list. If other expressions or settings depend on one, Aghsan asks before removing those references.
- Filtering or hiding columns does not delete any data. If a node disappears, clear the filter and open its branch.

- Every filter type supports **Has value / Has no value**, including multiple values. Select the same presence option again to clear it.

### Search and replace text
- For a text search with a supported literal comparison, enter replacement text and choose **Preview replacement**. Check highlighted matches and the confirmation bar below the workspace; confirm or cancel. Only matching writable text in the current permitted scope is replaced. Regex, excluded matches and advanced logical filters are not replacement operations.

### Sort rows
- Click the sort icon once for ascending order, twice for descending order, and a third time to turn sorting off. Active sorts show their priority beside the heading. Select the number to change it: priority 1 sorts first, and priority 2 breaks ties.
- In the table, open the value picker for a column with fixed options. Use the up and down arrows to set the row sort order. Checkboxes still only filter; resetting the order does not change the data. You can also move the No value entry.
- Sorting changes the order you see, or the order of your export if you enable sorting there. It does not necessarily move nodes within the tree.
- Number and date filters accept an inclusive From–To range; leave either boundary blank to omit it. For **Allowed values and text**, choose configured values, **Other values**, or both; search the choices before selecting. A multi-valued property is checked across its values. Column filters use AND/OR with the preceding active filters; the first has no connector. The result is evaluated in column order. When sorting by a property with multiple values, one node can appear more than once, marked as repeated; these are display occurrences, not duplicated nodes.
- In advanced filtering, open the information button for operators and reserved words. Save a named expression for reuse in compatible expression editors. Deleting a referenced expression requires reviewing dependent expressions before confirming.

### Favorites and saved views
- Star an important node, then use the Favorites view to focus on starred nodes. Removing the star does not delete the node.
- Name the saved view, for example “This week’s tasks.” Reopening restores the active view, search, filters, and sorting, along with settings for Tree, Table, Grid and Slides, even if they were not open when saved. Node data is unchanged.
- On desktop, you can also search from the Edit menu if you prefer menus to icons.
- The Default view always remains in the list and cannot be deleted. Select Save as default view to replace it with current settings without typing a name. Owners update the shared tree default; other users save their personal default only.

### Keyboard shortcuts
- Save: `Ctrl+S`. Search: `Ctrl+F`. Select all: `Ctrl+A`.
- Copy, cut, and paste: `Ctrl+C`, `Ctrl+X`, and `Ctrl+V`. Undo and redo: `Ctrl+Z` and `Ctrl+Y`.
- On Mac, use `Cmd` instead of `Ctrl` when applicable, and `Cmd+Shift+Z` to redo. Use the shortcut shown in the app menu.
- Move between groups of buttons with `Tab`, and use the arrow keys to navigate within a group where supported. When typing, text-editing shortcuts apply to the field.

## 6. Adapt your data to your work
### Custom properties
- Open **Tree properties** in Tree operations to edit the property tree in the workspace. Its groups include general properties, metadata, tree-type properties and your custom properties. Core definitions are fixed; add custom properties inside the custom group or another property. Choose Heading only for a group without a value, or use a value-bearing field such as a number, list choice or multiline text.
- Required value means a node must have a value when you save it if the property applies to that node. You can limit a property to specific node representations.
- When supported, set a default value, allow translation or make a property read-only. Expressions are available for text, multiline text and numbers; numeric formulas use arithmetic and numeric properties only. Set table and card visibility and order in the property tree, or choose **Operations table** in its table settings for the controls together. Save changes and use Back to return to the original tree; unsaved edits can be kept as a draft or discarded.
- Choose a property type from the grouped picker: heading, text, multiline text, number, date, allowed values, allowed values and text, file, or link. A date can include hours and minutes; use the file picker for a file. Enable **Allow multiple values** on a definition when one node needs more than one unique value. In a node's editor, search defined options, add values and remove them individually. With the mixed choice/text type, you may also enter free text. Enter one allowed option per line in the definition; duplicates are rejected. Translation requires the same number of lines for allowed options in each language.
- Open the information button beside the regular-expression field to see supported syntax. Use **Advanced settings** for display defaults; set the default fill and applicability in the main property dialog. Default expressions are restricted to text, multiline text and number.

- For a separate **Link** property, choose Link when defining a new property. Enter a website address (for example example.com or https://example.com) and optionally its display text. A non-required link can remain completely empty. Enter only a valid address when supplying a value; links open from the table and cards.

### Count descendants
In the table column selector or card face settings, enable **Direct children** or **Total descendants**. The first counts the next level, while the second counts the whole branch without the node itself. Both values are read-only and unaffected by filters or collapsed branches. A shortcut does not count its target’s branch again.

Enable **Node position** to display a node’s structural path from the root to the node, such as 2.3.1. Ordinals start at one. Ascending sort on this column restores the original tree order. Filtering, sorting, and collapsing branches do not change the path; structural changes do.

On mobile, pinch with two fingers to temporarily zoom the entire table proportionately between 10% and 100% of its original size. Saved column settings and other views stay unchanged.

### Node levels
- Trees often start with “Category” and “Item.” Rename them or add ordered levels, such as “System,” then “Project,” then “Task.”
- A higher level cannot go under a lower one. If a drop position is rejected, check the node's representation and the destination.

### Relations and shortcuts: what's the difference?
- **A relation to the parent** explains why the node sits under that parent, for example, “Part of.” Define relation types in Tree operations and choose one when editing the node. You can limit the types allowed for the parent or children.
- **A shortcut** points to an original node in the same tree. When adding a node, choose to add it as a shortcut, then search for the original. Deleting a shortcut does not delete the original. A shortcut cannot have children.
- Show shortcuts with other nodes, hide them, show only shortcuts, or group shortcuts with their originals. Grouping changes only the display, not where the shortcuts are stored.
- The actual parent relation, the permitted types, and **Original node** appear under **General information** where applicable. Show them in the table or on a card, or open Full details.

## 7. Tasks, quizzes, and languages
### Task board
- Open a task tree and choose Grid. If you see project cards only, open a project to reach the task level.
- Change a task's status using the status icon at the bottom of its card, or drag it to another stage. Reorder cards within a stage where the view allows it.
- In task board formatting, rename stages, add stages, or reorder the stages you added. Try stages as rows on a phone, or as columns on a wider screen.

### Assign tasks
- Open the collaboration menu on the task card. The owner can create named, colored task types without changing the progress stages.
- Anyone signed in who can open the tree can assign or unassign a task. They can choose the tree owner or a user with either editing permission. On a public tree, visitors who are not signed in can read it but cannot change assignments.
- Reassigning a task notifies the old and new assignees in the app. In Table view, use the Task assignee column to see, sort, or filter by name.

### Quizzes
- Create a quiz tree. Add a question and set its type, points, and correct answer. Add choices or an explanation if you need them.
- Use Slides to answer questions in order, and open Results to review answers and scores. The answer controls vary by question type.
- To try quizzes without writing your own questions, include a ready-made example when you create the tree.
- For practice, the question card shows media, the question, and choices on the front, then the correct answer and any explanation on the back. After customizing a card, use view settings to restore the default layout.

#### Take an exam
In a quiz tree, open the **Exam** icon. Set the number of questions and choose a passing percentage or a minimum number of points. Aghsan randomly draws gradable questions without repeats. Each question shows its own image or video, if attached. Navigation stays at the bottom, with a shortcut back to the first unanswered question only if you have moved past it. Once all questions have answers, the submit button is available on every question.

When you close the exam, your answers and position are saved. The next time you open it, you can resume immediately. After submitting, you see correct and incorrect answer counts and your score out of the total. Open **Statistics → Exam history** to review or delete completed attempts. Unfinished attempts and older totals without attempt details do not count.

Aghsan distributes the draw automatically across categories and subcategories according to how many gradable questions each has. Set a total score to rescale question points without changing their relative weights, or leave it automatic. Apply the exam settings and save the tree to retain them.

### Interface language and data language are separate
- Changing the app language translates the buttons and menus, not the names or descriptions you entered.
- To translate data, use the translation icon next to Close in the add or edit dialog, or in the import preview. Choose your languages, enter the translations, and save.
- After entering the original name, you can translate relation types, task types, node levels, custom task stages, and saved-view names.
- Use the Translation tool in the workspace to review one language. In Table view, untranslated content is lightly shaded. The original text is not deleted.
- Choose the export language next to Close when you want a document in another language. Automatic translation, when shown, depends on whether the service is enabled.

## 8. Share, import, and export
### Share a tree
- Use Share to copy the tree link or to choose a sharing app on supported phones.
- Copying a link does not give anyone access. If the recipient does not have permission, they cannot open the tree. Check the visibility status next to its name.
- Make a tree public only if you want others to read it. Public publication may require approval from an administrator. Review the content and attached files before requesting it.

- A shared tree link identifies the tree. When saving a view, its owner can also set it as the tree default. New readers receive that presentation, including its formatting; existing personal settings remain intact. To transfer a tree with portable settings, use structured export with settings.

### Manage access and approve edits
- Open **Permissions tree** under Assets trees in the library or from Settings. Folders, groups and trees use the normal tree, table, grid and slide views. Open the selected folder, group or tree’s management actions separately. Group rows show the owner and members where visible to the viewer; tree rows show their permission scope. A tree can belong to several groups. Email membership becomes effective once verified. Existing grants are retained; new grants are exclusively through groups. Public visibility and administrator-only Code Tree remain separate.
- Select a tree and open the separate permissions dialog, based on the property-visibility template. Choose **Whole tree** or **Properties only**, then Denied, Read, Edit with approval or Edit without approval. Properties can inherit or override their defaults individually. Editing includes adding or removing values of a property, not creating or deleting property definitions. Saving whole scope removes individual overrides after a warning.
- Members cannot see other groups' rosters. Denied fields remain hidden. Conditional read requests from earlier releases retain their original protection until the owner explicitly changes the policy; existing rights are never broadened automatically.
- Members see authorized properties in tree, table, grid or slide view. The structure is protected in property-only scope; linked values require authorization for every affected field. Partial grants do not open unrestricted save/import/export.
- For a change requiring approval, submit a proposal. The owner reviews it in the permissions tree; current version and permissions are rechecked. A distinct new proposal does not silently replace a pending one. Direct access saves an authorized edit directly. Uniform whole-tree roles retain the existing full-tree workflow; the owner alone manages sharing and permanent tree deletion.
- Access is managed in the outline without duplicate incoming/outgoing permission lists. The library summary, full path, public visibility, audit trail and file controls remain separate; permission changes are logged.

### Import and export a single tree
- On Android, select several photos, PDFs, videos or audio files and share them to Aghsan. Choose the destination, rename or exclude individual files, review the combined preview, then confirm once. Other document formats that need independent mapping remain queued individually. A share supports up to eight files and 32 MiB total (16 MiB per media file). Nothing is uploaded or inserted before confirmation.
- Import: Choose the file, review the preview, and adjust column mapping if necessary. Check the result before working on the tree.
- To import external links, see Organize links by source below. A pasted YouTube playlist remains one link, not its individual videos.
- To import multiple languages, open **Import languages** next to Close and set the base language. Choose a file for each language you need. If you typed text, set its language too. The text can be the base or the translation of a file in another language. If a file and the typed text share a language, choose which to use. The node structure and order must match across sources. Review the preview before importing.
- Export: Choose what to include, such as the whole tree, filtered results, the current view, favorites, or selected nodes. You can include or exclude shortcuts.
- For direct export, choose **File → Export current view** on desktop or **Tree operations → Export current view** on phones. Table view exports directly to Excel using the displayed columns and order, independently of regular export settings. Tree export opens printing directly with visible branches and current order. Grid export lets you choose the current face or alternating front/back faces and cards per row, retaining card proportions. Slides export opens printing directly with both faces stacked in one column on one portrait page per slide. Save as PDF in the print dialog; exceptionally long content flows onto another page rather than being clipped.
- Choose **Word or PDF** for reading and sharing, **Excel** for table data, or **JSON/YAML** if you plan to re-import as much of the tree structure as possible. Document formats may not preserve every detail.
- A shortcut exported to Word links to the original node within the document if that node is also exported. If the original is not included, there is nothing for the link to open in that file.
- To import within an existing tree, choose **Add**, **Replace** or **Merge**. Add inserts new nodes; Replace and Merge match complete original-name paths below the chosen parent, retain IDs, and can create unmatched paths. Replace updates the supplied values; Merge retains omitted data, preserves existing scalar values on blank inputs in ordinary imports, and combines distinct multiple values. Unmentioned fields and nodes are retained in both modes. Review the safety report: blocking errors stop import; proposed repairs and warnings require approval.
- For targeted updates use **Table with full paths** (JSON, CSV, TSV or XLSX) or **Files named by path** in Import. Choose Replace or Merge. A table needs a path column (full path from the tree root); map the remaining columns to properties or editable node fields. A filename such as `Kitchen__Cutlery.png` identifies Kitchen > Cutlery. Review matches and before/after values. Resolve any table-row ambiguity before applying; files can be skipped. Blank table cells are ignored unless Replace is selected and you explicitly enable clearing blank mapped fields. Choose a primary file or additional file where appropriate. This mode does not create nodes. For quiz corrections, supply the prompt or an ordered JSON array of choices with the same count; correct-answer positions and media stay unchanged.
- Choose ZIP for a data archive containing one JSON, YAML, CSV or TSV manifest and only its referenced files. Refer to a file in a manifest by relative path, e.g. `file:media/cutlery.png`. Malformed or unused files stop import. Review the preview before applying.
- To import a complete tree image bundle, open the target tree and select the dedicated image ZIP (up to 2,500 images and 256 MiB using full-path matching). Merge replaces the images of existing matched nodes only after preview and confirmation, with no new nodes. Use the normal file picker and save the tree after import.
- In structured export, choose data only, data with settings, or settings only. When importing a tree file with settings, decide whether to ignore, replace or merge them. A settings-only file targets an existing editable tree; it does not create nodes. Settings replacement resets omitted portable options to defaults; merge preserves omitted settings.

### Organize links by source

- In **Import**, choose **External links**. Paste links (one per line); use `Title | https://example.com/article` to supply a title yourself. Public video metadata retrieval is temporarily unavailable. For an optional description use `Title | URL | Description`. Classification uses your own titles/descriptions; turn it off to organize links manually.
- Choose a new tree and enable **Organize links by source in External Links**. Up to 100 links from eight sources per batch are accepted. Review **Preview links**, then **Confirm source import**. The app creates or reuses the External Links root folder, with a content tree for each source. Existing exact canonical links, including archived links, are skipped; different arbitrary URL queries or fragments are preserved.
- Alternatively, select **Choose exported links file**. Supported formats are the documented YouTube playlist CSV with the header `Video ID` and optional `Playlist Video Creation Timestamp`, or recognized TikTok JSON **Like List** / **Favourite Videos** containing complete TikTok video links. Not every export layout or liked playlist is supported. For text files, paste links instead. Max 2 MB, 100 distinct links and 1,000 data rows; unknown or malformed records are rejected. Only the canonical links are sent to the private source-tree preview. Other profile sections, messages and account information are not imported; no metadata fetch, AI or video download is performed. Review and confirm before creating nodes.
- In an owned, editable, private source tree, open Tree operations > Import and export > **Organize unclassified links**. Inspect proposed paths and apply only after reviewing them, then save the tree. Local classification reuses unambiguous categories and can propose a more specific level when at least two unclassified links share a known subtopic. It can also suggest a custom category from notes on two distinct previously categorized links with two shared terms and no competing category. Unclear links remain Unclassified; no video analysis or automatic relocation over time.

- To clean up known duplicates in an owned, editable, private source tree, use Tree operations > Import and export > **Archive duplicate links**. Choose the group, **Keep original**, and explicitly select copies under **Move to Archive**. Click **Preview archive**, review the old and new paths, then apply and save (or undo before saving). Only eligible selected leaf items move; ambiguous or conflicting moves stop. The Archive category is created only on applying a confirmed preview if it does not exist. No deletion, automatic save or availability check occurs. Archived links still prevent duplicates; move an item out manually to restore it.

> **Google sources** is paused for privacy and data-retention review. Use manual links or a recognized export; live account connection, retrieval and sync are unavailable. Existing connections can still display status, be paused, cancelled or disconnected. Daily checks default to OFF; no running task is implied. Missing or failed results never cause deletion or archive.

### Export or import several trees or the entire library
- In Foundation trees > Main Library, choose Export, then Selected trees or All. Selecting a folder includes its contents. Apply the usual export settings to the group.
- The archive file includes a library folder and its subfolders. Each tree is stored in a file of the selected format.
- To restore the files, import the ZIP archive from advanced management. Review the trees and folders in the preview. The app creates new private trees rather than overwriting existing ones.

> For a copy you can import into Aghsan later, choose a structured format and keep the node IDs, especially if the tree uses shortcuts.

## 9. Account and help
### Customize the app
- Click or tap your name or picture at the bottom of the sidebar to open account settings. Edit your name or email in the appropriate section.
- Change the language, appearance, or animations in Settings. Interface mode lets you switch between Simple and Advanced and choose what appears in each. It does not change your data or permissions.
- Sign out after using a shared device. If you forget your password, use the recovery option and follow the instructions.
- Open **Settings > Application settings** to import or export the app's settings as JSON or restore the defaults. Choose Replace or Merge when importing. Select the groups you want when restoring defaults. Application settings transfer is separate from tree settings and excludes account data, tree contents and exam history.

### Profile photo and user search
- At the top of **Account settings**, choose or remove your optional profile photo. The change only takes effect when you choose **Save changes**.
- Choose whether signed-in users can find you by name, then select **Save changes**. Search does not show your sign-in email.
- Open **People and messages** from account settings. Turn on your own visibility to send a request. Messaging opens after the other person accepts.

### Advanced management, when you need it
- The Main Library tree manages your actual folders and trees. The Interface, Operations, Settings, and Code trees help you explore how the app is built or adjust what is available to your account.
- You do not need admin permissions to create and use your own trees. Each account sees only the options its permissions allow.

### Security, privacy and recovery
- Trees start private; choose read, edit with approval or direct edit access. The server verifies ownership and permissions for data and attachments; anonymous visitors cannot edit.
- Passwords use salted PBKDF2-SHA256 verifiers rather than plaintext. Login sessions expire and are revoked when a password is reset.
- Sensitive requests are rate limited and checked for their origin; account recovery tokens expire and are single-use when the service is configured.
- Preflight import validation rejects duplicate paths and IDs, cycles and invalid values; version checks prevent conflicting concurrent changes.
- Private backups of trees and their attachments use SHA-256 checksum verification and restore trees as separate copies without overwriting the original. The tree owner can review the activity log.

### If you get stuck
- **My trees are missing:** Check the account, clear library search, and review how the library is grouped.
- **A node is missing:** Open its branches, clear search and filters, and check that you are not showing only favorites or shortcuts.
- **A button is missing:** Check the interface mode, three-dot menu, view, and your permissions. Some buttons appear only when their action can be used.
- **An export did not download:** Check your browser downloads. If a Download button appears in the app after the file is prepared, use it.
- **Want to try a feature?** Start with the Guided tour or create a tree with sample data before changing your own.

> This guide covers the web version. Some buttons are in different places on a phone. Desktop menus include File, Edit, and View.

## 10. Software architecture and quality

- In the December 30, 2026 verification of version 3.8.40, all 706 automated tests passed across 132 test files, covering data logic, UI, APIs, permissions, import/export and backups.
- A common data model independent of the four views, with separate business logic, UI, services and storage to support maintenance and development.
- React and TypeScript for the interface, Cloudflare Workers for the backend, D1 for structured data and R2 for attachments; structured formats and APIs support data exchange.
- Large trees use chunked storage and progressive rendering; a 12,000-node save/read round-trip was tested successfully. File and data size limits still apply.

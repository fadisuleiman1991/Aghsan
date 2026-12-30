# Aghsan | Models and fields

## 1. List of models

### Library and trees

1. Library summary
2. Folder
3. Tree type
4. Tree
5. Node
6. Node level
7. Library tree summary
8. Relation type
9. Property definition
10. Property value
11. Node audit details
12. Change author
13. Text translation
14. Tree, folder or type name translation

### Tasks and quizzes

15. Task stage settings
16. Additional task stage
17. Displayed task stage
18. Quiz question
19. Quiz result
20. User answers

### User preferences and data display

21. Profile
22. Language pack
23. Interface mode
24. Application interface customization
25. Operation position
26. System tree item
27. System tree item link
28. Tree navigation state
29. Saved view
30. Table column settings
31. Filter rule
32. Search options
33. Sorting
34. Card faces
35. Card field
36. Tree view formatting
37. Slide formatting
38. Task board layout
39. Task effects
40. Favorites
41. Recently opened trees
42. Device settings
43. Local draft
44. Library archive display preference

### Import, export, and backup

45. Import settings
46. Import column mapping
47. Import source
48. Export settings
49. Export scope
50. Library archive
51. Folder in archive
52. Tree type in archive
53. Tree in archive
54. File in archive
55. Backup manifest
56. Tree in backup
57. Attachment in backup
58. Data assistant plan
59. Operation proposed by the assistant

### Account and security

60. Application account
61. Password recovery request
62. Contact preferences
63. Visible user
64. Contact
65. Contact message

### Storage tables

66. Account record
67. Session record
68. Login attempt record
69. Account token record
70. Tree record
71. Folder record
72. Tree type record
73. Attachment record
74. Tree data chunk
75. Maintenance task lock
76. Library revision
77. Shared tree placement
78. Preference record

### Tree collaboration tables

79. Individual tree permission
80. Tree edit proposal
81. Edit proposal chunk
82. Task type
83. Task collaboration record
84. Task assignment notice

### Additional stored models

85. Tree activity record
86. Activity summary
87. Saved logical expression
88. Named card expression
89. Studio face settings

### Additional settings and transfer models

90. Card field text format
91. Portable settings bundle
92. Portable filter session
93. Import safety issue
94. Matched import plan row
95. Import field presence
96. Import archive media
97. Rich-text document
98. Text mark
99. Link property value
100. Card zone format
101. Text replacement plan
102. Text replacement edit
103. Text replacement range

### Additional durable records

104. Tree email permission
105. Google source connection
106. Google authorization state
107. Classification trial budget
108. Google sync profile
109. Google sync preview

110. Confirmed draft deletion receipt
111. Google personal preview state
112. Permission group folder
113. Permission group
114. Permission group member
115. Group tree permission
116. Group field permission
117. Scoped edit proposal
118. Scoped value patch
119. Scoped tree projection
120. Main library tree metadata projection
121. Strict image-path archive manifest
122. Strict image-path row

123. Group operation matrix
124. Read approval request
125. Bound legacy account member
126. Legacy grant origin
127. Operation modes
128. Operation matrix policy
129. Explicit structural patch

## 2. Fields by model

### Library and trees

**1. Library summary**

Current user, Trees, Folders, Tree types, Library order, Library revision number.

**2. Folder**

ID, Owner, Parent folder, Name, Translated name, Color, Order, Archive status.

**3. Tree type**

ID, Owner, Name, Translated name, Icon, Color, Type behavior.

**4. Tree**

ID, Owner, Folder, Name, Translated name, Type, Color, Visibility, Publication request status, Nodes, Property definitions, Node levels, Relation types, Task stages, Attachment references, Node audit details, Draft audit details, Version, Update time, Library snapshot, Archive status.

**5. Node**

ID, Parent, Category or item, Level, Name, Color, File or image, Description, Property values, Order, Original node if this is a shortcut, Type of relation to the parent, Allowed relations to the parent, Allowed relations to children, Task status, Completed?, Task stage ID, Question data, Passing threshold, Translations, Source, visibility, type and publication status in library management, Archive status in library management. Optional temporary-level number.

**6. Node level**

ID, Name, Translated name.

**7. Library tree summary**

ID, Owner, Folder, Type, Name, Translated name, Visibility, Color, Archive status.

**8. Relation type**

ID, Name, Translated name.

**9. Property definition**

ID, Name, Type, Options, Sub-properties, Default fill method, Default value, Read-only, Required value, Applicable levels, Translatable, Translations.

**10. Property value**

ID, Name, Value, Manually entered value, Translations, Sub-values.

**11. Node audit details**

Creation date, Creator name, Edit date, Editor name.

**12. Change author**

Primary name, Arabic name.

**13. Text translation**

Original text, Translations by language.

**14. Tree, folder or type name translation**

Original name, Translated names by language.

### Tasks and quizzes

**15. Task stage settings**

Names of the main statuses, Added stages before In Progress, Added stages after In Progress, Stage order, Translated names by stage.

**16. Additional task stage**

ID, Name.

**17. Displayed task stage**

ID, Name, Main status, Translated name.

**18. Quiz question**

Question type, Question text, Points, Choices, Correct answer, Explanation for a correct answer, Explanation for an incorrect answer.

**19. Quiz result**

Points earned, Possible points, Questions answered, Total questions.

**20. User answers**

Node ID, User answer.

### User preferences and data display

**21. Profile**

Primary name, Arabic name, Display name by language.

**22. Language pack**

Language code, Name, Writing direction, Interface translations, Data translations.

**23. Interface mode**

Current mode, Simple mode features, Advanced mode features.

**24. Application interface customization**

Group order, Header elements, Hidden header elements, View order, Tools for each screen size, Hidden tools, Secondary tool positions, Operation positions, Shortcuts.

**25. Operation position**

Operation ID, Parent group ID, Order.

**26. System tree item**

Icon, Link to the interface or operation, File path, Shortcut command.

**27. System tree item link**

Link type, Group, tool, shortcut, or setting ID.

**28. Tree navigation state**

View, Card face, Selected node, Current branch, Open nodes, Details panel collapsed state, Slide number.

**29. Saved view**

ID, Name, View, Search text, Search options, Filters, Sort order (column, direction, optional fixed-value order and pinned column priorities), Column settings, Task board layout, Translated name.

**30. Table column settings**

Pinned columns, Hidden columns, Pinned column order, Unpinned column order, Column widths, Quiz field visibility version, Audit field visibility version.

**31. Filter rule**

Match method, Value, Multiple values, Exclude, Case sensitive, Join (AND/OR; optional).

**32. Search options**

Field to search, Match method, Value, Multiple values, Exclude, Case sensitive. Optional: logical filter, with ordered expressions (name and expression) and a final result expression.

**33. Sorting**

Field, Direction, optional fixed-value order (including No value), optional pinned column priorities.

**34. Card faces**

Front fields, Back fields, Show the title on the back.

**35. Card field**

Field ID, Show name, Value display template.

**36. Tree view formatting**

Row density, Spacing between levels, Guide lines.

**37. Slide formatting**

Slide counter, Image fit, Transition animation.

**38. Task board layout**

Automatic, columns, or rows.

**39. Task effects**

Cross out completed tasks, Show blocked tasks in red.

**40. Favorites**

List of favorite node IDs.

**41. Recently opened trees**

List of recently opened tree IDs.

**42. Device settings**

Sidebar width, Sidebar collapsed state, Desktop details panel collapsed state, Details panel size, Grid column count.

**43. Local draft**

Key, Owner, Tree ID, Update date, Base version, Tree content.

**44. Library archive display preference**

Show archived.

### Import, export, and backup

**45. Import settings**

Use embedded data, Template, Offset amount, Header row, Document columns, Heading size, Writing direction, Column mapping.

**46. Import column mapping**

Name column, ID, Parent, Representation, Description, Color, Image, Depth, Properties, Category value, Item value.

**47. Import source**

Format, Columns, Records, Nodes, Text, Property definitions, Task stages, Node levels, Relation types, Tree color, Warnings, Images, Has embedded data.

**48. Export settings**

Row order, Include shortcuts, Heading color, Compact display, Color, Font, Size, Writing direction, Total, Settings language, Data language, Document language, Table of contents title, Page columns, Page numbers, Show table of contents, Template, Image display method, Excel formatting, Fields.

**49. Export scope**

Everything, filter results, current view, favorites, or selection.

**50. Library archive**

Format name, Version number, Folders, Types, Trees, Attachments.

**51. Folder in archive**

ID, Name, Color, Translations, Parent, Order.

**52. Tree type in archive**

ID, Name, Color, Translations, Icon, Behavior.

**53. Tree in archive**

ID, Name, Color, Translations, Folder, Type, Order, Nodes, Property definitions, Node levels, Relation types.

**54. File in archive**

ID, File name, File format.

**55. Backup manifest**

Format, Version, ID, Creation time, Trees, Attachments.

**56. Tree in backup**

ID, Name, Node count, Tree file, File hash.

**57. Attachment in backup**

ID, File name, File format, File location, File hash.

**58. Data assistant plan**

Summary, List of operations.

**59. Operation proposed by the assistant**

Operation type, Node ID, Parent ID, Category or item, Name, Description, Color.

### Account and security

**60. Application account**

ID, Email address, Role, Password change requested, Email verification.

**61. Password recovery request**

Status, Language, Request time, Last attempt time, Started by an administrator?.

**62. Contact preferences**

Visibility in search, Profile photo.

**63. Visible user**

Account ID, Display name, Arabic name if enabled, Has photo?.

**64. Contact**

Two user IDs, Request initiator ID, Status, Messages.

**65. Contact message**

ID, Sender, Text, Time sent.

### Storage tables

**66. Account record**

ID, Email address, Random value for password verification, Password hash, Role, Password change requested, Email verification, Creation date.

**67. Session record**

Session token hash, User ID, Expiration time.

**68. Login attempt record**

Verification key, Attempt count, Expiration time.

**69. Account token record**

Token hash, User ID, Purpose, Expiration time, Usage status.

**70. Tree record**

ID, Owner, Folder, Name, Type, Visibility, Pending publication, Data or storage pointer, Version, Last operation, Update time, Attachment references, Property definitions, Color, Task stages, Archive status.

**71. Folder record**

ID, Owner, Parent folder, Name, Color, Order, Archive status.

**72. Tree type record**

ID, Owner, Name, Icon, Color, Type behavior.

**73. Attachment record**

ID, Owner, File format.

**74. Tree data chunk**

ID, Tree ID, Revision ID, Position, Content, Creation time.

**75. Maintenance task lock**

ID, Token, Expiration time.

**76. Library revision**

Owner, Revision number, Operation ID.

**77. Shared tree placement**

User account, Tree ID, Folder for that user.

**78. Preference record**

Owner, Setting name, Value, Update time.

### Tree collaboration tables

**79. Individual tree permission**

Tree ID, Account ID, Role, Last update.

**80. Tree edit proposal**

ID, Tree ID, Author account, Base revision, Creation time, Node count, Attachment references.

**81. Edit proposal chunk**

Proposal ID, Position, Content.

**82. Task type**

ID, Tree ID, Name, Color, Translated name.

**83. Task collaboration record**

Tree ID, Node ID, Task type ID, Assignee account, Task name, Last update.

**84. Task assignment notice**

ID, Recipient account, Tree ID, Node ID, Notice kind, Task name, Creation time, Read time.

### Additional stored models

**85. Tree activity record**

ID, Tree ID, Time, Kind (save, sharing or permission), Optional actor (12), Optional activity summary (86). Stored in tree_activity; restricted to the tree owner, retained for 30 days, not tree content. The database row order resolves equal timestamps.

**86. Activity summary**

Counts of added, edited, moved and removed nodes, Up to 20 node IDs per change kind, Optional removed-node name snapshots (ID and name).

**87. Saved logical expression**

Original name, Formula, Optional translated name (14). Ordered per account and tree; a formula can refer to an earlier expression.

**88. Named card expression**

ID, Original name, Optional translated name (14), Expression, Optional legacy restore fields (35). The shared library is used by grid and slides; each face retains its own selected field IDs and order.

**89. Studio face settings**

Enabled, Tap action, Double-tap action. Actions are Open and Flip, assigned once each. Editing one face does not enable Studio on both faces.

## Model reference updates

**4. Tree**

Optional exam plan: question count, optional total points, and one pass threshold (percentage or points). Stored in revision chunks prefixed exam: (74); carried with the tree in archive (53) and backup.

**5. Node**

Optional preserveSiblingOrder flag: keep the outline order of siblings after an explicitly confirmed deletion. Direct and total descendant counts are calculated, not stored.

**29. Saved view**

An optional snapshot holds the four view formats, including grid column count, task-board layout, card-face settings and each card view’s click-to-flip choice. Older snapshots can omit it.

**34–35. Card faces and fields**

Each face can store title visibility and a display template. Each field can store a hidden flag. Slide settings can be separate from grid settings; an optional link selects one as the active source. Quiz layouts can carry a classic marker.

**78. Preference record**

Exam history is scoped per account and tree (browser-local for guests). Stores settings, a resumable draft (question IDs, position and answers) and completed attempts (ID, date, scores, pass status and correct/incorrect counts). History is not part of the tree archive.

## Model reference updates (web revision 477)

**3. Tree type**

The built-in Stem type has content semantics.

**9–10. Property definition and value**

Every definition can have children. Heading is structural and has no value, default, required/read-only or translation setting. Stored legacy tree definitions are read as text without losing values or descendants; category maps to heading. New expressions are allowed for text, multiline text and numbers; numeric expressions use arithmetic and numeric properties only. Existing compatible legacy formulas remain readable.

**29. Saved view**

An optional separate operations-table column layout is saved with the property-tree view; its standard columns remain separate.

**30. Table column settings**

Optional simple-header flag, content-fit request (consumed once widths are calculated), operations-table flag. The property tree can save its own operationsColumns layout with the same fields.

**31. Filter rule**

Optional upperValue for numeric range; value is the lower bound. Both bounds inclusive; blank bounds are unbounded.

**32. Search options**

The ordered logical expressions can include translated names (87). Its final result formula stays separate.

**34–35. Card faces and fields**

Optional Studio settings (89), shared expression library (88), per-face title visibility and expression-restore layouts. Stored older templates, templateEnabled flags and per-face custom expressions can be migrated; a face uses stable card-expression field IDs and independent visibility/order.

**78. Preference record**

New per-account/tree keys logicExpressions (87) and operationsColumns (30); no new preference table. Card expressions and Studio are part of cardFaces (34). Property-tree presentation settings remain preferences; the property-view projection baseline is local and is not submitted as tree content.

## Additional settings and transfer models

**90. Card field text format**

Optional hexadecimal color, font size (8–48 px), logical alignment (start, center, end), bold, italic, underline, strike-through. Stored in each field (35).

**91. Portable settings bundle**

Format aghsan-settings-v1, scope (application or tree), keyed values, optional device settings (application only), optional filter session (tree only). Contains settings, not accounts, history or tree content.

**92. Portable filter session**

Search text, global search options (32), sort (33), keyed filter rules (31).

**93. Import safety issue**

Severity (repair, block, warning), message, affected row/path, optional original and proposed values. Temporary preview; blocks prevent import, warnings and repairs require approval.

**94. Matched import plan row**

Full path, action (add, update or keep), changes (field, before, after). Temporary preview, not storage.

**95. Import field presence**

Per source node: explicitly supplied fields, property paths, optional strict-existing flag, optional path edits (name, quiz prompt, ordered quiz options, data translations). Distinguishes omitted fields from explicit empty values. Temporary.

**96. Import archive media**

Temporary mapping from generated media references to local files extracted from a data ZIP. Validated before uploading; not a new database table.

## Model reference updates (web revision 520, version 3.7.10)

**3, 72. Tree type and type record**

Custom property definitions (9), schema version. Database fields property_schema and schema_version; built-in definitions remain read-only in type management. A new custom type has an empty editable template. Library archive type entries can include definitions (52).

**5, 9–10, 11. Node, property definition/value and audit**

Definition types: heading, text, multiline, number, date, select, selectText, file. Optional multiple flag. Dates are local calendar strings YYYY-MM-DD or YYYY-MM-DDTHH:mm, not timezone-shifted; file values are authenticated /api/media?id=UUID references. The optional ordered values array carries multiple values; value mirrors the first (legacy single-value records remain valid). Duplicate values are rejected. File references in both scalar and array values are included in attachment access, archive and backup. Audit dates are exposed as date columns. Heading definitions carry no values.

**31–33. Filter, search and sort**

Filter rules additionally carry selected values, otherValues for selectText, and join (and/or) to join preceding active column filters in display order. Date ranges include boundaries; date-only upper bound includes the entire day. Multi-valued filtering checks actual values. Sorting on a multi-valued key can produce repeated display occurrences, not duplicate stored nodes. Saved logical expressions are reusable where compatible; translated names and references are validated.

**34–35, 89–90. Card faces and fields**

The ordinary selectable nodeChildren field displays a collapsible outline, not a scalar expression token. Older showFrontChildren/showBackChildren flags migrate to field visibility. Each field optionally stores zone (top, middle, bottom) and format (90), in addition to key, showName, expression, hidden. Default zone is top. Both faces and grid/slides can independently store order and format; linked settings share the selected source. Studio presents the full media without cropping; only one face is enabled and the persisted Open/Flip actions are assigned once each. On desktop, Open enters the card or opens Full details for a leaf; View file, Download and Favorite are separate footer actions. On touch layouts Open opens the file. Pinch navigation no longer flashes the parent after entry.

**45–49, 91–96. Import, export and settings transfer**

Import modes add, replace and merge. Ordinary tree insertion uses the selected parent and full original name paths; path tables and path-named files target existing nodes from the root, never by stored ID. Existing matches keep their ID. In ordinary replace/merge, missing paths may add nodes; strict path updates require an existing unique target. Replace changes supplied values only; merge preserves empty values in ordinary import and adds distinct multiple values. Omitted nodes/fields stay unchanged. Quiz text corrections use ordered choices with unchanged count and grading. Data ZIP contains one JSON/YAML/CSV/TSV manifest and referenced files only; checks include safe paths, file types and limits. Preview tracks field presence and changes (94–95). Structured exports can include tree settings or settings only; application settings have separate JSON transfer. Portable settings merge incorporates provided settings, replacement restores absent portable keys to defaults; neither replaces tree content. Tree setting keys and references are validated and remapped when needed.

**78, 91–92. Preferences**

Portable application values include locale, library grouping, archive display, import/export, OCR, motion and interface profiles/management, plus optional device layout. Portable tree values include view/columns, operations table, importable export preferences, saved views, property panel, card faces, expressions, quiz exam settings, task effects, outline/slide formats, task board, flip/actions, shortcuts and fixed sort orders. Session is optional; quiz history, account details and private records are excluded. Selective reset covers application preference groups, not trees, folders or account data.

## Model reference updates (web revision 522, version 3.7.12)

**30, 90. Table column settings and text format**

An optional `formats` map stores the text format (90) by column key. The regular table and the property operations table store their formats separately in their respective column settings. Saved views and portable tree settings carry these formats. Formatting is applied to displayed cell content; the operations-only action/control columns do not have typography settings. The existing text format shape is shared by card fields and table columns, so the model count remains 96.

The map is stored as columns.formats or operationsColumns.formats. The shared format accepts hexadecimal #RRGGBB, size 8–48 px, logical start/center/end, and optional bold/italic/underline/strike flags. A hidden column retains its format. Resetting one column removes only its format. Header labels and operation-only controls keep their normal style. Fit widths to content uses the configured fonts. Portable settings validate and remap property IDs and merge supplied formatting attributes by column.

## Model reference updates (3.7.23, after web revision 532)

**5, 9–10. Nodes, property definitions and values**

Node.descriptionRichText and Property.richText are optional sidecars (models 97–98); plain description/value or values remain the canonical text. The new link definition type (99) supports optional display text, constant default and multiple distinct destinations; it is not translatable or expression-based. An empty address and caption is no value, including an empty JSON pair. A bare website address is opened using HTTPS; explicit HTTP/HTTPS is allowed. Other schemes, credentials and malformed destinations are rejected. No media or external content is fetched by this field.

**30–35, 90. Column and card formatting; presence filters**

Text format (90) also supports listStyle (bullet or number) and lineSpacing (1, 1.15, 1.5, 2). CardFaces.zoneFormats maps front/back to top/middle/bottom group formats (100). Column formats remain per column. Presence operators empty and notEmpty use existing filter-rule fields and are available across all property types; all values must be empty for absence. A multi-valued sort occurrence may expose the other raw values for clickable link rendering; it remains a view projection, not stored duplication.

**45–49, 78, 91–92. Transfer and preferences**

Structured native data retains canonical link values and valid rich-text sidecars. Link captions appear in display; single Excel values are hyperlinks and the exact native value is retained in structured columns. Settings transfer validates list and zone formatting. Text replacement plans (101–103) are transient and do not alter tree content until approved; invalid candidate trees are rejected.

**97. Rich-text document**

Fields: text (exact original plain text), marks (ordered TextMark array, at most 500). Description uses one document; text property values use an optional array keyed by matching plain text (up to 100). A stale text mismatch drops the sidecar, not the original text.

**98. Text mark**

Fields: start, end (UTF-16 string offsets within text), optional bold, italic, underline, strike, color and background (#RRGGBB), size (8–72 px), font (sans-serif/serif/monospace), align (start/center/end/justify), href (validated HTTP or HTTPS or null to remove link). Invalid or empty marks are discarded.

**99. Link property value**

Raw website address or JSON text {url, label}; label is optional (maximum 2,000 characters), address maximum 2,048 characters. A raw address without a scheme uses HTTPS when it is a valid website hostname. The label is displayed instead of the address when supplied; duplicate identity is the normalized destination URL. Empty pairs normalize to the empty string.

**100. Card zone format**

Optional listStyle (bullet or number) and lineSpacing (1, 1.15, 1.5, 2). Stored by card face and vertical zone in zoneFormats; copying a face copies its zones. No new table.

**101. Text replacement plan**

Transient fields: treeId, baseline nodes, definitions, candidate nodes, query, replacement, edits (102), match count. Bound to a snapshot; confirmed edits use the same validated tree candidate. No persistent preference or new table.

**102. Text replacement edit**

Transient fields: nodeId, nodeName, field, before, after, ranges (103), optional language. Grading keys, read-only and typed nontext fields are not replaced.

**103. Text replacement range**

Transient start and end UTF-16 offsets of a non-overlapping literal match in the original text. Used for preview and the approved replacement.

## Model reference updates (3.7.49): external sources and authorization

The following six records extend the existing catalog. They describe the implemented schema, not a declaration that Google's live connection is available.

**104. Tree email permission (`tree_email_grants`, migration 0018)**

Fields: `tree_id`, `email` (trimmed and lowercase), `role` (read/propose/edit), `updated`. Composite primary key (tree ID, email); email lookup index. Permission may be assigned before registration and becomes effective only for a matching verified email. An individual user-ID grant takes precedence. The effective-grants view is not a separate table.

**105. Google source connection (`google_source_connections`, migrations 0019, 0021)**

Fields: `owner` (user ID, primary key), `encrypted_token` (encrypted refresh token), `scopes` (authorized scope set), `updated`, `generation` (nullable for legacy rows). Generation is assigned once when an older connection is first accessed, rather than backfilled; token rotation preserves it. A new authorization gets a new generation.

**106. Google authorization state (`google_source_states`, migration 0019)**

Fields: `state_hash` (primary key), `owner` (unique user ID), `session_hash`, `encrypted_verifier` (PKCE verifier), `scopes`, `expires` (10 minutes after creation). One pending single-use state per owner, bound to the browser session. Owner and expiry indexes.

**107. Classification trial budget (`ai_classification_budget`, migration 0020)**

Fields: `id` (primary key) and `reserved_microusd` (integer, accumulated reserved amount in millionths of a US dollar). Server-controlled non-resetting reservation ledger; not a user balance or actual invoice.

**108. Google sync profile (`google_sync_profiles`, migrations 0021, 0022)**

Fields: `id` (primary key), `owner`, `tree_id`, `source` (youtube/drive), `generation`, `enabled` (default 1 when a profile is explicitly created), `revision` (default 1), `created`, `last_checked` (nullable), `last_status` (default never), `last_imported` (nullable), `schedule_interval_ms` (default 0, OFF), `next_check`, `lease_until` (nullable). Unique exact owner/tree/source/generation binding, owner lookup and due-check indexes. Owner and tree foreign keys cascade on deletion. One-day opt-in interval and two-minute concurrency lease; a schedule does not activate a hosted task by itself. Reconnect cannot silently rebind old profiles.

**109. Google sync preview (`google_sync_previews`, migration 0021)**

Fields: `id` (primary key), `owner`, `profile_id`, `revision`, `generation`, `tree_version`, `cipher` (encrypted preview), `expires`. Owner and profile foreign keys cascade on deletion; expiry and profile lookup indexes. Manual preview validity: 15 minutes; scheduled preview: 48 hours. Confirmation is revision- and generation-bound, rechecks the exact private owner-only source tree, and consumes the preview in the same guarded write. Pause/disconnect or cancellation invalidates the appropriate pending previews.

### Operational limits and privacy

Live Google connect/read/check/confirmation remains paused by default; credentials alone cannot enable it (`GOOGLE_SOURCE_COMPLIANCE_READY` must explicitly equal true after review). Dormant status, local cancellation, pause and disconnect remain available. No live OAuth validation or linked scheduled task is implied. Reads are positive-only and bounded to the first authorized page for a profile (up to 50 YouTube or 100 Drive records); partial/missing/failed reads never justify removal. New links require user confirmation. No automatic import, deletion, archiving or AI use. Times are epoch milliseconds. Token/state/preview records are not serialized into the ordinary tree backup manifest; committed historical provider-derived node values would still be ordinary tree content. Provider retention, revocation and erasure requirements must be resolved before activation; disconnect alone does not erase previously imported tree fields.

**78, 4, 5, 9-10. External Links folder and source data**

Existing models are reused: the owner preference `internal:external-source-folder` records the selected root folder. Source-specific content trees use a deterministic owner/source ID; ordinary nodes hold canonical URLs and source properties. The user-selected source export is parsed locally; only recognized canonical links enter the private import preview. These changes do not create a new persisted node model.

## Model reference updates (3.7.63, web revision 573)

The eight additional persisted records (110–117) are installed by migrations 0023–0027. Migration 0028 introduces an effective-grant view, not another stored model. Models 118–122 are structured runtime/transfer models; they are not database tables.

**110. Confirmed draft deletion receipt (`draft_tree_deletions`, 0023)**

Fields: `owner`, `tree_id` (composite primary key); owner references users with cascade deletion. No draft payload or tree title. A local ordinary or projected-property draft may be physically removed only after its owner receives a confirmed deletion receipt. Archiving only suspends display; unavailable access is not deletion.

**111. Google personal preview state (`google_personal_preview_states`, 0024)**

Fields: `state_hash` (primary key), `owner` (unique, cascading user reference), `session_hash`, `encrypted_verifier`, `language`, `expires` (indexed). One-time state consumed before exchange. No token, provider media or results are persisted in this record; direct preview is disabled until configured and approved.

**112. Permission group folder (`permission_group_folders`, 0025)**

Fields: `id` (primary key), `owner_id`, optional `parent_id`, `name` (trimmed length 1–100). Composite owner/parent foreign key, owner and parent indexes, immutable owner, cycle guard, cascading descendant deletion. Only the owner sees and manages their actual folder hierarchy.

**113. Permission group (`permission_groups`, 0025)**

Fields: `id`, `owner_id`, optional `folder_id`, `name` (trimmed length 1–100); owner and folder must match, immutable owner, cascade deletion. The group may contain several trees, and a tree may be in several groups.

**114. Permission group member (`permission_group_members`, 0025)**

Fields: `group_id`, `email` (normalized lowercase and trimmed, 3–254 characters), composite primary key and email/group lookup index. Membership becomes active only for a matching verified account that is not suspended or required to change its password. The group owner controls the roster; a member cannot see another group's roster.

**115. Group tree permission (`permission_group_trees`, 0025–0026)**

Fields: `group_id`, `tree_id` (composite primary key), `whole_role` (none/read/propose/edit; default none), `scope_mode` (scoped/whole; default scoped). Tree owner must equal group owner, identity immutable; owner transfer removes the old association. System code and Google-synchronization trees cannot be added. Whole mode requires a non-none role with no field exceptions; custom field overrides downgrade to scoped. Removing the last override does not promote to whole. Revoked or suspended access excluded.

**116. Group field permission (`permission_group_fields`, 0025–0026)**

Fields: `group_id`, `tree_id`, `field_key` (builtin: or custom: identifier), `role` (none/read/propose/edit). Composite key and cascade from the group-tree association. Explicit field value overrides that group's default, otherwise inherits. Across independent grants, the strongest applicable access wins. Deleting a custom definition removes corresponding grants. Scoped access never grants structure changes or raw full-tree access.

**117. Scoped edit proposal (`permission_scoped_proposals`, 0027)**

Fields: `id`, `tree_id`, `author_id`, `tree_owner`, `base_version`, `created_at`, `patches` (valid JSON of 2–256,000 characters), `media_refs` (JSON array). Unique per tree and author, owner/tree/time index and cascading tree/user references. Owner transfer deletes stale proposals. Approval rechecks current author, tree owner, revision, rights and media; no full hidden tree snapshot is accepted.

**118. Scoped value patch**

Fields: `nodeId`, `field` (builtin: or custom:), `value` (typed value or array where applicable). Limit 1,000 distinct node-field combinations. Server validates applicability, read-only / computed fields, required values, media, coupled task fields and the complete server baseline; structural changes are excluded. Temporary levels and shortcuts are not writable.

**119. Scoped tree projection**

Fields: `scoped`, `wholeTreeRole`, `fields` (fieldKey, role), `propertyDefinitions` (id, name, type, options, multiple, role, readOnly, optional valueRestricted), `nodes` (id, parentId, kind, order, editableFields and explicitly permitted values). No global translation map, hidden field values, relations, levels or raw tree payload. Computed values referencing hidden fields are withheld; exact visible media references are checked server-side.

**120. Main library tree metadata projection**

`Node.metaNodeCount` is a derived read-only number; folders aggregate child trees, unknown differs from zero. `Node.metaSummary` optionally contains `metaTreeId`, `metaOwnerName`, `metaUpdated`, `metaVersion`, `metaCategoryCount`, `metaItemCount`, `metaShortcutCount`, `metaPropertyCount`, `metaLevelCount`, `metaRelationCount`, `metaAttachmentCount`, `metaTaskStageCount`. These are read-only, not writable properties of the underlying tree; owner's custom library row description, rich text, image, translations and properties are separate annotations in `meta:library`. Incoming shared rows are read-only; lost permissions remove sensitive identifiers from local draft projections.

**121. Strict image-path archive manifest**

Fields: `format` = `aghsan-image-paths-v1`, `rows` (122; 1–2,500). The first ZIP_STORED entry is `manifest.json`; valid JPEG/PNG/WebP under `images/` only, up to 256 MiB total, 1 MiB per image and 8 MiB manifest; duplicate paths/files, extra entries, invalid bytes/CRC fail. Merge only with uniquely matched existing nodes; ordinary import modes remain unchanged.

**122. Strict image-path row**

Fields: `path` (canonical node names from root level, excluding tree title; at most 128 levels), `image` (`file:images/...`), one distinct file per unique path. Preview and confirm before upload/save; unchanged node IDs and all other fields. No implicit new node, delete or move.

**Existing model updates.** Outline view formatting stores optional `filteredHierarchy` (hide nonmatching parents); this is a projection preserving actual parent relationships and saved-view behavior. Context-only ancestors are disabled except disclosure. The navigation history is in-session and does not change tree identity. Effective permission views are SQL projections, not extra persisted fields. Published full-tree permission compatibility, group roles and member privacy are enforced server-side. The isolated provider-cache experiment is not part of this release or the catalog.

## Model reference updates (3.7.65)

Four additional persisted records (123–126), introduced by migrations 0029 and 0030, and three structured models (127–129). The individual grant stores are retired; compatibility relations are read-only views derived from groups. Public visibility and administrator/owner rights remain separate.

**123. Group operation matrix (`permission_operation_matrices`, 0029)**

Fields: `group_id`, `tree_id` (composite primary/foreign key, cascading group-tree association), `scope_mode` (whole/scoped), `matrix` (valid JSON model 128). Whole scope requires no field exceptions; scoped scope protects the structure. Each operation is separately denied, approval-required or direct. Existing uniform group grants stay effective until changed; matrix rows supersede old role-setting endpoints.

**124. Read approval request (`permission_matrix_read_requests`, 0029)**

Fields: `group_id`, `tree_id`, `user_id` (composite primary key), `status` (pending/approved), `matrix` (exact policy snapshot), `requested_at`. Cascading matrix and user references. Only group owner sees pending requests and may approve or revoke them. A member requests once per group/tree policy; the grant covers the approval-gated readable properties of that matrix until revoked, membership/identity changes or matrix changes. Denied fields remain denied; pending-only tree titles and values are not disclosed.

**125. Bound legacy account member (`permission_group_bound_members`, 0030)**

Fields: `group_id`, `user_id` (composite primary key, cascading references). Migration preserves account-ID binding independently of email and verification state; the owner may revoke it but it cannot be rebound implicitly. Newly added members use ordinary verified-email membership (114). Other members cannot inspect rosters.

**126. Legacy grant origin (`permission_legacy_origin`, 0030)**

Fields: `group_id` (primary key), `tree_id`, `kind` (id/email), `subject`, `updated`. Captures the original grant identity for compatibility and direct-ID precedence over overlapping legacy email grants without duplicating writable grants. Compatibility views preserve read-only legacy relations. Protected historical grants prevent migration instead of silently losing access; live preflight verifies no conflicting entries. No new individual grants; edit access administration through groups only.

**127. Operation modes**

Fields: `read`, `add`, `edit`, `delete`, each one of `none`, `propose`, `direct`. Reading can request approval; mutation operations require the mode applicable to the actual change. Adding a value, replacing it, removing it and reordering retained values are distinct; related required/task fields are checked too. Direct execution only when all required operations permit it.

**128. Operation matrix policy**

Fields: `tree` (127), `fields` (map from builtin:/custom: field key to 127). An absent field inherits the default; scoped mode does not authorize full-tree structural changes. Whole mode permits structure only after whole read and the required operation. Strongest independently permitted grant wins. A partially permitted matrix cannot enter the unrestricted raw save, import or export routes. Owner retains control over group membership, sharing and deleting the tree itself.

**129. Explicit structural patch**

Fields by operation: `op` add/move/delete; `id`; add also `parentId`, `kind`, `name`, optional `beforeId`, `levelId`, `relationTypeId`; move `parentId`, optional `beforeId`. Full-read whole-tree authorization required, plus the operation's mode (direct or proposal). Every removed descendant must be explicit or first moved with permission. No omission-based deletion, implicit hidden edits, or surviving shortcuts to removed targets. Existing canonical tree validation and revision, media, session and policy guards apply. Field and structure submissions are separate; an existing distinct pending proposal is preserved and blocks another until reviewed.

**Existing model updates.** Model 117 now stores either field patches or explicit structural patches in its existing JSON field with the same tree/author/version guards. Model 119 exposes only permitted field operation modes and `structuralOperations`; a pending-only group entry contains an opaque identity and approval request indicator, not its name or protected content. Group policy/member/consent changes are included in the owner-only activity log, with verified actor attribution and no roster values.

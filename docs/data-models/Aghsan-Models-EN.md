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
